import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Heart } from "lucide-react";
import { formatDate, getMemoryMedia } from "../lib/media";
import { gsap, useMotion } from "../lib/motion";
import { buildThread } from "../lib/thread-path";
import { daysBetween, describeElapsed, getMemoryDay, threadSlack } from "../lib/timeline";
import { MemoryPolaroid } from "./MemoryPolaroid";
import { MemoryStory } from "./MemoryStory";
import { ThreadSpool } from "./ThreadSpool";
import "./memory-timeline.css";

const PAPER_COLORS = ["#ffc8d6", "#b9f3d0", "#badbff", "#ffe58f"];

// Layout position inside the timeline. Offsets ignore transforms, so tilted or
// swinging photos never move the thread.
function positionWithin(element, container) {
  let x = 0;
  let y = 0;
  let node = element;
  while (node && node !== container) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent;
  }
  return { x: x + element.offsetWidth / 2, top: y, bottom: y + element.offsetHeight };
}

function readStops(container) {
  return [...container.querySelectorAll("[data-thread-row]")].map((row) => {
    const bounds = positionWithin(row, container);
    const pin = row.querySelector("[data-thread-in]");
    const exit = row.querySelector("[data-thread-out]") || pin;
    const exitPosition = positionWithin(exit, container);
    const inY = pin ? positionWithin(pin, container).top + 4 : exitPosition.top;
    return {
      x: exitPosition.x,
      inY,
      // Tuck the end behind the photo so its tilt never exposes a gap.
      outY: pin && exit !== pin ? exitPosition.bottom - 16 : exitPosition.top,
      // The row's own padding is the gap the thread swings through.
      top: bounds.top + Number.parseFloat(getComputedStyle(row).paddingTop),
      bottom: bounds.bottom
    };
  });
}

function MemoryRow({ entry, index, day, slack, elapsed, knot, onOpen }) {
  const description = entry.description?.trim();

  return (
    <li
      className={`memory-row ${index % 2 ? "is-left" : "is-right"}`}
      id={`kenangan-${entry.id}`}
      data-thread-row
      data-memory={entry.id}
      style={{ "--slack": slack, "--paper": PAPER_COLORS[index % PAPER_COLORS.length], "--tilt": `${index % 2 ? -1.6 : 1.4}deg` }}
    >
      {elapsed && <ElapsedTag knot={knot}>{elapsed}</ElapsedTag>}
      <article aria-labelledby={`judul-${entry.id}`}>
        <div className="memory-hang">
          <span className="clothespin" data-thread-in aria-hidden="true" />
          <div className="memory-swing" data-thread-out>
            <MemoryPolaroid entry={entry} media={getMemoryMedia(entry)} eager={index === 0} onOpen={(moment) => onOpen(entry.id, moment)} />
          </div>
        </div>
        <div className="memory-note">
          <p className="memory-date">
            <time>{formatDate(day)}</time>
            {entry.featured && <span><Heart fill="currentColor" aria-hidden="true" /> Favorit kita</span>}
          </p>
          <h2 id={`judul-${entry.id}`}>{entry.title}</h2>
          {description && <MemoryStory description={description} />}
        </div>
      </article>
    </li>
  );
}

function ElapsedTag({ knot, children }) {
  return (
    <p className="elapsed-tag" style={knot ? { left: `${knot.x}px`, top: `${knot.y}px` } : { visibility: "hidden" }}>
      {children}
    </p>
  );
}

