import { useRef, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Logo } from "../components/Logo";
import { MediaAsset } from "../components/MediaAsset";
import { getMemoryMedia } from "../lib/media";
import { gsap } from "../lib/motion";
import "./envelope.css";

const PHOTO_WAIT_MS = 1500;

// The cord loops around both buttons in a figure eight, the way a string-tie
// envelope closes, and leaves its loose end hanging.
const CORD = "M60 56C84 48 88 9 60 9 32 9 36 48 60 56 86 65 86 103 60 103 34 103 34 65 60 56 80 49 83 14 60 13 37 14 40 49 60 56 82 64 81 100 62 107 48 112 34 110 22 118";

function wait(milliseconds) {
  return new Promise((resolve) => { window.setTimeout(resolve, milliseconds); });
}

function CordButton({ y }) {
  return (
    <g transform={`translate(60 ${y})`}>
      <circle className="cord-button-shadow" cx="2.4" cy="2.8" r="15" />
      <circle className="cord-button" r="15" />
      <circle className="cord-button-ring" r="9.5" />
      <circle className="cord-button-hole" cx="-3.4" r="1.7" />
      <circle className="cord-button-hole" cx="3.4" r="1.7" />
    </g>
  );
}

function pickPhoto(memories) {
  const entry = memories.find((item) => item.featured) || memories[0];
  return entry && getMemoryMedia(entry).find((media) => media && media.type !== "video");
}

// `onUnlock(answer)` resolves with the memories, or throws a message to show.
export function Envelope({ question, onUnlock, onOpened, onAdmin }) {
  const screenRef = useRef(null);
  const inputRef = useRef(null);
  const [answer, setAnswer] = useState("");
  const [message, setMessage] = useState("");
  const [phase, setPhase] = useState("closed");
  const [photo, setPhoto] = useState(null);

  function refuse(text) {
    setMessage(text);
    setPhase("closed");
    inputRef.current?.select();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(screenRef.current.querySelector(".envelope"), { x: 0 }, {
      keyframes: { x: [0, -9, 8, -6, 4, 0] },
      duration: 0.42,
      ease: "power1.inOut",
      overwrite: true
    });
  }

  function playOpening() {
    const find = gsap.utils.selector(screenRef.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();

    const cords = find(".cord path");
    const cordLength = cords[0].getTotalLength();
    const letter = find(".envelope-letter")[0];
    return gsap.timeline()
      .to(find(".envelope-label"), { autoAlpha: 0, y: 14, duration: 0.25, ease: "power2.in" })
      .fromTo(cords, { strokeDasharray: cordLength, strokeDashoffset: 0 }, { strokeDashoffset: -cordLength, duration: 0.75, ease: "power1.inOut" }, "<0.1")
      // The round line ends would leave a dot behind.
      .set(cords, { autoAlpha: 0 })
      .to(find(".envelope-flap"), { rotationX: 180, duration: 0.6, ease: "power2.inOut" }, ">-0.1")
      // Halfway it stands upright: from here on we see the lining, behind the letter.
      .set(find(".envelope-flap"), { zIndex: 1 }, "<0.3")
      .set(find(".envelope-flap-outside, .flap-button"), { autoAlpha: 0 }, "<")
      .set(find(".envelope-flap-lining"), { autoAlpha: 1 }, "<")
      .to(letter, { y: () => -letter.offsetHeight * 0.66, rotation: -2, duration: 0.8, ease: "power3.out" }, ">0.2")
      .to(find(".envelope"), { y: () => letter.offsetHeight * 0.3, duration: 0.8, ease: "power3.out" }, "<")
      .to(find(".envelope, .brand-logo, .envelope-admin"), { autoAlpha: 0, duration: 0.35, ease: "power1.in" }, ">0.45")
      .then();
  }

  async function submit(event) {
    event.preventDefault();
    if (phase !== "closed") return;
    setPhase("checking");
    setMessage("");

    try {
      const memories = await onUnlock(answer);
      const media = pickPhoto(memories);
      setPhoto(media || null);
      if (media) {
        const image = new Image();
        image.src = media.url;
        await Promise.race([image.decode().catch(() => {}), wait(PHOTO_WAIT_MS)]);
      }
    } catch (error) {
      refuse(error.message);
      return;
    }

    setPhase("opening");
    await playOpening();
    onOpened();
  }

  return (
    <main className={`envelope-screen ${phase === "opening" ? "is-opening" : ""}`} ref={screenRef}>
      <Logo />
      <div className="envelope">
        <div className="envelope-inside" aria-hidden="true" />
        <div className="envelope-letter" aria-hidden="true">
          {photo ? <MediaAsset media={photo} title="" className="envelope-photo" eager /> : <span className="envelope-photo" />}
          <p>untuk kita</p>
        </div>

        <form className="envelope-front" onSubmit={submit}>
          <svg className="envelope-mouth" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 50 100 100 0" /></svg>
          <svg className="envelope-folds" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100 45 0M100 100 55 0" /></svg>
          <div className="envelope-label">
            {question ? (
              <>
                <h1><label htmlFor="envelope-answer">{question}</label></h1>
                <div className="envelope-answer">
                  <input
                    id="envelope-answer"
                    ref={inputRef}
                    type="text"
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    placeholder="Jawabanmu"
                    maxLength="200"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck="false"
                    enterKeyHint="go"
                    aria-describedby="envelope-message"
                    aria-invalid={message ? "true" : undefined}
                    required
                  />
                  <button type="submit" disabled={phase !== "closed"}>{phase === "closed" ? "Buka" : "Sebentar"}</button>
                </div>
              </>
            ) : (
              <>
                <h1>Cerita kita ada di dalam sini</h1>
                <button type="submit" disabled={phase !== "closed"}>{phase === "closed" ? "Buka amplopnya" : "Sebentar"}</button>
              </>
            )}
            <p className={message ? "is-wrong" : ""} id="envelope-message" role="status">
              {message || (question ? "Cuma kita yang tahu jawabannya." : "Tarik talinya, lalu ikuti benangnya.")}
            </p>
          </div>
        </form>

        <div className="envelope-flap" aria-hidden="true">
          <svg className="envelope-flap-outside" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0H100L53 95Q50 101 47 95Z" /></svg>
          <span className="envelope-flap-lining"><i /><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0H100L53 95Q50 101 47 95Z" /></svg></span>
          <svg className="flap-button" viewBox="40 10 40 40"><CordButton y={30} /></svg>
        </div>
        <svg className="cord" viewBox="0 0 120 120" aria-hidden="true">
          <path className="cord-outline" d={CORD} />
          <path className="cord-thread" d={CORD} />
          <CordButton y={82} />
        </svg>
      </div>
      <button className="envelope-admin" type="button" onClick={async () => { if (!(await onAdmin())) setMessage("Panel admin belum bisa dibuka."); }}><LockKeyhole aria-hidden="true" /> Masuk admin</button>
    </main>
  );
}
