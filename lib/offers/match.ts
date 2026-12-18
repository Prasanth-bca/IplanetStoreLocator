/**
 * Decides which offers apply to a catalogue product. Matching ignores capitals, spaces and symbols,
 * so "AirPods5", "Airpods 5" and "airpods-5" are the same product family.
 */

import type { BankOfferData, CatalogueProduct, StoreOfferData } from './types';

export const norm = (s: string | null | undefined): string => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Strip memory/storage specs, watch case sizes, and marketing tags so all variants share one model family key. */
function cleanFamily(s: string): string {
  return s
    .replace(/\(\s*new\s+mrp\s*\)/gi, ' ')
    .replace(/\bcellular\b/gi, 'cell')
    .replace(/\bwi[-\s]?fi\b/gi, 'wifi')
    .replace(/\b\d+\s*(?:GB|TB)?\s*[/\-]\s*\d+\s*(?:GB|TB)?\b/gi, ' ')
    .replace(/\b\d+\s*(?:GB|TB)\b/gi, ' ')
    .replace(/(?:^|\b)(watch[^0-9]*.*?(?:gps|cell))\s*(?:38|40|41|42|44|45|46|49)(?:mm)?\b/gi, '$1')
    .replace(/(watch(?:ultra\d*|s\d+|se\d*)(?:gps|cell))(?:38|40|41|42|44|45|46|49)(?:mm)?\b/gi, '$1');
}

/** The catalogue Class names a model family; strip storage/case-size suffixes and fall back to name if Class is null. */
function familyKey(p: CatalogueProduct): string {
  return norm(cleanFamily(p.class || '')) || norm(cleanFamily(p.name));
}

/** Store offers name the family (e.g. "iPhone 17 Pro", or "MacBook Air 13" + variant "M5"); variant and storage narrow it if given. */
export function storeOfferMatches(o: Pick<StoreOfferData, 'productName' | 'variant' | 'storage'>, p: CatalogueProduct): boolean {
  const fk = familyKey(p);
  const base = norm(cleanFamily(o.productName));
  const withVar = o.variant ? norm(cleanFamily(`${o.productName} ${o.variant}`)) : '';
  if (fk !== base && (!withVar || fk !== withVar)) return false;
  const text = norm(`${p.name} ${p.variant ?? ''} ${p.class ?? ''}`.replace(/\bcellular\b/gi, 'cell').replace(/\bwi[-\s]?fi\b/gi, 'wifi'));
  const variant = o.variant ? norm(cleanFamily(o.variant)) : '';
  if (variant && variant !== 'newmrp' && variant !== 'onmrp' && !text.includes(variant)) return false;
  if (o.storage && !text.includes(norm(o.storage))) return false;
  return true;
}

/**
 * Bank offers name a family that may be broader than the catalogue (the deck says "MacBook Pro").
 * "Exact": the family key must equal the text. "Contains all": every word must appear in the Class or the Name.
 */
export function bankOfferMatches(o: Pick<BankOfferData, 'matchType' | 'matchText'>, p: CatalogueProduct): boolean {
  const tokens = o.matchText.split(';').map(norm).filter(Boolean);
  if (tokens.length === 0) return false;
  if (o.matchType === 'Exact') return familyKey(p) === tokens[0];
  const cls = norm(p.class);
  const nm = norm(p.name);
  return tokens.every((t) => cls.includes(t) || nm.includes(t));
}