export function MemoryTimeline({ memories, onOpen, scrollToMemory, player }) {
  const containerRef = useRef(null);
  const threadRef = useRef(null);
  const drawn = useRef({ y: 0, started: false, reached: new Set() });
  const [thread, setThread] = useState({ path: "", knots: [], width: 0, height: 0, pins: [] });
  const today = useMemo(() => new Date(), []);

  const rows = useMemo(() => memories.map((entry, index) => {
    const day = getMemoryDay(entry);
    const previousDay = index ? getMemoryDay(memories[index - 1]) : null;
    return {
      entry,
      day,
      slack: index ? threadSlack(daysBetween(previousDay, day)) : 0,
      elapsed: index && previousDay && day ? describeElapsed(previousDay, day) : ""
    };
  }), [memories]);
  const firstDay = rows[0].day;
  const lastDay = rows[rows.length - 1].day;
  const untilToday = lastDay ? describeElapsed(lastDay, today) : "";

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const stops = readStops(container);
    const next = {
      ...buildThread(stops),
      width: container.clientWidth,
      height: container.clientHeight,
      pins: stops.slice(1).map((stop) => stop.inY)
    };
    // The observer always reports once on mount; an unchanged thread must keep
    // its identity or the opening draw would restart halfway.
    setThread((current) => current.path === next.path && current.height === next.height ? current : next);
  }, []);

  useLayoutEffect(measure, [measure, rows]);

  useEffect(() => {
    // Expanding a story or opening the Spotify player moves every photo below it.
    const observer = new ResizeObserver(measure);
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [measure]);

  useMotion((reducedMotion) => {
    const container = containerRef.current;
    const reveal = threadRef.current;
    if (!thread.path || !reveal) return;
    const hangers = [...container.querySelectorAll(".memory-swing")];
    const state = drawn.current;

    function paint() {
      reveal.style.clipPath = `inset(0 0 ${Math.max(0, thread.height - state.y)}px 0)`;
      if (reducedMotion) return;
      thread.pins.forEach((pinY, index) => {
        if (pinY > state.y || state.reached.has(index)) return;
        state.reached.add(index);
        const photo = hangers[index];
        if (!photo) return;
        const tilt = gsap.getProperty(photo, "rotation");
        // The thread tugs the photo as it arrives, then the photo settles.
        gsap.timeline({ onComplete: () => gsap.set(photo, { clearProps: "transform" }) })
          .to(photo, { rotation: tilt + (index % 2 ? -3.2 : 3.2), duration: 0.22, ease: "power2.out" })
          .to(photo, { rotation: tilt, duration: 1.7, ease: "elastic.out(1, 0.3)" });
      });
    }

    if (reducedMotion) {
      state.y = thread.height;
      state.started = true;
      paint();
      return;
    }

    function follow() {
      const scrollRange = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollRange > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollRange)) : 1;
      // The tip sits below the middle of the screen and reaches the bottom edge
      // exactly when the page does, so the last photo is always reached.
      const tip = window.innerHeight * (0.66 + 0.34 * progress);
      const target = Math.min(thread.height, tip - container.getBoundingClientRect().top);
      gsap.to(state, {
        y: target,
        duration: state.started ? 0.4 : 1.3,
        ease: state.started ? "power2.out" : "power1.inOut",
        overwrite: true,
        onUpdate: paint
      });
      state.started = true;
    }

    paint();
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
      gsap.killTweensOf(state);
    };
  }, { scope: containerRef, dependencies: [thread] });

  return (
    <div className="memory-timeline" ref={containerRef}>
      <svg className="thread-canvas" width={thread.width} height={thread.height} aria-hidden="true">
        <path className="thread-ahead" d={thread.path} />
      </svg>
      <svg className="thread-canvas" ref={threadRef} width={thread.width} height={thread.height} style={{ clipPath: "inset(0 0 100% 0)" }} aria-hidden="true">
        <path className="thread-outline" d={thread.path} />
        <path className="thread-yarn" d={thread.path} />
      </svg>

      <header className="timeline-opening" data-thread-row>
        <div className="timeline-intro">
          <h1>Cerita kita, dari awal</h1>
          <p>{memories.length} kenangan di satu benang{firstDay ? `, dari ${formatDate(firstDay)} sampai hari ini` : ""}.</p>
          {memories.length > 2 && (
            <button className="timeline-jump" type="button" onClick={() => scrollToMemory(memories[memories.length - 1].id)}>
              Langsung ke yang terbaru <ArrowDown aria-hidden="true" />
            </button>
          )}
        </div>
        <ThreadSpool />
        <div className="timeline-player">{player}</div>
      </header>

      <ol className="memory-rows">
        {rows.map((row, index) => (
          <MemoryRow key={row.entry.id} {...row} index={index} knot={thread.knots[index]} onOpen={onOpen} />
        ))}
        <li
          className={`memory-row is-today ${rows.length % 2 ? "is-left" : "is-right"}`}
          data-thread-row
          style={{ "--slack": threadSlack(daysBetween(lastDay, today)) }}
        >
          {untilToday && <ElapsedTag knot={thread.knots[rows.length]}>{untilToday}</ElapsedTag>}
          <div className="memory-hang">
            <span className="clothespin" data-thread-in aria-hidden="true" />
            <div className="next-memory">
              <strong>Hari ini</strong>
              <p>Kenangan berikutnya digantung di sini.</p>
            </div>
          </div>
        </li>
      </ol>
    </div>
  );
}
