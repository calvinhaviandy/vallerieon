import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Heart,
  Images,
  MapPin,
  Maximize2,
  MousePointerClick,
  Play,
  RefreshCw,
  Sparkles
} from "lucide-react";
import { Logo } from "../components/Logo";
import { MediaAsset } from "../components/MediaAsset";
import { createSyncChannel, request } from "../lib/api";
import { flattenMemories, formatDate } from "../lib/media";
import { bindHover, bindPress, gsap, useMotion } from "../lib/motion";
import { MusicPlayer } from "./MusicPlayer";
import { ChapterPicker } from "./ChapterPicker";
import { MemoryStory } from "./MemoryStory";
import { MemoryViewer } from "./MemoryViewer";

function getCircularIndex(index, length) {
  if (!length) return 0;
  return (index + length) % length;
}

const THREAD_PALETTES = [
  { accent: "#d8486d", soft: "#ffd5df" },
  { accent: "#397a5a", soft: "#c9f3d9" },
  { accent: "#3f75ad", soft: "#d8eaff" },
  { accent: "#9a6b12", soft: "#fff0ba" }
];

function formatThreadDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "our day";
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}

function getThreadStops(items) {
  const seen = new Set();
  return items.reduce((stops, item, itemIndex) => {
    const id = item.entry.id;
    if (seen.has(id)) return stops;
    seen.add(id);
    stops.push({ item, itemIndex });
    return stops;
  }, []);
}

function MemoryThread({ items, activeIndex, select }) {
  const sceneRef = useRef(null);
  const previousProgress = useRef(0);
  const stops = getThreadStops(items);
  const activeId = items[activeIndex]?.entry.id;
  const activeStop = Math.max(0, stops.findIndex(({ item }) => item.entry.id === activeId));
  const activeThread = stops[activeStop];
  const visibleStart = Math.min(Math.max(activeStop - 3, 0), Math.max(stops.length - 8, 0));
  const visibleStops = stops.slice(visibleStart, visibleStart + 8).map((stop, index) => ({
    ...stop,
    stopIndex: visibleStart + index
  }));
  const progress = stops.length > 1 ? 12 + (activeStop / (stops.length - 1)) * 88 : 62;

  useMotion((reducedMotion) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const path = scene.querySelector(".memory-thread-progress");
    gsap.fromTo(path, {
      strokeDasharray: `${previousProgress.current} 100`
    }, {
      strokeDasharray: `${progress} 100`,
      duration: reducedMotion ? 0 : 0.48,
      ease: "power3.out",
      onUpdate: () => { previousProgress.current = Number.parseFloat(path.style.strokeDasharray) || 0; }
    });
    const ticket = scene.querySelector(".memory-thread-ticket");
    if (!reducedMotion && ticket) gsap.fromTo(ticket, { opacity: 0, x: -13, rotation: -6 }, { opacity: 1, x: 0, rotation: -3, duration: 0.32, ease: "power3.out" });
    const cleanup = [...scene.querySelectorAll(".memory-thread-stop")].map((stop) => {
      const pin = stop.querySelector(".memory-thread-pin");
      const accent = getComputedStyle(scene).getPropertyValue("--thread-accent").trim();
      const active = stop.classList.contains("is-active");
      gsap.set(pin, { scale: active ? 1.12 : 1 });
      return bindHover(stop, pin, {
        scale: 1.12, backgroundColor: accent, color: "#ffffff"
      }, { scale: active ? 1.12 : 1, backgroundColor: active ? accent : "#ffffff", color: active ? "#ffffff" : "#80666f" }, reducedMotion);
    });
    return () => cleanup.forEach((dispose) => dispose());
  }, { scope: sceneRef, dependencies: [activeId, progress, visibleStart, stops.length] });

  if (!stops.length) return null;

  return (
    <div className="memory-thread-scene" ref={sceneRef}>
      <svg className="memory-thread-line" viewBox="0 0 1000 760" preserveAspectRatio="none" aria-hidden="true">
        <path
          className="memory-thread-paper-gap"
          d="M70 145 C95 50 250 55 340 100 C420 140 420 225 325 260 C185 315 90 350 95 470 C100 600 230 680 365 645 C445 625 475 675 500 720 C525 675 555 625 635 645 C770 680 900 600 905 470 C910 350 815 315 675 260 C580 225 580 140 660 100 C750 55 905 50 930 145"
        />
        <path
          className="memory-thread-base"
          d="M70 145 C95 50 250 55 340 100 C420 140 420 225 325 260 C185 315 90 350 95 470 C100 600 230 680 365 645 C445 625 475 675 500 720 C525 675 555 625 635 645 C770 680 900 600 905 470 C910 350 815 315 675 260 C580 225 580 140 660 100 C750 55 905 50 930 145"
          pathLength="100"
        />
        <path
          className="memory-thread-progress"
          d="M70 145 C95 50 250 55 340 100 C420 140 420 225 325 260 C185 315 90 350 95 470 C100 600 230 680 365 645 C445 625 475 675 500 720 C525 675 555 625 635 645 C770 680 900 600 905 470 C910 350 815 315 675 260 C580 225 580 140 660 100 C750 55 905 50 930 145"
          pathLength="100"
        />
      </svg>

      <div className="memory-thread-stations" aria-label="Jalur kenangan kita">
        {visibleStops.map(({ item, itemIndex, stopIndex }, index) => {
          const isActive = item.entry.id === activeId;
          const side = index % 2 === 0 ? "left" : "right";
          return (
            <button
              className={`memory-thread-stop is-${side} ${isActive ? "is-active" : ""}`}
              key={item.entry.id}
              style={{ "--stop-row": Math.floor(index / 2), "--stop-tilt": `${side === "left" ? -4 + index : 4 - index}deg` }}
              type="button"
              onClick={() => select(itemIndex)}
              aria-label={`Buka memori ${item.entry.title}`}
              title={item.entry.title}
            >
              <span className="memory-thread-pin" aria-hidden="true">
                {isActive ? <Heart fill="currentColor" /> : String(stopIndex + 1).padStart(2, "0")}
              </span>
            </button>
          );
        })}
      </div>

      <span className="memory-thread-ticket" key={activeThread.item.entry.id} aria-hidden="true">
        <small><MapPin /> chapter {String(activeStop + 1).padStart(2, "0")}</small>
        <strong>{activeThread.item.entry.title}</strong>
        <span><Heart fill="currentColor" /> {formatThreadDate(activeThread.item.entry.createdAt)} / kept forever</span>
      </span>

      {stops.length > visibleStops.length && (
        <span className="memory-thread-more" aria-hidden="true">+{stops.length - visibleStops.length} more chapters</span>
      )}
      <span className="memory-thread-whisper" aria-hidden="true">still writing our story</span>
    </div>
  );
}

