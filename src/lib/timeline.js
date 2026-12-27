const DAY_IN_MS = 86400000;
const MAX_SLACK = 24;

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// "2026-06-19" is a calendar day, not a UTC instant: new Date("2026-06-19")
// would show the previous day for anyone west of Greenwich.
export function getMemoryDay(entry) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(entry?.memoryDate || "");
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const uploaded = new Date(entry?.createdAt);
  return Number.isNaN(uploaded.getTime()) ? null : startOfDay(uploaded);
}

export function toDateInputValue(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Oldest first. Memories on the same day keep the order they were uploaded in.
export function sortByMemoryDay(entries) {
  return [...entries].sort((a, b) => {
    const dayDifference = (getMemoryDay(a)?.getTime() ?? 0) - (getMemoryDay(b)?.getTime() ?? 0);
    if (dayDifference) return dayDifference;
    return (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0);
  });
}

export function daysBetween(from, to) {
  if (!from || !to) return 0;
  return Math.max(0, Math.round((startOfDay(to) - startOfDay(from)) / DAY_IN_MS));
}

function monthsBetween(from, to) {
  const months = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();
  return to.getDate() < from.getDate() ? months - 1 : months;
}

export function describeElapsed(from, to) {
  const days = daysBetween(from, to);
  if (!days) return "";
  if (days === 1) return "besoknya";
  if (days < 7) return `${days} hari kemudian`;

  const months = monthsBetween(from, to);
  if (months < 1) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? "seminggu kemudian" : `${weeks} minggu kemudian`;
  }
  if (months < 12) return months === 1 ? "sebulan kemudian" : `${months} bulan kemudian`;

  const years = Math.floor(months / 12);
  const remainder = months % 12;
  const yearLabel = years === 1 && !remainder ? "setahun" : `${years} tahun`;
  return `${yearLabel}${remainder ? ` ${remainder} bulan` : ""} kemudian`;
}

// Extra thread between two memories. The square root keeps a week and a month
// apart to the eye without turning a two year gap into endless scrolling.
export function threadSlack(days) {
  return Math.min(Math.sqrt(Math.max(0, days)), MAX_SLACK);
}
