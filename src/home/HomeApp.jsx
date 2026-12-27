import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Heart, Images, RefreshCw } from "lucide-react";
import { Logo } from "../components/Logo";
import { createSyncChannel, request } from "../lib/api";
import { flattenMemories } from "../lib/media";
import { gsap, useMotion } from "../lib/motion";
import { sortByMemoryDay } from "../lib/timeline";
import { MemoryTimeline } from "./MemoryTimeline";
import { MemoryViewer } from "./MemoryViewer";
import { MusicPlayer } from "./MusicPlayer";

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

export function HomeApp() {
  const mainRef = useRef(null);
  const openedFrom = useRef("");
  const [memories, setMemories] = useState([]);
  const [config, setConfig] = useState({});
  const [viewerIndex, setViewerIndex] = useState(-1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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
      setMemories(sortByMemoryDay(gallery));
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
  }, { scope: mainRef, dependencies: [loading] });

  return (
    <div className="home-app cute-home">
      <header className="home-header">
        <Logo />
        <p className="header-love-note"><Heart fill="currentColor" /> for us, always</p>
      </header>

      <main className="scrapbook-main" ref={mainRef}>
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
        <span><Heart fill="currentColor" /> Gallery of Us</span>
        <span>{new Date().getFullYear()}</span>
      </footer>
    </div>
  );
}
