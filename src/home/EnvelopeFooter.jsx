import { Heart } from "lucide-react";
import { CordButton } from "./SewingKit";

const LOOSE_CORD = "M60 20C80 14 90 32 108 28S130 6 119 5 112 30 150 22";

// The page ends where it began: like a letter slid back into its envelope.
export function EnvelopeFooter({ error, onClose }) {
  return (
    <footer className="envelope-footer">
      <svg className="envelope-mouth" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 50 100 100 0" /></svg>
      <svg className="envelope-folds" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100 50 0 100 100" /></svg>
      <div className="envelope-label">
        <h2>Simpan lagi ceritanya</h2>
        <button type="button" onClick={onClose}>Tutup amplop</button>
        {error && <p className="is-wrong" role="alert">{error}</p>}
      </div>
      <svg className="loose-cord" viewBox="0 0 160 40" aria-hidden="true">
        <path className="cord-outline" d={LOOSE_CORD} />
        <path className="cord-thread" d={LOOSE_CORD} />
        <CordButton y={20} />
      </svg>
      <p className="envelope-sender"><Heart fill="currentColor" aria-hidden="true" /> Gallery of Us {new Date().getFullYear()}</p>
    </footer>
  );
}
