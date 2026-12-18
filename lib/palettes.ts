/**
 * Colour palettes offered in Admin > Theme. The colour values live in app/globals.css as CSS variables
 * under :root[data-palette="<id>"]. To add a palette: add a block there with the same variables, then an entry here.
 */
export interface PaletteOption {
  id: string;
  name: string;
  note: string;
  /** Swatches shown in the menu, main colour first. */
  swatches: string[];
}

export const PALETTES: PaletteOption[] = [
  { id: 'purple', name: 'Indigo Purple', note: 'Current look, from the sign-in page', swatches: ['#4A3DC0', '#6C5FDC', '#C9C2F8', '#F3F1FD'] },
  { id: 'teal', name: 'Teal & Cream', note: 'Deep teal, cream and coral buttons', swatches: ['#1B7268', '#2A9D8F', '#D2593B', '#F4EDE4'] },
  { id: 'classic', name: 'Classic Blue', note: 'The original blue look', swatches: ['#0066CC', '#2997FF', '#BFDBFE', '#FBFBFD'] },
  { id: 'navy-crimson', name: 'Navy & Crimson', note: 'Midnight navy, slate and red buttons', swatches: ['#2B2D42', '#8D99AE', '#EDF2F4', '#EF233C', '#D90429'] },
  { id: 'december', name: 'December Festive', note: 'Pine emerald, winter frost and holiday crimson', swatches: ['#059669', '#10B981', '#D1FAE5', '#DC2626', '#F3F9F6'] },
  { id: 'apple', name: 'Apple Minimal', note: 'Apple.com #F5F5F7, #1D1D1F ink and Apple Blue', swatches: ['#0071E3', '#2997FF', '#1D1D1F', '#F5F5F7'] },
  { id: 'doomsday', name: 'Doomsday Arcane', note: 'Doom cloak forest green, obsidian black & thunder', swatches: ['#15803D', '#22C55E', '#050806', '#4ADE80', '#14532D'] },
];

export const DEFAULT_PALETTE = 'apple';
export const PALETTE_KEY = 'iplanet-palette';
export const USER_PALETTE_KEY = 'iplanet-palette-user';

/** Runs in <head> before the page paints, so the saved palette never flashes the default one. */
export const PALETTE_BOOT_SCRIPT = `try{var p=localStorage.getItem('${USER_PALETTE_KEY}')||localStorage.getItem('${PALETTE_KEY}');document.documentElement.setAttribute('data-palette',p&&/^[a-z0-9-]+$/.test(p)?p:'${DEFAULT_PALETTE}')}catch(e){}`;
