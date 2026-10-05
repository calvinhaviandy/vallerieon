import { useRef } from "react";
import { ChevronDown, Images } from "lucide-react";
import { MediaAsset } from "../components/MediaAsset";
import { formatDate } from "../lib/media";
import { gsap, useMotion } from "../lib/motion";
import "./chapter-picker.css";

export function ChapterPicker({ stops = [], activeId, onSelect }) {
  const pickerRef = useRef(null);
  const chapters = Array.isArray(stops) ? stops.filter((stop) => stop?.item?.entry) : [];
  const chapterIds = chapters.map(({ item }) => item.entry.id).join("|");

  useMotion((reducedMotion) => {
    const picker = pickerRef.current;
    if (!picker) return;
    const chevron = picker.querySelector(".chapter-picker-chevron");
    const removers = [];
    const context = gsap.context(() => {
      gsap.set(chevron, { rotation: picker.open ? 180 : 0 });
    }, pickerRef);
    const updateChevron = () => context.add(() => {
      gsap.to(chevron, {
        rotation: picker.open ? 180 : 0,
        duration: reducedMotion ? 0 : 0.16,
        ease: "power2.out",
        overwrite: "auto"
      });
    });
    picker.addEventListener("toggle", updateChevron);
    removers.push(() => picker.removeEventListener("toggle", updateChevron));

    picker.querySelectorAll(".chapter-picker-card").forEach((card) => {
      let hovered = false;
      let focused = false;
      const active = card.classList.contains("is-active");
      const update = () => context.add(() => {
        const highlighted = hovered || focused;
        gsap.to(card, {
          backgroundColor: active ? "#fff2f6" : highlighted ? "#fff8fa" : "#ffffff",
          borderColor: active ? "#ad4666" : highlighted ? "#ba7d93" : "#dfc8d1",
          duration: reducedMotion ? 0 : 0.16,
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
      const focus = () => { focused = card.matches(":focus-visible"); update(); };
      const blur = () => { focused = false; update(); };
      const bindings = [["pointerenter", enter], ["pointerleave", leave], ["focus", focus], ["blur", blur]];
      bindings.forEach(([type, listener]) => card.addEventListener(type, listener));
      if (card.matches(":hover") && window.matchMedia("(hover: hover)").matches) hovered = true;
      focused = card.matches(":focus-visible");
      if (hovered || focused) update();
      removers.push(() => bindings.forEach(([type, listener]) => card.removeEventListener(type, listener)));
    });

    return () => {
      removers.forEach((remove) => remove());
      context.revert();
    };
  }, { scope: pickerRef, dependencies: [chapterIds, activeId] });

  if (!chapters.length) return null;

  const activeChapter = Math.max(0, chapters.findIndex(({ item }) => item.entry.id === activeId));
  const position = String(activeChapter + 1).padStart(2, "0");
  const total = String(chapters.length).padStart(2, "0");

  return (
    <details className="chapter-picker" ref={pickerRef}>
      <summary className="chapter-picker-toggle">
        <span className="chapter-picker-toggle-copy">
          <Images aria-hidden="true" />
          <span className="chapter-picker-label-closed">Lihat semua kenangan</span>
          <span className="chapter-picker-label-open">Tutup daftar kenangan</span>
        </span>
        <span className="chapter-picker-position">Chapter {position} / {total}</span>
        <ChevronDown className="chapter-picker-chevron" aria-hidden="true" />
      </summary>

      <nav className="chapter-picker-list" aria-label="Pilih chapter kenangan">
        {chapters.map(({ item, itemIndex }, index) => {
          const entry = item.entry;
          const isActive = entry.id === activeId;
          return (
            <button
              className={`chapter-picker-card ${isActive ? "is-active" : ""}`}
              key={entry.id}
              type="button"
              aria-current={isActive ? "true" : undefined}
              onClick={() => onSelect?.(itemIndex)}
              title={entry.title}
            >
              <span className="chapter-picker-thumbnail" aria-hidden="true">
                <MediaAsset media={item.media} title={entry.title} className="chapter-picker-media" />
                <span className="chapter-picker-number">{String(index + 1).padStart(2, "0")}</span>
              </span>
              <span className="chapter-picker-card-copy">
                <strong>{entry.title || "Kenangan kita"}</strong>
                <span>{formatDate(entry.createdAt)}</span>
                {isActive && <small>Sedang dibuka</small>}
              </span>
            </button>
          );
        })}
      </nav>
    </details>
  );
}
