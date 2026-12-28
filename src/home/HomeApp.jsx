import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Heart, Images, Mail, RefreshCw } from "lucide-react";
import { Logo } from "../components/Logo";
import { createSyncChannel, request } from "../lib/api";
import { flattenMemories } from "../lib/media";
import { gsap, useMotion } from "../lib/motion";
import { sortByMemoryDay } from "../lib/timeline";
import { Envelope } from "./Envelope";
import { MemoryTimeline } from "./MemoryTimeline";
import { MemoryViewer } from "./MemoryViewer";
import { MusicPlayer } from "./MusicPlayer";

const OPENED_KEY = "gallery-envelope-opened";
const ADMIN_TAPS = 5;
const ADMIN_TAP_GAP_MS = 700;

function wasOpenedHere() {
  try {
    return window.localStorage.getItem(OPENED_KEY) === "yes";
  } catch {
    return false;
  }
}

function rememberOpened(opened) {
  try {
    if (opened) window.localStorage.setItem(OPENED_KEY, "yes");
    else window.localStorage.removeItem(OPENED_KEY);
  } catch {
    // Without storage the envelope simply greets every visit.
  }
}

function getMemoryRow(id) {
  return document.querySelector(`[data-memory="${CSS.escape(id)}"]`);
}

function scrollToMemory(id) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  getMemoryRow(id)?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
}

// Moves between memories relative to the one currently at the top of the screen.
function stepMemory(memories, step) {
  const tops = memories.map((entry) => getMemoryRow(entry.id)?.getBoundingClientRect().top ?? Infinity);
  // Just past the scroll margin that scrollToMemory leaves above a photo.
  const current = tops.filter((top) => top <= 130).length - 1;
  const target = memories[current + step];
  if (target) scrollToMemory(target.id);
  else if (step < 0) window.scrollTo({ top: 0, behavior: "smooth" });
}

// On a Mac, Option + A types "å", so the physical key counts as well.
function isLetterA(event) {
  return event.key.toLowerCase() === "a" || event.code === "KeyA";
}

