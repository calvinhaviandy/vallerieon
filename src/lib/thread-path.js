// Geometry for the thread that strings the memories together. Every stop is
// { x, y, bottom, reach } in container pixels: the thread is clipped at (x, y),
// and the thing hanging there ends at `bottom` and is `reach` wide to each side.

const round = (value) => Math.round(value * 10) / 10;

function pointOnCurve([a, b, c, d], t) {
  const s = 1 - t;
  return a * s ** 3 + 3 * b * s ** 2 * t + 3 * c * s * t ** 2 + d * t ** 3;
}

export function buildThread(stops) {
  if (stops.length < 2) return { path: "", knots: [] };

  let path = `M${round(stops[0].x)} ${round(stops[0].y)}`;
  const knots = [];

  stops.slice(1).forEach((to, index) => {
    const from = stops[index];
    // Next clip in another column: the thread swings straight to it, leaving
    // from the side of the photo. Next clip underneath: it first drops behind
    // the whole photo and leaves below.
    const stacked = Math.abs(to.x - from.x) <= from.reach;
    const startY = stacked ? Math.min(from.bottom, to.y) : from.y;
    const height = to.y - startY;
    const middleX = (from.x + to.x) / 2;
    const middleY = startY + height / 2;
    const side = Math.sign(to.x - from.x) || (index % 2 ? 1 : -1);
    // Slack: the thread swings wider the further it has to fall.
    const swing = Math.abs(to.x - from.x) * 0.3 + Math.min(height * 0.3, 52);
    const arrivalX = [middleX, middleX + side * swing, to.x, to.x];
    const arrivalY = [middleY, middleY + height * 0.06, to.y - height * 0.3, to.y];

    // Control points only ever move down, so the thread never doubles back and
    // revealing it by height always uncovers it in reading order.
    if (stacked) path += `L${round(from.x)} ${round(startY)}`;
    path += `C${round(from.x)} ${round(startY + height * 0.3)} ${round(middleX - side * swing)} ${round(middleY - height * 0.06)} ${round(middleX)} ${round(middleY)}`;
    path += `C${arrivalX.slice(1).map((x, point) => `${round(x)} ${round(arrivalY[point + 1])}`).join(" ")}`;

    // The label sits where the thread is in the open: halfway down a stacked
    // gap, or past the edge of the photo when it swings to the other column.
    const along = stacked ? 0 : 0.38;
    knots.push({ x: round(pointOnCurve(arrivalX, along)), y: round(pointOnCurve(arrivalY, along)) });
  });

  return { path, knots };
}