function MemoryStage({ items, activeIndex, direction, transitionMode, moveMoment, moveChapter, onOpenViewer, viewerButtonRef }) {
  const stageRef = useRef(null);
  const active = items[activeIndex];
  const chapterStops = getThreadStops(items);
  const pointerStart = useRef(null);
  const suppressTap = useRef(false);

  useMotion((reducedMotion) => {
    const stage = stageRef.current;
    if (!stage) return;
    const photo = stage.querySelector(".carousel-active-media");
    if (!reducedMotion) {
      if (transitionMode === "tap") {
        gsap.timeline().fromTo(photo, { opacity: 0.18, x: 22, y: 14, rotation: 4, scale: 0.94 }, {
          opacity: 1, x: -3, y: -1, rotation: -1.4, scale: 1.015, duration: 0.3, ease: "power3.out"
        }).to(photo, { x: 0, y: 0, rotation: -0.6, scale: 1, duration: 0.18, ease: "power2.out" });
      } else {
        gsap.fromTo(photo, { opacity: 0, x: direction > 0 ? 32 : -32, rotation: direction > 0 ? 1 : -2, scale: 0.97 }, {
          opacity: 1, x: 0, rotation: -0.6, scale: 1, duration: 0.36, ease: "power3.out"
        });
      }
      const cue = stage.querySelector(".carousel-tap-cue");
      if (cue) gsap.fromTo(cue, { opacity: 0, y: 10, rotation: 4, scale: 0.9 }, {
        opacity: 0.9, y: 0, rotation: -2, scale: 1, delay: 0.42, duration: 0.52, ease: "power4.out"
      });
    }
    const cleanup = [...stage.querySelectorAll(".carousel-peek")].map((peek) => {
      const rotation = peek.classList.contains("carousel-peek-left") ? -5 : 5;
      const removeCard = bindHover(peek, peek, { opacity: 1, rotation: 0, y: -4 }, { opacity: 0.74, rotation, y: 0 }, reducedMotion);
      const removeImage = bindHover(peek, peek.querySelector(".carousel-peek-media"), { scale: 1.035 }, { scale: 1 }, reducedMotion);
      return () => { removeCard(); removeImage(); };
    });
    const tap = stage.querySelector(".carousel-tap-target.is-tappable");
    if (tap) {
      const cue = tap.querySelector(".carousel-tap-cue");
      if (cue) cleanup.push(bindHover(tap, cue, { opacity: 1, x: -1, y: -1, rotation: -3 }, { opacity: 0.9, x: 0, y: 0, rotation: -2 }, reducedMotion));
      cleanup.push(bindPress(tap, tap.querySelector(".carousel-main-media"), reducedMotion));
    }
    return () => cleanup.forEach((dispose) => dispose());
  }, { scope: stageRef, dependencies: [active?.entry.id, active?.mediaIndex, direction, transitionMode] });

  if (!active) {
    return (
      <div className="home-empty-state">
        <Images />
        <h2>Belum ada memori</h2>
        <p>Foto pertama kita akan tampil manis di sini.</p>
      </div>
    );
  }

  const activeChapterIndex = Math.max(0, chapterStops.findIndex(({ item }) => item.entry.id === active.entry.id));
  const previousChapter = chapterStops[getCircularIndex(activeChapterIndex - 1, chapterStops.length)]?.item;
  const nextChapter = chapterStops[getCircularIndex(activeChapterIndex + 1, chapterStops.length)]?.item;
  const hasMultipleChapters = chapterStops.length > 1;
  const hasMultipleMoments = active.mediaCount > 1;

  function finishSwipe(clientX) {
    if (pointerStart.current === null) return;
    const distance = clientX - pointerStart.current;
    pointerStart.current = null;
    if (hasMultipleMoments && Math.abs(distance) > 48) {
      suppressTap.current = true;
      moveMoment(distance > 0 ? -1 : 1, "swipe");
      window.setTimeout(() => { suppressTap.current = false; }, 0);
    }
  }

  function tapNext() {
    if (suppressTap.current) {
      suppressTap.current = false;
      return;
    }
    moveMoment(1, "tap");
  }

  const MainMediaTag = hasMultipleMoments ? "button" : "div";

  return (
    <div
      ref={stageRef}
      className={`carousel-stage ${hasMultipleChapters ? "" : "is-single"}`}
      onPointerDown={(event) => {
        if (hasMultipleMoments && event.pointerType !== "mouse") pointerStart.current = event.clientX;
      }}
      onPointerUp={(event) => finishSwipe(event.clientX)}
      onPointerCancel={() => { pointerStart.current = null; }}
    >
      {hasMultipleChapters && (
        <button className="carousel-peek carousel-peek-left" type="button" onClick={() => moveChapter(-1)} aria-label="Chapter sebelumnya" title="Chapter sebelumnya">
          <span className="carousel-peek-visual" aria-hidden="true">
            <MediaAsset media={previousChapter.media} title={previousChapter.entry.title} className="carousel-peek-media" preloadVideo />
            {previousChapter.media?.type === "video" && <span className="carousel-peek-video"><Play fill="currentColor" /></span>}
          </span>
          <span className="carousel-peek-caption">
            <small>previous chapter</small>
            <strong>{previousChapter.entry.title}</strong>
          </span>
          <span className="carousel-peek-icon" aria-hidden="true"><Heart fill="currentColor" /></span>
        </button>
      )}

      <div className="carousel-focus">
        <div
          className="carousel-active-media"
          key={`${active.entry.id}-${active.mediaIndex}`}
        >
          <span className="photo-tape photo-tape-left" aria-hidden="true" />
          <span className="photo-tape photo-tape-right" aria-hidden="true" />
          <MainMediaTag
            className={`carousel-tap-target ${hasMultipleMoments ? "is-tappable" : ""}`}
            {...(hasMultipleMoments ? {
              type: "button",
              onClick: tapNext,
              "aria-label": "Tampilkan momen berikutnya",
              title: "Tampilkan momen berikutnya"
            } : {})}
          >
            <MediaAsset media={active.media} title={active.entry.title} className="carousel-main-media" eager autoPlayVideo />
            {hasMultipleMoments && (
              <span className="carousel-tap-cue" aria-hidden="true">
                <span className="carousel-tap-cue-icon"><MousePointerClick /></span>
                <span className="carousel-tap-cue-copy">
                  <strong>tap foto</strong>
                  <small>lihat momen lainnya</small>
                </span>
              </span>
            )}
          </MainMediaTag>
          <button
            className="memory-open-viewer"
            ref={viewerButtonRef}
            type="button"
            onClick={onOpenViewer}
            aria-label={active.media?.type === "video" ? "Buka video penuh" : "Buka foto penuh"}
            title="Lihat ukuran penuh"
          >
            <Maximize2 />
          </button>
          <div className="carousel-index" aria-live="polite">
            <Heart fill="currentColor" />
            <span>{String(active.mediaIndex + 1).padStart(2, "0")}</span>
            <i />
            <span>{String(active.mediaCount).padStart(2, "0")}</span>
          </div>
        </div>

      </div>

      {hasMultipleChapters && (
        <button className="carousel-peek carousel-peek-right" type="button" onClick={() => moveChapter(1)} aria-label="Chapter berikutnya" title="Chapter berikutnya">
          <span className="carousel-peek-visual" aria-hidden="true">
            <MediaAsset media={nextChapter.media} title={nextChapter.entry.title} className="carousel-peek-media" preloadVideo />
            {nextChapter.media?.type === "video" && <span className="carousel-peek-video"><Play fill="currentColor" /></span>}
          </span>
          <span className="carousel-peek-caption">
            <small>next chapter</small>
            <strong>{nextChapter.entry.title}</strong>
          </span>
          <span className="carousel-peek-icon" aria-hidden="true"><Sparkles /></span>
        </button>
      )}
    </div>
  );
}