export function HomeApp() {
  const mainRef = useRef(null);
  const openedFrom = useRef("");
  const [memories, setMemories] = useState([]);
  const [config, setConfig] = useState({});
  const [viewerIndex, setViewerIndex] = useState(-1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // null while it is open, otherwise { question }; an empty question means it
  // is not locked and opens with a tap.
  const [envelope, setEnvelope] = useState(null);
  const moments = useMemo(() => flattenMemories(memories), [memories]);
  const viewed = moments[viewerIndex];

  const openViewer = useCallback((id, moment) => {
    openedFrom.current = id;
    setViewerIndex(moments.findIndex((item) => item.entry.id === id && item.mediaIndex === moment));
  }, [moments]);

  function closeViewer() {
    const { entry, mediaIndex } = viewed;
    setViewerIndex(-1);
    // Leave the page at the photo that was just on screen, not where it started.
    window.requestAnimationFrame(() => {
      const row = getMemoryRow(entry.id);
      const strip = row?.querySelector(".polaroid-strip");
      if (!strip) return;
      strip.scrollTo({ left: mediaIndex * strip.clientWidth, behavior: "instant" });
      if (openedFrom.current !== entry.id) row.scrollIntoView({ behavior: "instant", block: "start" });
      row.querySelector(".polaroid-zoom").focus({ preventScroll: true });
    });
  }

  function moveViewer(step) {
    setViewerIndex((index) => (moments[index + step] ? index + step : index));
  }

  const loadData = useCallback(async () => {
    try {
      const [gallery, settings] = await Promise.all([
        request("/api/gallery"),
        request("/api/site-config")
      ]);
      if (!Array.isArray(gallery)) throw new Error("Format galeri tidak valid.");
      const sorted = sortByMemoryDay(gallery);
      setMemories(sorted);
      setConfig(settings || {});
      setError("");
      if (!wasOpenedHere()) setEnvelope((current) => current || { question: "" });
      return sorted;
    } catch (loadError) {
      if (loadError.data?.locked) {
        setMemories([]);
        setViewerIndex(-1);
        setEnvelope({ question: loadError.data.question });
      } else {
        setError(loadError.message || "Galeri belum bisa dimuat.");
      }
      return null;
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

  async function unlock(answer) {
    if (!envelope.question) return memories;
    await request("/api/gate/open", { method: "POST", body: JSON.stringify({ answer }) });
    const opened = await loadData();
    if (!opened) throw new Error("Jawabannya benar, tapi fotonya belum bisa dimuat. Coba sekali lagi.");
    return opened;
  }

  function enterGallery() {
    rememberOpened(true);
    setEnvelope(null);
    window.scrollTo({ top: 0, behavior: "instant" });
    window.requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
  }

  async function closeEnvelope() {
    try {
      await request("/api/gate/close", { method: "POST" });
      rememberOpened(false);
      await loadData();
    } catch {
      setError("Amplopnya belum bisa ditutup.");
    }
  }

  async function openAdmin() {
    try {
      await request("/api/admin/shortcut", { method: "POST" });
      window.location.href = "/admin.html";
    } catch {
      setError("Panel admin belum bisa dibuka.");
    }
  }

  // The way in for a phone, which has no keyboard for the shortcut: a few quick
  // taps on the logo. Visitors have no use for it, so nothing on the page says so.
  useEffect(() => {
    let taps = 0;
    let lastTapAt = 0;
    function countTaps(event) {
      if (!event.target.closest?.(".brand-logo")) return;
      taps = event.timeStamp - lastTapAt < ADMIN_TAP_GAP_MS ? taps + 1 : 1;
      lastTapAt = event.timeStamp;
      if (taps < ADMIN_TAPS) return;
      taps = 0;
      openAdmin();
    }
    document.addEventListener("pointerup", countTaps);
    return () => document.removeEventListener("pointerup", countTaps);
  }, []);

  useEffect(() => {
    function handleKeyboard(event) {
      if ((event.ctrlKey || event.metaKey) && event.altKey && !event.shiftKey && isLetterA(event)) {
        event.preventDefault();
        openAdmin();
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target.closest?.("input, textarea, select, .polaroid-strip, .postcard-story")) return;
      if (event.key === "ArrowLeft") stepMemory(memories, -1);
      if (event.key === "ArrowRight") stepMemory(memories, 1);
    }
    document.addEventListener("keydown", handleKeyboard);
    return () => document.removeEventListener("keydown", handleKeyboard);
  }, [memories]);

  useMotion((reducedMotion) => {
    const spinner = mainRef.current?.querySelector(".home-loading svg");
    if (spinner && !reducedMotion) gsap.to(spinner, { rotation: 360, duration: 1, ease: "none", repeat: -1 });
  }, { scope: mainRef, dependencies: [loading, envelope] });

  if (envelope) {
    return <Envelope question={envelope.question} onUnlock={unlock} onOpened={enterGallery} />;
  }

  return (
    <div className="home-app cute-home">
      <header className="home-header">
        <Logo />
        <p className="header-love-note"><Heart fill="currentColor" /> for us, always</p>
      </header>

      <main className="scrapbook-main" ref={mainRef} tabIndex={-1}>
        {loading ? (
          <div className="home-loading"><RefreshCw /><span>Menyiapkan kenangan kita</span></div>
        ) : error && !memories.length ? (
          <div className="home-error"><strong>Koneksi terputus</strong><span>{error}</span><button type="button" onClick={loadData}>Coba lagi</button></div>
        ) : memories.length ? (
          <MemoryTimeline
            memories={memories}
            onOpen={openViewer}
            scrollToMemory={scrollToMemory}
            player={<MusicPlayer config={config} />}
          />
        ) : (
          <div className="home-empty-state">
            <Images />
            <h1>Belum ada kenangan</h1>
            <p>Foto pertama kita akan digantung di sini.</p>
          </div>
        )}
      </main>

      {viewed && (
        <MemoryViewer
          item={viewed}
          hasPrevious={viewerIndex > 0}
          hasNext={viewerIndex < moments.length - 1}
          onClose={closeViewer}
          onPrevious={() => moveViewer(-1)}
          onNext={() => moveViewer(1)}
        />
      )}

      <footer className="cute-footer">
        <span><Heart fill="currentColor" /> Gallery of Us {new Date().getFullYear()}</span>
        {error && memories.length > 0 && <strong role="alert">{error}</strong>}
        <button type="button" onClick={closeEnvelope}><Mail aria-hidden="true" /> Tutup amplop</button>
      </footer>
    </div>
  );
}
