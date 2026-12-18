'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_PALETTE, PALETTE_KEY, PALETTES, USER_PALETTE_KEY } from '@/lib/palettes';
import { DoomsdaySpellOverlay } from '@/components/DoomsdaySpellOverlay';
import { DoomsdayThunderBackdrop } from '@/components/DoomsdayThunderBackdrop';

type Theme = 'light' | 'dark';
const VALID_PALETTES = new Set(PALETTES.map((p) => p.id));

function applyGlobalPalette(id: string) {
  if (!VALID_PALETTES.has(id)) return;
  const prev = document.documentElement.getAttribute('data-palette');
  document.documentElement.setAttribute('data-palette', id);
  try {
    localStorage.setItem(PALETTE_KEY, id);
  } catch {
    /* ignore storage failures */
  }
  if (id === 'doomsday' && prev !== 'doomsday') {
    window.dispatchEvent(new CustomEvent('iplanet-doomsday-spell', { detail: { mode: 'intro' } }));
  }
}

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Read from localStorage or system preference
    const saved = localStorage.getItem('iplanet-theme') as Theme | null;
    if (saved === 'dark' || saved === 'light') {
      setThemeState(saved);
      applyTheme(saved);
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initial = prefersDark ? 'dark' : 'light';
      setThemeState(initial);
      applyTheme(initial);
    }
    setMounted(true);
  }, []);

  // Apply each user's saved theme locally, or default to Apple Minimal for everyone.
  useEffect(() => {
    try {
      const localOverride = localStorage.getItem(USER_PALETTE_KEY);
      applyGlobalPalette(localOverride && VALID_PALETTES.has(localOverride) ? localOverride : DEFAULT_PALETTE);
    } catch {
      applyGlobalPalette(DEFAULT_PALETTE);
    }

    const onLocalPalette = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (typeof id === 'string') applyGlobalPalette(id);
    };

    window.addEventListener('iplanet-palette-changed', onLocalPalette);
    return () => {
      window.removeEventListener('iplanet-palette-changed', onLocalPalette);
    };
  }, []);

  const applyTheme = (t: Theme) => {
    const root = document.documentElement;
    if (t === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
  };

  const setTheme = (t: Theme) => {
    setThemeState(t);
    localStorage.setItem('iplanet-theme', t);
    applyTheme(t);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (document.documentElement.getAttribute('data-palette') === 'doomsday') {
      window.dispatchEvent(new CustomEvent('iplanet-doomsday-spell', { detail: { mode: next } }));
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      <DoomsdayThunderBackdrop />
      {children}
      <DoomsdaySpellOverlay />
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
