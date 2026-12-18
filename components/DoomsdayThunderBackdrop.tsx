'use client';

import React, { useEffect, useState } from 'react';

/**
 * Ambient pitch-black & thick Doom-green backdrop with enhanced Doctor Doom storm artwork
 * and forked green thunderbolts. Shown only when :root[data-palette="doomsday"] is active.
 *
 * The artwork is a 430 KB photo, so it is only fetched once that palette is chosen (a hidden <img> is still downloaded
 * by the browser). The palette is read from the page itself and followed when it changes, whether from the palette menu or
 * the saved choice at start-up.
 */
export function DoomsdayThunderBackdrop() {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      if (root.getAttribute('data-palette') === 'doomsday') setActive(true);
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ['data-palette'] });
    return () => obs.disconnect();
  }, []);

  return (
    <div aria-hidden="true" className="doomsday-thunder-bg pointer-events-none fixed inset-0 z-0 hidden overflow-hidden">
      {/* Pitch-black & darkest thick green enhanced artwork */}
      <div className="absolute inset-0 bg-black">
        {active && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/images/doomsday-backdrop.jpg"
            alt=""
            draggable={false}
            className="doomsday-bg-photo h-full w-full object-cover object-center"
          />
        )}
        {/* Pitch-black edge vignette so cards stay legible */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/20 to-black/75" />
      </div>

      {/* Deepest thick green horizon mist */}
      <div className="doomsday-mist absolute -bottom-24 left-1/4 h-72 w-[55vw] rounded-full bg-green-950/60 blur-3xl" />
    </div>
  );
}
