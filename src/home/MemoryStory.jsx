import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { gsap, useMotion } from "../lib/motion";

export function MemoryStory({ description }) {
  const [expanded, setExpanded] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const buttonRef = useRef(null);
  const toggled = useRef(false);
  const paragraphRef = useRef(null);
  const storyId = useId();

  useMotion((reducedMotion) => {
    const chevron = buttonRef.current?.querySelector("svg");
    if (!chevron || !toggled.current) return;
    gsap.fromTo(chevron, { rotation: expanded ? 0 : 180 }, {
      rotation: expanded ? 180 : 0,
      duration: reducedMotion ? 0 : 0.18,
      ease: "power2.out"
    });
  }, { scope: buttonRef, dependencies: [expanded, hasMore] });

  function toggle() {
    toggled.current = true;
    setExpanded((value) => !value);
  }

  useEffect(() => {
    const paragraph = paragraphRef.current;
    if (!paragraph || expanded) return;
    const measure = () => setHasMore(paragraph.scrollHeight > paragraph.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(paragraph);
    return () => observer.disconnect();
  }, [description, expanded]);

  return (
    <>
      <p ref={paragraphRef} id={storyId} className={`memory-story ${expanded ? "is-expanded" : ""}`}>{description}</p>
      {hasMore && (
        <button ref={buttonRef} className="memory-story-toggle" type="button" aria-expanded={expanded} aria-controls={storyId} onClick={toggle}>
          {expanded ? "Tutup cerita" : "Baca cerita lengkap"}<ChevronDown aria-hidden="true" />
        </button>
      )}
    </>
  );
}
