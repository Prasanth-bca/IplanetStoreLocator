'use client';

import React from 'react';

/**
 * Ambient pitch-black & thick Doom-green backdrop with enhanced Doctor Doom storm artwork
 * and forked green thunderbolts. Shown only when :root[data-palette="doomsday"] is active.
 */
export function DoomsdayThunderBackdrop() {
  return (
    <div aria-hidden="true" className="doomsday-thunder-bg pointer-events-none fixed inset-0 z-0 hidden overflow-hidden">
      {/* Pitch-black & darkest thick green enhanced artwork */}
      <div className="absolute inset-0 bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/doomsday-backdrop.jpg"
          alt=""
          draggable={false}
          className="doomsday-bg-photo h-full w-full object-cover object-center"
        />
        {/* Pitch-black edge vignette so cards stay legible */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/20 to-black/75" />
      </div>

      {/* Deepest thick green horizon mist */}
      <div className="doomsday-mist absolute -bottom-24 left-1/4 h-72 w-[55vw] rounded-full bg-green-950/60 blur-3xl" />
    </div>
  );
}
