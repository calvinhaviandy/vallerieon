// Fabric and notions around the thread. Purely decorative, so all of it is
// hidden from assistive technology.

function pinkedEdge(columns, rows, depthX, depthY) {
  const points = [];
  for (let i = 0; i <= columns; i += 1) points.push([(i / columns) * 100, i % 2 ? depthY : 0]);
  for (let i = 1; i <= rows; i += 1) points.push([i % 2 ? 100 - depthX : 100, (i / rows) * 100]);
  for (let i = columns - 1; i >= 0; i -= 1) points.push([(i / columns) * 100, i % 2 ? 100 - depthY : 100]);
  for (let i = rows - 1; i > 0; i -= 1) points.push([i % 2 ? depthX : 0, (i / rows) * 100]);
  return `polygon(${points.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})`;
}

const PINKED_EDGE = pinkedEdge(44, 56, 1.5, 1.15);
const FABRICS = ["gingham", "polka", "stripe", "plaid"];

export function FabricSwatch({ index }) {
  return (
    <span className="swatch" aria-hidden="true">
      <span className={`swatch-fabric is-${FABRICS[index % FABRICS.length]}`} style={{ clipPath: PINKED_EDGE }} />
    </span>
  );
}

function SewnButton() {
  return (
    <svg viewBox="0 0 80 80">
      <circle className="kit-ink" cx="43" cy="44" r="32" />
      <circle className="kit-butter kit-line" cx="38" cy="38" r="32" />
      <circle className="kit-line kit-hollow" cx="38" cy="38" r="22" />
      <path className="kit-thread" d="M30 30 46 46M46 30 30 46" />
      <g className="kit-ink"><circle cx="30" cy="30" r="3.6" /><circle cx="46" cy="30" r="3.6" /><circle cx="30" cy="46" r="3.6" /><circle cx="46" cy="46" r="3.6" /></g>
    </svg>
  );
}

function Scissors() {
  return (
    <svg viewBox="0 0 120 124">
      <g className="kit-handles">
        <ellipse cx="35" cy="96" rx="15" ry="19" transform="rotate(28 35 96)" />
        <ellipse cx="85" cy="96" rx="15" ry="19" transform="rotate(-28 85 96)" />
      </g>
      <g className="kit-handles is-inner">
        <ellipse cx="35" cy="96" rx="15" ry="19" transform="rotate(28 35 96)" />
        <ellipse cx="85" cy="96" rx="15" ry="19" transform="rotate(-28 85 96)" />
      </g>
      <path className="kit-steel kit-line" d="M76 84 22 8C13 17 15 31 22 40L64 84Z" />
      <path className="kit-steel kit-line" d="M44 84 98 8C107 17 105 31 98 40L56 84Z" />
      <circle className="kit-butter kit-line" cx="60" cy="67" r="5" />
    </svg>
  );
}

function SafetyPin() {
  return (
    <svg viewBox="0 0 140 64">
      <path className="kit-wire" d="M30 16H108A15 15 0 1 1 100 44L30 46" />
      <path className="kit-wire is-inner" d="M30 16H108A15 15 0 1 1 100 44L30 46" />
      <rect className="kit-sky kit-line" x="8" y="8" width="30" height="46" rx="10" />
    </svg>
  );
}

export function Needle() {
  return (
    <svg className="needle" viewBox="0 0 170 60" aria-hidden="true">
      <path className="kit-thread-outline" d="M4 44C26 60 38 20 62 30S92 34 108 24" />
      <path className="kit-thread" d="M4 44C26 60 38 20 62 30S92 34 108 24" />
      <path className="kit-steel kit-line" d="M96 34C94 28 98 22 106 20L166 6 110 32C104 36 98 38 96 34Z" />
      <path className="kit-line" d="M102 29 111 25" />
    </svg>
  );
}

// One of the two buttons an envelope is tied shut with.
export function CordButton({ y }) {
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

const NOTIONS = [SewnButton, Scissors, SewnButton, SafetyPin];
const NOTION_NAMES = ["button", "scissors", "button", "pin"];

export function Notion({ index }) {
  const Shape = NOTIONS[index % NOTIONS.length];
  return <span className={`notion is-${NOTION_NAMES[index % NOTIONS.length]}`} aria-hidden="true"><Shape /></span>;
}

export function HeartPatch() {
  return (
    <svg className="heart-patch" viewBox="0 0 80 76" aria-hidden="true">
      <path className="kit-ink" d="M44 72C18 54 9 42 9 28 9 12 30 6 44 22 58 6 79 12 79 28 79 42 70 54 44 72Z" />
      <path className="kit-red kit-line" d="M40 68C14 50 5 38 5 24 5 8 26 2 40 18 54 2 75 8 75 24 75 38 66 50 40 68Z" />
      <path className="kit-stitch" d="M40 59C20 45 12 35 12 25 12 14 28 10 40 27 52 10 68 14 68 25 68 35 60 45 40 59Z" />
    </svg>
  );
}
