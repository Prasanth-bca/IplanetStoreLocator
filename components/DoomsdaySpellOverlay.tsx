'use client';

import React, { useEffect, useRef, useState } from 'react';

type SpellTrigger = 'intro' | 'night' | 'day';

const SPELL_DURATION_MS = 1200;

/**
 * Non-blocking black-and-emerald arcane spell overlay rendered at initial load
 * (when Doomsday theme is active) and whenever Day/Night mode is toggled under Doomsday.
 */
export function DoomsdaySpellOverlay() {
  const [burst, setBurst] = useState<{ key: number; trigger: SpellTrigger } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const fire = (trigger: SpellTrigger) => {
      if (document.documentElement.getAttribute('data-palette') !== 'doomsday') return;
      if (timerRef.current) clearTimeout(timerRef.current);
      setBurst({ key: Date.now() + Math.random(), trigger });
      timerRef.current = setTimeout(() => setBurst(null), SPELL_DURATION_MS);
    };

    // Trigger initial spell graphic on mount if Doomsday is already active.
    fire('intro');

    const onSpell = (e: Event) => {
      const mode = (e as CustomEvent<{ mode?: 'light' | 'dark' }>).detail?.mode;
      fire(mode === 'dark' ? 'night' : mode === 'light' ? 'day' : 'intro');
    };

    const onPalette = (e: Event) => {
      if ((e as CustomEvent<string>).detail === 'doomsday') fire('intro');
      else setBurst(null);
    };

    window.addEventListener('iplanet-doomsday-spell', onSpell);
    window.addEventListener('iplanet-palette-changed', onPalette);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener('iplanet-doomsday-spell', onSpell);
      window.removeEventListener('iplanet-palette-changed', onPalette);
    };
  }, []);

  if (!burst) return null;

  return (
    <div
      key={burst.key}
      aria-hidden="true"
      className="doomsday-spell-overlay pointer-events-none fixed inset-0 z-[120] overflow-hidden"
    >
      {/* Dominant pitch-black base veil */}
      <div className="doomsday-veil absolute inset-0" />

      {/* Darkest pitch-black & deep green billowing smoke behind & around the strike */}
      <div className="doomsday-smoke-plume doomsday-smoke-a z-10 -left-24 -top-24 h-[68vh] w-[68vw]" />
      <div className="doomsday-smoke-plume doomsday-smoke-b z-10 -right-24 -top-20 h-[68vh] w-[68vw]" />
      <div className="doomsday-smoke-plume doomsday-smoke-c z-10 -bottom-28 -left-20 h-[72vh] w-[72vw]" />
      <div className="doomsday-smoke-plume doomsday-smoke-d z-10 -bottom-24 -right-24 h-[72vh] w-[72vw]" />
      <div className="doomsday-smoke-plume doomsday-smoke-center z-10 left-1/2 top-1/2 h-[85vh] w-[85vw] -translate-x-1/2 -translate-y-1/2" />

      {/* Doctor Doom image on the left side: held still, faded, crisp flicker only */}
      <div className="absolute inset-0 z-20 flex items-center justify-start pl-2 sm:pl-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/doomsday-strike.webp"
          alt=""
          draggable={false}
          className="doomsday-strike-img h-[82vh] w-auto max-w-[78vw] object-contain opacity-0"
        />
      </div>
    </div>
  );
}
