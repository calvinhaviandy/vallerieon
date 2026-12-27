import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Heart, Maximize2, Play } from "lucide-react";
import { MediaAsset } from "../components/MediaAsset";

function mediaLabel(media) {
  return media?.type === "video" ? "video" : "foto";
}

export function MemoryPolaroid({ entry, media, eager, onOpen }) {
  const stripRef = useRef(null);
  const [current, setCurrent] = useState(0);
  const slides = media.length ? media : [null];
  const hasMultiple = slides.length > 1;

  function trackSlide(event) {
    const { scrollLeft, clientWidth } = event.currentTarget;
    if (clientWidth) setCurrent(Math.min(slides.length - 1, Math.round(scrollLeft / clientWidth)));
  }

  function showSlide(index) {
    const strip = stripRef.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip?.scrollTo({ left: index * strip.clientWidth, behavior: reducedMotion ? "auto" : "smooth" });
  }

  return (
    <div className={`polaroid ${entry.featured ? "is-featured" : ""} ${hasMultiple ? "is-stacked" : ""}`}>
      <div className="polaroid-strip" ref={stripRef} onScroll={hasMultiple ? trackSlide : undefined}>
        {slides.map((item, index) => {
          const label = mediaLabel(item);
          const position = hasMultiple ? ` ${index + 1} dari ${slides.length}` : "";
          return (
            <button
              className="polaroid-slide"
              data-moment={index}
              key={item?.storagePath || item?.url || item?.filename || index}
              type="button"
              onClick={() => onOpen(index)}
              aria-label={`Buka ${label}${position} ukuran penuh: ${entry.title}`}
            >
              <MediaAsset media={item} title={entry.title} className="polaroid-media" eager={eager && index === 0} autoPlayVideo />
              <span className="polaroid-zoom" aria-hidden="true">
                {item?.type === "video" ? <Play fill="currentColor" /> : <Maximize2 />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="polaroid-lip">
        {hasMultiple && (
          <>
            <button type="button" onClick={() => showSlide(current - 1)} disabled={current === 0} aria-label="Foto sebelumnya">
              <ChevronLeft aria-hidden="true" />
            </button>
            <span aria-live="polite">{current + 1} dari {slides.length}</span>
            <button type="button" onClick={() => showSlide(current + 1)} disabled={current === slides.length - 1} aria-label="Foto berikutnya">
              <ChevronRight aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      {entry.featured && <Heart className="polaroid-heart" fill="currentColor" aria-hidden="true" />}
    </div>
  );
}
