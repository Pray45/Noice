const COLOURS = ["#5B6B8C", "#7A5C8C", "#4F7A7A", "#8C6B5B", "#6B6F8C"] as const;

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function guestAvatarUrl(seed: string, patterned: boolean): string {
  const bits = hash(seed);
  const colour = COLOURS[bits % COLOURS.length] ?? COLOURS[0];
  const shapes = !patterned || ((bits >>> 4) % 2) === 0
    ? `<circle cx="20" cy="16" r="6" fill="#FFFFFF" fill-opacity="0.92"/><path d="M8.5 34c1.4-6.6 6-10 11.5-10s10.1 3.4 11.5 10z" fill="#FFFFFF" fill-opacity="0.92"/>`
    : `<circle cx="14" cy="20" r="7" fill="#FFFFFF" fill-opacity="0.92"/><circle cx="26" cy="20" r="7" fill="#FFFFFF" fill-opacity="0.5"/>`;
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40"><rect width="40" height="40" fill="${colour}"/>${shapes}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(markup)}`;
}
