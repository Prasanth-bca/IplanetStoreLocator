'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useOffers } from '@/components/offers/OffersContext';
import { ChristmasHeader } from '@/components/offers/Christmas';

/** The theme of the campaign running today ("Diwali", "December", "Christmas", "None"), or null when none is running. */
export function useOfferTheme(): string | null {
  const { load } = useOffers();
  return load.status === 'ready' ? load.data.campaign?.theme ?? null : null;
}

/** A small oil lamp. Decoration only, hidden from screen readers. */
export function DiyaIcon({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 64 48" className={className} fill="none">
      <path d="M32 4c4 5 6 8 6 12a6 6 0 0 1-12 0c0-4 2-7 6-12Z" fill="#F59E0B" />
      <path d="M32 11c2 2.6 3 4.4 3 6.3a3 3 0 0 1-6 0c0-1.9 1-3.7 3-6.3Z" fill="#FDE68A" />
      <path d="M6 26h52c0 10-9 18-26 18S6 36 6 26Z" fill="#B45309" />
      <path d="M6 26h52" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
      <path d="M14 33c6 5 30 5 36 0" stroke="#FCD34D" strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

function Sparkle({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z" />
    </svg>
  );
}

/** A crisp winter snowflake for the December month campaign theme. Decoration only. */
export function SnowflakeIcon({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 4v40M6.7 14l34.6 20M41.3 14L6.7 34" />
      <path d="M19 9l5 5 5-5M19 39l5-5 5 5M9 19l6-1-2-6M39 29l-6 1 2 6M39 19l-6-1 2-6M9 29l6 1-2 6" />
    </svg>
  );
}

/** Pine sprig with winter berries and a hanging star ornament for the top-right corner. Decoration only. */
function WinterGarland({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 110 72" className={className} fill="none">
      {/* Pine sprig */}
      <path d="M16 8c24 8 52 10 86 4" className="stroke-emerald-700/60" strokeWidth="2" strokeLinecap="round" />
      <path d="M36 12c-4 6-8 10-12 12M48 14c-2 7-5 12-9 15M62 15c0 8-2 13-6 17M76 14c2 7 1 13-2 17M90 12c4 6 4 11 2 15" className="stroke-emerald-600/55" strokeWidth="1.8" strokeLinecap="round" />
      {/* Holly berries */}
      <circle cx="52" cy="14" r="2.6" className="fill-rose-500/85" />
      <circle cx="57" cy="17" r="2.2" className="fill-rose-600/80" />
      <circle cx="48" cy="18" r="2" className="fill-rose-500/75" />
      {/* Hanging winter star ornament */}
      <path d="M84 14v15" className="stroke-amber-500/70" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="84" cy="30" r="2" className="fill-amber-400" />
      <path d="M84 32l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6-4.5-4.1 6-.7L84 32Z" className="fill-amber-400/90 stroke-amber-500/60" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** Subtle market-comparison bars and trend line for the Market Price box. Decoration only. */
function MarketTrendDeco({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 110 64" className={className} fill="none">
      <rect x="26" y="34" width="10" height="22" rx="3" fill="rgba(255,255,255,0.16)" />
      <rect x="44" y="24" width="10" height="32" rx="3" fill="rgba(255,255,255,0.22)" />
      <rect x="62" y="29" width="10" height="27" rx="3" fill="rgba(255,255,255,0.16)" />
      <rect x="80" y="14" width="10" height="42" rx="3" fill="rgba(255,255,255,0.26)" />
      <path d="M22 30l24-12 18 7 24-15" stroke="rgba(251,191,36,0.75)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="88" cy="10" r="3" fill="#FBBF24" />
    </svg>
  );
}

/** Realistic 3D metallic silver-and-emerald Avengers-style emblem blended cleanly onto dark shells. */
function DoomsdayPosterLogo({ className = '' }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/images/doomsday-emblem.jpg"
      alt=""
      draggable={false}
      className={`mix-blend-screen select-none object-contain ${className}`}
    />
  );
}

/** Watches `<html data-palette="...">` so OfferShell switches to the dedicated Doomsday redesign live. */
function useIsDoomsday(): boolean {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const check = () => setActive(document.documentElement.getAttribute('data-palette') === 'doomsday');
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette'] });
    window.addEventListener('iplanet-palette-changed', check);
    return () => {
      observer.disconnect();
      window.removeEventListener('iplanet-palette-changed', check);
    };
  }, []);
  return active;
}

/**
 * Frame shared by the Store Offers, Bank Offers, and Market Price panels. Festive looks ("Diwali" warm gold,
 * "December" frosted winter evergreen) appear when a campaign is running, `variant="market"` uses the
 * competitor slate look, and `Doomsday Arcane` completely switches all three shells to its own dark armor design.
 */
export function OfferShell({
  title,
  icon,
  variant = 'campaign',
  badgeLabel,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  variant?: 'campaign' | 'market';
  badgeLabel?: string;
  children: React.ReactNode;
}) {
  const { load } = useOffers();
  const isDoomsday = useIsDoomsday();
  const campaign = load.status === 'ready' ? load.data.campaign : null;
  const theme = campaign?.theme;
  const isMarket = variant === 'market';
  const label = isMarket ? (badgeLabel ?? 'Competitive Prices') : (campaign?.label || null);

  if (isDoomsday) {
    const isBank = title.toLowerCase().includes('bank');
    const shellImage = isMarket
      ? '/images/doomsday-market-bg.jpg'
      : isBank
      ? '/images/doomsday-bank-bg.jpg'
      : '/images/doomsday-strike.webp';

    return (
      <section
        aria-label={title}
        className="doomsday-shell relative overflow-hidden rounded-3xl border border-green-500/45 bg-[#010302] p-5 text-green-50 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.9),0_0_24px_-10px_rgba(22,163,74,0.45),inset_0_1px_0_rgba(209,213,219,0.18)] [color-scheme:dark]"
      >
        {/* Dedicated Doomsday poster artwork per shell */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={shellImage}
          alt=""
          draggable={false}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 ${
            !isMarket && !isBank ? 'object-[center_20%]' : 'object-center'
          }`}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.72)_0%,rgba(2,12,6,0.48)_48%,rgba(0,0,0,0.88)_100%)]"
        />
        {/* Static Avengers: Doomsday poster framing & 3D metallic emblem */}
        <span aria-hidden className="pointer-events-none absolute left-2.5 top-2.5 h-3 w-3 border-l-2 border-t-2 border-zinc-300/60 rounded-tl-sm" />
        <span aria-hidden className="pointer-events-none absolute right-2.5 top-2.5 h-3 w-3 border-r-2 border-t-2 border-zinc-300/60 rounded-tr-sm" />
        <span aria-hidden className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b-2 border-l-2 border-green-500/60 rounded-bl-sm" />
        <span aria-hidden className="pointer-events-none absolute bottom-2.5 right-2.5 h-3 w-3 border-b-2 border-r-2 border-green-500/60 rounded-br-sm" />
        <DoomsdayPosterLogo className="pointer-events-none absolute right-2.5 top-2 h-16 w-16 opacity-95" />

        <div className="relative">
          <p className="doomsday-poster-kicker mb-0.5 pr-16 text-[11px] font-bold uppercase tracking-[0.28em] text-green-400/90">
            AVENGERS · DOOMSDAY
          </p>
          <div className="mb-3 flex flex-wrap items-center gap-2.5 pr-16">
            <h2 className="doomsday-poster-title flex items-center gap-2.5 text-lg font-extrabold uppercase tracking-[0.12em]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-green-500/45 bg-green-950/90 text-green-300">
                {icon}
              </span>
              <span className="bg-gradient-to-b from-white via-zinc-200 to-green-300 bg-clip-text text-transparent">
                {title}
              </span>
            </h2>
            {label && (
              <span className="doomsday-poster-badge rounded border border-green-400/45 bg-green-950/95 px-2.5 py-0.5 text-xs font-bold uppercase tracking-[0.14em] text-green-300">
                {label}
              </span>
            )}
          </div>
          <div aria-hidden className="mb-3.5 h-px w-full bg-gradient-to-r from-green-500/60 via-zinc-300/45 to-transparent" />
          <div className="doomsday-shell-body">{children}</div>
        </div>
      </section>
    );
  }

  const isDiwali = !isMarket && theme === 'Diwali';
  const isDecember = !isMarket && theme === 'December';
  const isChristmas = !isMarket && theme === 'Christmas';

  const frameClass = isMarket
    ? 'offer-theme-locked border-slate-400/60 ring-1 ring-slate-300/60 bg-[linear-gradient(180deg,#1e293b_0%,#64748b_24%,#cbd5e1_58%,#e2e8f0_82%,#f1f5f9_100%)] shadow-[0_12px_36px_-12px_rgba(15,23,42,0.28)] [color-scheme:light]'
    : isDiwali
    ? 'border-amber-300/80 dark:border-amber-600/50 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-amber-950/40 dark:via-pal-card-dark dark:to-orange-950/30 shadow-[0_8px_30px_-12px_rgba(217,119,6,0.45)]'
    : isChristmas
    ? 'border-[#16664c]/40 dark:border-[#3f9c7c]/40 bg-white dark:bg-pal-card-dark shadow-[0_10px_30px_-14px_rgba(11,59,45,0.55)]'
    : isDecember
    ? 'offer-theme-locked border-emerald-300/80 bg-gradient-to-br from-emerald-50/95 via-white to-sky-50/95 shadow-[0_10px_34px_-12px_rgba(16,185,129,0.32)] [color-scheme:light]'
    : 'border-gray-200/80 dark:border-white/10 bg-white dark:bg-pal-card-dark shadow-sm';

  const iconClass = isMarket
    ? 'text-amber-300'
    : isDiwali
    ? 'text-amber-600 dark:text-amber-400'
    : isChristmas
    ? 'text-[#ffd36b]'
    : isDecember
    ? 'text-emerald-600'
    : 'text-blue-600 dark:text-blue-400';

  const pillClass = isMarket
    ? 'bg-amber-400 text-slate-950 shadow-sm'
    : isDiwali
    ? 'bg-amber-500 text-white shadow-sm'
    : isChristmas
    ? 'bg-[#ffd36b] text-[#0b3b2d] shadow-sm'
    : isDecember
    ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 text-white shadow-sm ring-1 ring-white/25'
    : 'bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-gray-300';

  const hasDarkHeader = isMarket;

  const headingRow = (
    <div className={`flex flex-wrap items-center gap-2 ${isChristmas ? '' : 'mb-3 pr-20'}`}>
      <h2 className={`flex items-center gap-2 text-base font-extrabold tracking-tight ${hasDarkHeader ? 'text-white drop-shadow-sm' : isChristmas ? 'text-white' : isDecember ? 'text-gray-950' : 'text-gray-950 dark:text-white'}`}>
        <span className={iconClass}>{icon}</span>
        {title}
      </h2>
      {label && <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${pillClass}`}>{label}</span>}
    </div>
  );

  return (
    <section aria-label={title} className={`relative overflow-hidden rounded-3xl border p-5 transition-colors ${frameClass}`}>
      {isDiwali && (
        <>
          <DiyaIcon className="pointer-events-none absolute -right-1 -top-1 h-12 w-16 opacity-90" />
          <Sparkle className="pointer-events-none absolute right-16 top-3 h-3 w-3 text-amber-400/80" />
          <Sparkle className="pointer-events-none absolute right-5 top-14 h-2.5 w-2.5 text-amber-300/70" />
          <div className="pointer-events-none absolute -left-10 -bottom-10 h-32 w-32 rounded-full bg-amber-300/20 blur-2xl" />
        </>
      )}

      {isMarket && (
        <>
          <div className="pointer-events-none absolute -left-10 -top-10 h-28 w-28 rounded-full bg-indigo-400/20 blur-2xl" />
          <MarketTrendDeco className="pointer-events-none absolute right-2 top-1 h-16 w-28 opacity-95" />
        </>
      )}

      {isDecember && (
        <>
          <div className="pointer-events-none absolute -left-12 -bottom-12 h-36 w-36 rounded-full bg-emerald-300/25 blur-2xl" />
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-300/25 blur-2xl" />
          <div className="pointer-events-none absolute right-16 bottom-0 h-20 w-24 rounded-full bg-rose-300/15 blur-2xl" />
          <WinterGarland className="pointer-events-none absolute right-0 top-0 h-16 w-24 opacity-90" />
          <SnowflakeIcon className="pointer-events-none absolute right-20 top-2 h-6 w-6 text-sky-500/35" />
          <Sparkle className="pointer-events-none absolute right-28 top-3.5 h-2.5 w-2.5 text-teal-400/75" />
          <Sparkle className="pointer-events-none absolute left-4 top-2 h-2 w-2 text-emerald-400/60" />
          <span aria-hidden className="pointer-events-none absolute right-14 top-14 h-1.5 w-1.5 rounded-full bg-sky-400/50" />
          <span aria-hidden className="pointer-events-none absolute left-1/3 bottom-3 h-1 w-1 rounded-full bg-emerald-400/45" />
        </>
      )}

      <div className="relative">
        {isChristmas ? <ChristmasHeader>{headingRow}</ChristmasHeader> : headingRow}
        {children}
      </div>
    </section>
  );
}

/** "No offer" and "could not load" are different situations and are worded differently. */
export function OfferMessage({ tone = 'neutral', children }: { tone?: 'neutral' | 'warn'; children: React.ReactNode }) {
  return (
    <div
      className={`rounded-2xl border px-4 py-3 text-sm ${
        tone === 'warn'
          ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200'
          : 'border-dashed border-gray-300 bg-gray-50/60 text-gray-600 dark:border-white/15 dark:bg-zinc-900/40 dark:text-gray-300'
      }`}
    >
      {children}
    </div>
  );
}

export function OfferLoading() {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading offers">
      {[0, 1].map((i) => (
        <div key={i} className="h-14 animate-pulse rounded-2xl bg-gray-100 dark:bg-zinc-800/70" />
      ))}
      <span className="sr-only">
        <Loader2 /> Loading offers
      </span>
    </div>
  );
}

export function OfferLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <OfferMessage tone="warn">
      <p className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Offer data couldn’t be loaded.</strong> {message} This is not the same as “no offer”. Please try again.
        </span>
      </p>
      <button type="button" onClick={onRetry} className="mt-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700">
        Try again
      </button>
    </OfferMessage>
  );
}

/** "31 Oct 2026, 10:12 am IST" */
export function formatUpdated(iso: string): string {
  const t = new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
  return `${t} IST`;
}
