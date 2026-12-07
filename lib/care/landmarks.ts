/**
 * Suggests a landmark for a Care centre that has none. Two sources, in order of reliability:
 *   1. the centre's own address, which often already says "Opposite HDFC Bank";
 *   2. a Retail store at practically the same spot (or in the same mall) that has a landmark.
 * Anything else gets no suggestion: a landmark from an unrelated place is worse than none.
 * Suggestions are only ever applied by an admin, and only the landmark field is written.
 */

export interface Place {
  posCode: string;
  storeName: string;
  address: string;
  pincode: string;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface Suggestion {
  landmark: string;
  source: 'address' | 'retail';
  /** Shown to the admin so they can judge it. */
  note: string;
}

const CUE = /\b(near\s*by|near|opposite(?:\s+to)?|opp\s+to|opp\.(?:\s*to\b)?|opp|beside|besides|behind|below|above|next\s+to|adjacent\s+to|adjacent|adj\.)(?=[\s.]|$|(?<=\.))\s*/i;

function cueWord(raw: string): string {
  const w = raw.toLowerCase().replace(/\s+/g, ' ');
  if (w.startsWith('opp')) return 'Opposite';
  if (w.startsWith('adj')) return 'Adjacent to';
  if (w === 'near by' || w === 'nearby') return 'Near';
  if (w === 'besides') return 'Beside';
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** The "near / opposite / beside …" phrase written inside an address, tidied; null if there is none. */
export function landmarkFromAddress(address: string): string | null {
  for (const part of address.split(',')) {
    const m = CUE.exec(part);
    if (!m) continue;
    const rest = part.slice(m.index + m[0].length).replace(/[\s.;–-]+$/, '').replace(/\s+/g, ' ').trim();
    if (rest.length < 3) continue;
    return `${cueWord(m[1])} ${rest}`.slice(0, 150);
  }
  return null;
}

export function metresBetween(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** Building names such as "orion mall" or "runwal galleria complex" found in an address. */
function buildings(address: string): string[] {
  return address
    .toLowerCase()
    .split(',')
    .flatMap((part) => part.match(/[a-z][a-z&']*(?: [a-z&']+){0,3}? (?:mall|complex|arcade|plaza)\b/g) ?? [])
    .map((b) => b.replace(/^(?:ground floor|first floor|floor|the) /, ''));
}

const SAME_SPOT_M = 100;
const SAME_BUILDING_M = 600;

export function suggestLandmark(centre: Place, retail: Place[]): Suggestion | null {
  const own = landmarkFromAddress(centre.address);
  if (own) return { landmark: own, source: 'address', note: 'Taken from the centre’s own address' };

  if (centre.latitude === null || centre.longitude === null) return null;
  const here = { latitude: centre.latitude, longitude: centre.longitude };
  const names = buildings(centre.address);
  const close = retail
    .filter((r) => r.landmark?.trim() && r.latitude !== null && r.longitude !== null)
    .map((r) => ({ r, m: metresBetween(here, { latitude: r.latitude as number, longitude: r.longitude as number }) }))
    .filter(({ r, m }) => m <= SAME_SPOT_M || (m <= SAME_BUILDING_M && r.pincode === centre.pincode && names.some((n) => r.address.toLowerCase().includes(n))))
    .sort((a, b) => a.m - b.m)[0];
  if (!close) return null;
  return {
    landmark: close.r.landmark!.trim().replace(/\.+$/, '').slice(0, 150),
    source: 'retail',
    note: `From Retail store ${close.r.posCode} (${close.r.storeName}), about ${Math.round(close.m)} m away`,
  };
}