function MemoryDots({ items, activeIndex, select }) {
  const active = items[activeIndex];
  if (!active || active.mediaCount < 2) return null;
  const firstMomentIndex = activeIndex - active.mediaIndex;
  const moments = items.slice(firstMomentIndex, firstMomentIndex + active.mediaCount);

  return (
    <div className="memory-dots" aria-label={`Pilih momen dari ${active.entry.title}`}>
      {moments.map((item, momentIndex) => {
        const itemIndex = firstMomentIndex + momentIndex;
        return (
          <button
            className={itemIndex === activeIndex ? "is-active" : ""}
            key={`${item.entry.id}-${item.mediaIndex}`}
            type="button"
            onClick={() => select(itemIndex)}
            aria-label={`Buka momen ${momentIndex + 1}`}
            aria-current={itemIndex === activeIndex ? "true" : undefined}
            title={`Momen ${momentIndex + 1}`}
          >
            <Heart fill={itemIndex === activeIndex ? "currentColor" : "none"} />
          </button>
        );
      })}
    </div>
  );
}

export function HomeApp() {
  const mainRef = useRef(null);
  const viewerButtonRef = useRef(null);
  const [memories, setMemories] = useState([]);
  const [config, setConfig] = useState({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [transitionMode, setTransitionMode] = useState("navigation");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewerOpen, setViewerOpen] = useState(false);
  const carouselItems = useMemo(() => flattenMemories(memories), [memories]);
  const chapterStops = useMemo(() => getThreadStops(carouselItems), [carouselItems]);
  const active = carouselItems[activeIndex];
  const activeThreadStop = useMemo(() => {
    return Math.max(0, chapterStops.findIndex(({ item }) => item.entry.id === active?.entry.id));
  }, [active?.entry.id, chapterStops]);
  const threadPalette = THREAD_PALETTES[activeThreadStop % THREAD_PALETTES.length];

  function closeViewer() {
    setViewerOpen(false);
    window.requestAnimationFrame(() => viewerButtonRef.current?.focus({ preventScroll: true }));
  }

  const loadData = useCallback(async () => {
    try {
      const [gallery, settings] = await Promise.all([
        request("/api/gallery"),
        request("/api/site-config")
      ]);
      if (!Array.isArray(gallery)) throw new Error("Format galeri tidak valid.");
      setMemories(gallery);
      setConfig(settings || {});
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Galeri belum bisa dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const channel = createSyncChannel();
    channel?.addEventListener("message", loadData);
    return () => channel?.close();
  }, [loadData]);

  useEffect(() => {
    if (!carouselItems.length) return;
    const featuredIndex = carouselItems.findIndex((item) => item.entry.featured);
    setActiveIndex(featuredIndex >= 0 ? featuredIndex : 0);
  }, [carouselItems.length]);

  const moveMoment = useCallback((step, source = "tap") => {
    const current = carouselItems[activeIndex];
    if (!current || current.mediaCount < 2) return;
    setTransitionMode(source);
    setDirection(step > 0 ? 1 : -1);
    const firstMomentIndex = activeIndex - current.mediaIndex;
    const nextMomentIndex = getCircularIndex(current.mediaIndex + step, current.mediaCount);
    setActiveIndex(firstMomentIndex + nextMomentIndex);
  }, [activeIndex, carouselItems]);

  const moveChapter = useCallback((step) => {
    if (chapterStops.length < 2) return;
    const currentChapterIndex = Math.max(
      0,
      chapterStops.findIndex(({ item }) => item.entry.id === carouselItems[activeIndex]?.entry.id)
    );
    const targetChapter = chapterStops[getCircularIndex(currentChapterIndex + step, chapterStops.length)];
    if (!targetChapter) return;
    setTransitionMode("navigation");
    setDirection(step > 0 ? 1 : -1);
    setActiveIndex(targetChapter.itemIndex);
  }, [activeIndex, carouselItems, chapterStops]);

  const selectMemory = useCallback((index) => {
    const staysInChapter = carouselItems[index]?.entry.id === carouselItems[activeIndex]?.entry.id;
    setTransitionMode(staysInChapter ? "tap" : "navigation");
    setDirection(index >= activeIndex ? 1 : -1);
    setActiveIndex(index);
  }, [activeIndex, carouselItems]);

  async function openAdmin() {
    try {
      await request("/api/admin/shortcut", { method: "POST" });
      window.location.href = "/admin.html";
    } catch {
      setError("Panel admin belum bisa dibuka.");
    }
  }

  useEffect(() => {
    function handleKeyboard(event) {
      if ((event.ctrlKey || event.metaKey) && event.altKey && !event.shiftKey && event.key.toLowerCase() === "a") {
        event.preventDefault();
        openAdmin();
        return;
      }
      if (event.target.closest?.("button, input, textarea, select, a")) return;
      if (event.key === "ArrowLeft") moveChapter(-1);
      if (event.key === "ArrowRight") moveChapter(1);
    }
    document.addEventListener("keydown", handleKeyboard);
    return () => document.removeEventListener("keydown", handleKeyboard);
  }, [moveChapter]);

  useMotion((reducedMotion) => {
    const main = mainRef.current;
    if (!main) return;
    const spinner = main.querySelector(".home-loading svg");
    if (spinner && !reducedMotion) gsap.to(spinner, { rotation: 360, duration: 1, ease: "none", repeat: -1 });
    if (loading) return;
    const cleanup = [...main.querySelectorAll(".chapter-navigation button")].map((button) => bindHover(
      button, button, { borderColor: "#c5496a", backgroundColor: "#fff0f4" }, { borderColor: "#e5c6cf", backgroundColor: "#ffffff" }, reducedMotion
    ));
    const media = gsap.matchMedia(main);
    if (!reducedMotion) media.add("(min-width: 901px) and (pointer: fine)", () => {
      const layers = [...main.querySelectorAll(".memory-thread-line, .memory-thread-stations")];
      const followers = layers.map((layer) => ({ x: gsap.quickTo(layer, "x", { duration: 0.42, ease: "power3.out" }), y: gsap.quickTo(layer, "y", { duration: 0.42, ease: "power3.out" }) }));
      const move = (event) => {
        if (event.pointerType === "touch") return;
        const bounds = main.getBoundingClientRect();
        const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 8;
        const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 6;
        followers.forEach((follow) => { follow.x(x); follow.y(y); });
      };
      const reset = () => followers.forEach((follow) => { follow.x(0); follow.y(0); });
      main.addEventListener("pointermove", move);
      main.addEventListener("pointerleave", reset);
      return () => { main.removeEventListener("pointermove", move); main.removeEventListener("pointerleave", reset); };
    });
    return () => { cleanup.forEach((dispose) => dispose()); media.revert(); };
  }, { scope: mainRef, dependencies: [loading, chapterStops.length] });

  return (
    <div className="home-app cute-home">
      <header className="home-header">
        <Logo />
        <p className="header-love-note"><Heart fill="currentColor" /> for us, always</p>
      </header>

      <main
        className="scrapbook-main"
        ref={mainRef}
        style={{ "--thread-accent": threadPalette.accent, "--thread-soft": threadPalette.soft }}
      >
        <MemoryThread items={carouselItems} activeIndex={activeIndex} select={selectMemory} />
        <span className="cute-sticker sticker-you" aria-hidden="true">you + me</span>
        <span className="cute-sticker sticker-sparkle" aria-hidden="true"><Sparkles /></span>

        <div className="scrapbook-intro">
          <p><Sparkles /> Our little archive</p>
          <span>{memories.length} {memories.length === 1 ? "sweet chapter" : "sweet chapters"}</span>
        </div>

        {loading ? (
          <div className="home-loading"><RefreshCw /><span>Menyiapkan kenangan kita</span></div>
        ) : error && !carouselItems.length ? (
          <div className="home-error"><strong>Koneksi terputus</strong><span>{error}</span><button type="button" onClick={loadData}>Coba lagi</button></div>
        ) : (
          <>
            <ChapterPicker stops={chapterStops} activeId={active?.entry.id} onSelect={selectMemory} />

            {active && (
              <div className="memory-heading">
                <p><CalendarDays /> {formatDate(active.entry.createdAt)}{active.entry.featured && <span><Heart fill="currentColor" /> Our favorite</span>}</p>
                <h1>{active.entry.title}</h1>
              </div>
            )}

            <MemoryStage
              items={carouselItems}
              activeIndex={activeIndex}
              direction={direction}
              transitionMode={transitionMode}
              moveMoment={moveMoment}
              moveChapter={moveChapter}
              onOpenViewer={() => setViewerOpen(true)}
              viewerButtonRef={viewerButtonRef}
            />

            {chapterStops.length > 1 && (
              <nav className="chapter-navigation" aria-label="Pindah chapter">
                <button type="button" onClick={() => moveChapter(-1)}><ChevronLeft /><span>Chapter sebelumnya</span></button>
                <button type="button" onClick={() => moveChapter(1)}><span>Chapter berikutnya</span><ChevronRight /></button>
              </nav>
            )}

            {active?.mediaCount > 0 && <p className="moment-position" aria-live="polite">{active.media?.type === "video" ? "Video" : "Foto"} {active.mediaIndex + 1} dari {active.mediaCount} dalam chapter ini</p>}
            <MemoryDots items={carouselItems} activeIndex={activeIndex} select={selectMemory} />

            {active && <MemoryStory key={`story-${active.entry.id}`} entry={active.entry} />}

            <div className="center-player-wrap">
              <MusicPlayer config={config} activeItem={active} hasMultiple={false} />
            </div>
          </>
        )}
      </main>

      {viewerOpen && active && (
        <MemoryViewer
          item={active}
          onClose={closeViewer}
          onPrevious={() => moveMoment(-1, "navigation")}
          onNext={() => moveMoment(1, "navigation")}
        />
      )}

      <footer className="cute-footer">
        <span><Heart fill="currentColor" /> Gallery of Us</span>
        <span>{new Date().getFullYear()}</span>
      </footer>
    </div>
  );
}
