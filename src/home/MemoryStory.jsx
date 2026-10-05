import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Heart } from "lucide-react";
import { gsap, useMotion } from "../lib/motion";

export function MemoryStory({ entry }) {
  const [expanded, setExpanded] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const storyRef = useRef(null);
  const paragraphRef = useRef(null);
  const storyId = useId();
  const description = entry.description?.trim() || "Memori kecil yang tetap berarti.";

  useMotion((reducedMotion) => {
    const story = storyRef.current;
    if (reducedMotion) {
      gsap.set(story, { opacity: 1, y: 0 });
      return;
    }
    gsap.fromTo(story, { opacity: 0, y: 10 }, {
      opacity: 1,
      y: 0,
      duration: 0.28,
      ease: "power2.out",
      clearProps: "opacity,transform"
    });
  }, { scope: storyRef, dependencies: [entry.id] });

  useMotion((reducedMotion) => {
    const button = storyRef.current?.querySelector(".story-read-more");
    if (!button) return;
    const chevron = button.querySelector("svg");
    const context = gsap.context(() => {
      gsap.set(chevron, { rotation: button.getAttribute("aria-expanded") === "true" ? 180 : 0 });
    }, storyRef);
    // The native click runs before React updates aria-expanded, so the target
    // matches the state that the existing React click handler is about to set.
    const rotateChevron = () => context.add(() => {
      gsap.to(chevron, {
        rotation: button.getAttribute("aria-expanded") === "true" ? 0 : 180,
        duration: reducedMotion ? 0 : 0.18,
        ease: "power2.out",
        overwrite: "auto"
      });
    });
    button.addEventListener("click", rotateChevron);
    return () => {
      button.removeEventListener("click", rotateChevron);
      context.revert();
    };
  }, { scope: storyRef, dependencies: [hasMore] });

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
    <article className="active-story" ref={storyRef}>
      <h2>Di balik momen ini <Heart aria-hidden="true" /></h2>
      <p ref={paragraphRef} id={storyId} className={expanded ? "is-expanded" : ""}>{description}</p>
      {hasMore && (
        <button className="story-read-more" type="button" aria-expanded={expanded} aria-controls={storyId} onClick={() => setExpanded((value) => !value)}>
          {expanded ? "Tutup cerita" : "Baca cerita lengkap"}<ChevronDown aria-hidden="true" />
        </button>
      )}
      <span className="story-signature">with love, us <Heart fill="currentColor" /></span>
    </article>
  );
}
