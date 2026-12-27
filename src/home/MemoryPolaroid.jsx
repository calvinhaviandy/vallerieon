import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Heart, Maximize2, Play, RotateCcw } from "lucide-react";
import { MediaAsset } from "../components/MediaAsset";
import { formatDate } from "../lib/media";
import { gsap } from "../lib/motion";

const PEEK_ANGLE = 14;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Postmark({ day }) {
  const month = day.toLocaleDateString("id-ID", { month: "short" }).replace(".", "").toUpperCase();
  return (
    <svg className="postmark" viewBox="0 0 150 80" aria-hidden="true">
      <circle cx="40" cy="40" r="35" />
      <circle cx="40" cy="40" r="28" />
      <path d="M78 22C88 15 96 29 106 22S124 15 134 22M78 34C88 27 96 41 106 34S124 27 134 34M78 46C88 39 96 53 106 46S124 39 134 46M78 58C88 51 96 65 106 58S124 51 134 58" />
      <text x="40" y="37">{day.getDate()} {month}</text>
      <text x="40" y="54">{day.getFullYear()}</text>
    </svg>
  );
}

export function MemoryPolaroid({ entry, day, media, titleId, eager, onOpen }) {
  const cardRef = useRef(null);
  const stripRef = useRef(null);
  const restingAngle = useRef(0);
  const [current, setCurrent] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const slides = media.length ? media : [null];
  const hasMultiple = slides.length > 1;
  const description = entry.description?.trim();

  const turnTo = useCallback((angle, duration) => {
    gsap.to(cardRef.current, {
      rotationY: angle,
      duration: prefersReducedMotion() ? 0 : duration,
      ease: duration > 0.5 ? "power2.inOut" : "power2.out",
      overwrite: true
    });
  }, []);

  useEffect(() => {
    const card = cardRef.current;
    return () => gsap.killTweensOf(card);
  }, []);

  function flip() {
    const next = !flipped;
    restingAngle.current = next ? 180 : 0;
    setFlipped(next);
    turnTo(restingAngle.current, 0.8);
    return next;
  }

  // The side that turned away is inert, so a button hands focus to its twin.
  function flipFromButton() {
    const next = flip();
    window.requestAnimationFrame(() => {
      cardRef.current?.querySelector(next ? ".polaroid-back .polaroid-turn" : ".polaroid-front .polaroid-turn")?.focus({ preventScroll: true });
    });
  }

  function flipFromPaper(event) {
    if (event.target.closest("button") || window.getSelection()?.toString()) return;
    flip();
  }

  // Lift one edge under the mouse: the photo has another side.
  function peek(event) {
    if (event.pointerType === "mouse" && !prefersReducedMotion()) turnTo(restingAngle.current - PEEK_ANGLE, 0.3);
  }

  function settle(event) {
    if (event.pointerType === "mouse") turnTo(restingAngle.current, 0.4);
  }

  function trackSlide(event) {
    const { scrollLeft, clientWidth } = event.currentTarget;
    if (clientWidth) setCurrent(Math.min(slides.length - 1, Math.round(scrollLeft / clientWidth)));
  }

  function showSlide(index) {
    const strip = stripRef.current;
    strip?.scrollTo({ left: index * strip.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  const currentMedia = slides[current];
  const mediaLabel = currentMedia?.type === "video" ? "video" : "foto";
  const stampMedia = slides.find((item) => item && item.type !== "video");

  return (
    <div className="polaroid-stage" onPointerEnter={peek} onPointerLeave={settle}>
      {hasMultiple && <span className="polaroid-sheet" aria-hidden="true" />}
      <div className="polaroid-card" ref={cardRef}>
        <div className="polaroid polaroid-front" inert={flipped} onClick={flipFromPaper}>
          <div className="polaroid-picture">
            <div className="polaroid-strip" ref={stripRef} onScroll={hasMultiple ? trackSlide : undefined}>
              {slides.map((item, index) => (
                <div className="polaroid-slide" key={item?.storagePath || item?.url || item?.filename || index}>
                  <MediaAsset media={item} title={entry.title} className="polaroid-media" eager={eager && index === 0} autoPlayVideo />
                </div>
              ))}
            </div>
            {hasMultiple && (
              <div className="polaroid-pager">
                <button type="button" onClick={() => showSlide(current - 1)} disabled={current === 0} aria-label="Foto sebelumnya">
                  <ChevronLeft aria-hidden="true" />
                </button>
                <span aria-live="polite">{current + 1} dari {slides.length}</span>
                <button type="button" onClick={() => showSlide(current + 1)} disabled={current === slides.length - 1} aria-label="Foto berikutnya">
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            )}
            <button className="polaroid-zoom" type="button" onClick={() => onOpen(current)} aria-label={`Buka ${mediaLabel} ukuran penuh: ${entry.title}`}>
              <span aria-hidden="true">{currentMedia?.type === "video" ? <Play fill="currentColor" /> : <Maximize2 />}</span>
            </button>
          </div>
          <div className="polaroid-lip">
            <div className="polaroid-caption">
              <h2 id={titleId}>{entry.title}</h2>
              <p><time>{formatDate(day)}</time>{entry.featured && <span>Favorit kita</span>}</p>
            </div>
            <button className="polaroid-turn" type="button" onClick={flipFromButton} aria-label={`Balik foto dan baca ceritanya: ${entry.title}`}>
              <RotateCcw aria-hidden="true" /> Balik
            </button>
          </div>
        </div>

        <div className="polaroid polaroid-back" inert={!flipped} onClick={flipFromPaper}>
          <div className="postcard-top">
            <p>{formatDate(day)}</p>
            <span className="postage" aria-hidden="true">
              {stampMedia ? <MediaAsset media={stampMedia} title="" className="postage-photo" /> : <Heart fill="currentColor" />}
            </span>
            {day && <Postmark day={day} />}
          </div>
          <div className="postcard-story" role="group" aria-label={`Cerita ${entry.title}`} tabIndex={0}>
            <p>{description || "Ceritanya belum ditulis."}</p>
          </div>
          <div className="postcard-end">
            <span>with love, us <Heart fill="currentColor" aria-hidden="true" /></span>
            <button className="polaroid-turn" type="button" onClick={flipFromButton}>
              <RotateCcw aria-hidden="true" /> Lihat fotonya
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
