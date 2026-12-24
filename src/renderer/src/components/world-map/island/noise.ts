/** 0-1, always the same for the same whole numbers. */
export function hash(x: number, y: number, salt = 0): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** 0-1, changing smoothly between whole coordinates. */
export function smoothNoise(x: number, y: number, salt = 0): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const u = smoothstep(x - left);
  const v = smoothstep(y - top);
  const a = hash(left, top, salt);
  const b = hash(left + 1, top, salt);
  const c = hash(left, top + 1, salt);
  const d = hash(left + 1, top + 1, salt);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** A whole number from 0 up to 2^32, always the same for the same text. */
export function seedFrom(text: string): number {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i++) {
    seed = Math.imul(seed ^ text.charCodeAt(i), 16777619);
  }
  return seed >>> 0;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}
