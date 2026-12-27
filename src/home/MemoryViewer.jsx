import { useEffect, useId, useRef } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { MediaAsset } from "../components/MediaAsset";
import { formatDate } from "../lib/media";
import { gsap, useMotion } from "../lib/motion";
import { getMemoryDay } from "../lib/timeline";
import "./memory-viewer.css";

const SWIPE_DISTANCE = 48;
const VIDEO_CONTROLS_HEIGHT = 72;

export function MemoryViewer({ item, hasPrevious, hasNext, onClose, onPrevious, onNext }) {
  const dialogRef = useRef(null);
  const swipeStart = useRef(null);
  const headingId = useId();
  const counterId = useId();
  const hasNavigation = hasPrevious || hasNext;
  const mediaType = item.media?.type === "video" ? "Video" : "Foto";

  useMotion((reducedMotion) => {
    const shell = dialogRef.current.querySelector(".memory-viewer-shell");
    if (reducedMotion) {
      gsap.set(shell, { opacity: 1, y: 0 });
      return;
    }
    gsap.fromTo(shell, { opacity: 0, y: 8 }, {
      opacity: 1,
      y: 0,
      duration: 0.24,
      ease: "power2.out",
      clearProps: "opacity,transform"
    });
  }, { scope: dialogRef });

  useMotion((reducedMotion) => {
    const stage = dialogRef.current.querySelector(".memory-viewer-stage");
    if (reducedMotion) {
      gsap.set(stage, { opacity: 1 });
      return;
    }
    gsap.fromTo(stage, { opacity: 0.75 }, {
      opacity: 1,
      duration: 0.2,
      ease: "power1.out",
      clearProps: "opacity"
    });
  }, { scope: dialogRef, dependencies: [item.entry.id, item.mediaIndex] });

  useMotion((reducedMotion) => {
    const buttons = dialogRef.current.querySelectorAll(".memory-viewer-close, .memory-viewer-navigation");
    const removers = [];
    const context = gsap.context(() => {}, dialogRef);
    buttons.forEach((button) => {
      let hovered = false;
      let focused = false;
      const update = () => context.add(() => {
        const highlighted = hovered || focused;
        gsap.to(button, {
          backgroundColor: highlighted ? "rgba(234, 169, 190, 0.125)" : "rgba(255, 255, 255, 0.03)",
          borderColor: highlighted ? "rgba(234, 169, 190, 0.53)" : "rgba(255, 255, 255, 0.14)",
          duration: reducedMotion ? 0 : 0.15,
          ease: "power1.out",
          overwrite: "auto"
        });
      });
      const enter = (event) => {
        if (event.pointerType === "touch") return;
        hovered = true;
        update();
      };
      const leave = () => { hovered = false; update(); };
      const focus = () => { focused = button.matches(":focus-visible"); update(); };
      const blur = () => { focused = false; update(); };
      const bindings = [["pointerenter", enter], ["pointerleave", leave], ["focus", focus], ["blur", blur]];
      bindings.forEach(([type, listener]) => button.addEventListener(type, listener));
      if (button.matches(":hover") && window.matchMedia("(hover: hover)").matches) hovered = true;
      focused = button.matches(":focus-visible");
      if (hovered || focused) update();
      removers.push(() => bindings.forEach(([type, listener]) => button.removeEventListener(type, listener)));
    });
    return () => {
      removers.forEach((remove) => remove());
      context.revert();
    };
  }, { scope: dialogRef, dependencies: [hasNavigation] });

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement;
    const root = document.documentElement;
    const body = document.body;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = body.style.overflow;

    root.style.overflow = "hidden";
    body.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
      root.style.overflow = previousRootOverflow;
      body.style.overflow = previousBodyOverflow;
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  function handleBackdropClick(event) {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (
      event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom
    ) onClose();
  }

  function handleKeyboard(event) {
    // Keep the page's chapter shortcuts from running behind the modal.
    event.stopPropagation();
    // Focused videos keep their native arrow-key seek/volume controls.
    if (event.target.tagName === "VIDEO") return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onPrevious();
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      onNext();
    }
  }

  function startSwipe(event) {
    swipeStart.current = null;
    if (event.touches.length !== 1) return;
    const [touch] = event.touches;
    // Dragging along the bottom of a video is seeking, not swiping.
    const onVideoControls = event.target.tagName === "VIDEO" &&
      touch.clientY > event.target.getBoundingClientRect().bottom - VIDEO_CONTROLS_HEIGHT;
    if (!onVideoControls) swipeStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function finishSwipe(event) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || event.touches.length) return;
    const [touch] = event.changedTouches;
    const x = touch.clientX - start.x;
    const y = touch.clientY - start.y;
    if (Math.abs(x) < SWIPE_DISTANCE || Math.abs(x) < Math.abs(y)) return;
    if (x > 0) onPrevious();
    else onNext();
  }

  return (
    <dialog
      className="memory-viewer"
      ref={dialogRef}
      aria-labelledby={headingId}
      aria-describedby={counterId}
      onClick={handleBackdropClick}
      onKeyDown={handleKeyboard}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="memory-viewer-shell">
        <header className="memory-viewer-header">
          <div className="memory-viewer-heading">
            <p>{formatDate(getMemoryDay(item.entry))}</p>
            <h2 id={headingId}>{item.entry.title}</h2>
          </div>
          <button
            className="memory-viewer-close"
            type="button"
            onClick={onClose}
            aria-label="Tutup tampilan penuh"
            title="Tutup tampilan penuh"
            autoFocus
          >
            <X aria-hidden="true" />
          </button>
        </header>

        <div
          className="memory-viewer-stage"
          onTouchStart={startSwipe}
          onTouchEnd={finishSwipe}
          onTouchCancel={() => { swipeStart.current = null; }}
        >
          <MediaAsset
            key={`${item.entry.id}-${item.mediaIndex}`}
            media={item.media}
            title={item.entry.title}
            className="memory-viewer-media"
            videoControls
            eager
          />
        </div>

        <footer className={`memory-viewer-footer ${hasNavigation ? "" : "is-single"}`}>
          {hasNavigation && (
            <button
              className="memory-viewer-navigation"
              type="button"
              onClick={onPrevious}
              aria-disabled={!hasPrevious}
              aria-label="Lihat momen sebelumnya"
            >
              <ChevronLeft aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
          )}
          <p className="memory-viewer-counter" id={counterId} aria-live="polite" aria-atomic="true">
            {item.mediaCount > 1 && <span>{mediaType} {item.mediaIndex + 1} dari {item.mediaCount}</span>}
          </p>
          {hasNavigation && (
            <button
              className="memory-viewer-navigation"
              type="button"
              onClick={onNext}
              aria-disabled={!hasNext}
              aria-label="Lihat momen berikutnya"
            >
              <span>Berikutnya</span>
              <ChevronRight aria-hidden="true" />
            </button>
          )}
        </footer>
      </div>
    </dialog>
  );
}
