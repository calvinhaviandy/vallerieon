// Geometry for the thread that strings the memories together. Every stop is
// { x, inY, outY, top, bottom } in container pixels: the thread enters at the
// clothespin (x, inY), runs behind the photo to outY, then keeps falling until
// it has cleared the row before it swings to the next stop.

const round = (value) => Math.round(value * 10) / 10;

export function buildThread(stops) {
  if (stops.length < 2) return { path: "", knots: [] };

  const [first] = stops;
  let path = `M${round(first.x)} ${round(first.outY)}`;
  const knots = [];

  stops.slice(1).forEach((to, index) => {
    const from = stops[index];
    const startY = Math.max(from.outY, from.bottom);
    const endY = Math.max(startY, Math.min(to.inY, to.top));
    const height = endY - startY;
    const middleX = (from.x + to.x) / 2;
    const middleY = (startY + endY) / 2;
    const side = Math.sign(to.x - from.x) || (index % 2 ? 1 : -1);
    // Slack: the thread swings wider the further it has to fall.
    const swing = Math.abs(to.x - from.x) * 0.3 + Math.min(height * 0.3, 52);

    // Control points only ever move down, so the thread never doubles back and
    // revealing it by height always uncovers it in reading order.
    path += `L${round(from.x)} ${round(startY)}`;
    path += `C${round(from.x)} ${round(startY + height * 0.3)} ${round(middleX - side * swing)} ${round(middleY - height * 0.06)} ${round(middleX)} ${round(middleY)}`;
    path += `C${round(middleX + side * swing)} ${round(middleY + height * 0.06)} ${round(to.x)} ${round(endY - height * 0.3)} ${round(to.x)} ${round(endY)}`;
    path += `L${round(to.x)} ${round(Math.max(endY, to.outY))}`;
    knots.push({ x: round(middleX), y: round(middleY) });
  });

  return { path, knots };
}
