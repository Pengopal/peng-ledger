// The order of sections and items on Home. New ones go last.
export const arrange = (keys, order = []) =>
  keys
    .map((k, i) => [order.includes(k) ? order.indexOf(k) : order.length + i, k])
    .sort((a, b) => a[0] - b[0])
    .map(([, k]) => k);
export function move(keys, from, to) {
  const next = [...keys];
  next.splice(
    Math.max(0, Math.min(to, keys.length - 1)),
    0,
    next.splice(from, 1)[0],
  );
  return next;
}
/** Saves the order of one list without touching the others. */
export const reorder = (order = [], keys) => [
  ...order.filter((k) => !keys.includes(k)),
  ...keys,
];
