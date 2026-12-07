'use client';

import React from 'react';

/** Bulb colours, repeated along the string. */
const BULBS = ['#ffd36b', '#ff5a5f', '#8fdcff', '#7ee08a'];
/** Where the three bulbs hang on one swag of wire (x, y on the curve). */
const HOOKS = [
  [20, 8.75],
  [40, 11],
  [60, 8.75],
];

/** A string of lights: enough 80px swags to cross the widest panel, the overflow is simply cut off. */
function Lights() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex overflow-hidden">
      {Array.from({ length: 14 }, (_, s) => (
        <svg key={s} viewBox="0 0 80 24" className="h-6 w-20 shrink-0">
          <path d="M0 2Q40 20 80 2" fill="none" stroke="#06241b" strokeWidth="1.4" />
          {HOOKS.map(([x, y], i) => {
            const n = s * HOOKS.length + i;
            const colour = BULBS[n % BULBS.length];
            return (
              <g key={x} className={n % 2 ? 'xmas-bulb xmas-bulb-late' : 'xmas-bulb'}>
                <circle cx={x} cy={y + 6} r="6.5" fill={colour} opacity=".22" />
                <rect x={x - 1.6} y={y - 0.5} width="3.2" height="3" rx=".8" fill="#06241b" />
                <ellipse cx={x} cy={y + 5.8} rx="2.9" ry="3.9" fill={colour} />
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  );
}

/** Left position (%), size (px), duration (s) and head start (s) of each snowflake. */
const FLAKES = [
  [6, 4, 9, 1],
  [19, 3, 12, 7],
  [33, 5, 10, 4],
  [47, 3, 13, 11],
  [61, 4, 11, 2],
  [74, 3, 9, 6],
  [86, 5, 12, 9],
  [95, 3, 10, 3],
];

function Snowfall() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {FLAKES.map(([left, size, duration, delay]) => (
        <span key={left} className="xmas-flake" style={{ left: `${left}%`, width: size, height: size, animationDuration: `${duration}s`, animationDelay: `-${delay}s` }} />
      ))}
    </div>
  );
}

/**
 * The top of an offer panel during a Christmas campaign: pine green, lights, falling snow, and a drift of settled
 * snow that runs into the panel body. All decoration is hidden from screen readers and never covers offer text.
 */
export function ChristmasHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative -mx-5 -mt-5 mb-3 bg-gradient-to-br from-[#0b3b2d] to-[#16664c] px-5 pb-6 pt-9">
      <Snowfall />
      <Lights />
      <div className="relative">{children}</div>
      <svg aria-hidden viewBox="0 0 340 18" preserveAspectRatio="none" className="pointer-events-none absolute -bottom-px left-0 h-[18px] w-full fill-white dark:fill-pal-card-dark">
        <path d="M0 18V9c22-6 42-6 66-1 20 4 36 3 58-3 28-7 52-3 76 3 22 5 42 2 62-3 30-7 56-3 78 4v9Z" />
      </svg>
    </div>
  );
}
