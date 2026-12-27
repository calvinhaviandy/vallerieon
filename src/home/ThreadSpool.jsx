// The spool every memory unwinds from. The thread canvas picks the line up at
// [data-thread-start], where the loose end leaves the drawing.
export function ThreadSpool() {
  return (
    <div className="thread-spool" aria-hidden="true">
      <svg viewBox="0 0 120 132">
        <rect className="spool-shadow" x="18" y="12" width="92" height="17" rx="5" />
        <rect className="spool-shadow" x="28" y="29" width="72" height="76" />
        <rect className="spool-shadow" x="18" y="105" width="92" height="17" rx="5" />
        <rect className="spool-yarn" x="24" y="24" width="72" height="78" />
        <path className="spool-winding" d="M24 34 96 30M24 44 96 40M24 54 96 50M24 64 96 60M24 74 96 70M24 84 96 80M24 94 96 90" />
        <rect className="spool-body" x="24" y="24" width="72" height="78" />
        <rect className="spool-flange" x="14" y="8" width="92" height="17" rx="5" />
        <rect className="spool-flange" x="14" y="101" width="92" height="17" rx="5" />
        <path className="spool-tail-outline" d="M94 50C110 50 114 60 114 78V132" />
        <path className="spool-tail" d="M94 50C110 50 114 60 114 78V132" />
      </svg>
      <span className="spool-label">you + me</span>
      <i data-thread-start />
    </div>
  );
}
