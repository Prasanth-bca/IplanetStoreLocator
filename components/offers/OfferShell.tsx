'use client';

import React from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useOffers } from '@/components/offers/OffersContext';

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

/** Hanging white snowflakes on thin vertical strings, matching the Winter Sale banner. Decoration only. */
function HangingSnowflakes({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 76" className={className} fill="none">
      {/* Hanging strings */}
      <path d="M22 0v36M48 0v22M74 0v46M98 0v18" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      {/* Large snowflake at (74, 52) */}
      <g transform="translate(74 52)" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.92">
        <path d="M0-14v28M-12.1-7l24.2 14M12.1-7l-24.2 14" />
        <path d="M-3.5-10.5L0-7l3.5-3.5M-3.5 10.5L0 7l3.5 3.5M-10.5-3.5L-6.5-3l-1-4M10.5 3.5L6.5 3l1 4M10.5-3.5L6.5-3l1-4M-10.5 3.5L-6.5 3l-1 4" />
      </g>
      {/* Medium snowflake at (22, 42) */}
      <g transform="translate(22 42)" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.82">
        <path d="M0-8v16M-6.9-4l13.8 8M6.9-4l-13.8 8" />
      </g>
      {/* Small snowflake at (48, 26) */}
      <g transform="translate(48 26)" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.72">
        <path d="M0-5.5v11M-4.8-2.75l9.6 5.5M4.8-2.75l-9.6 5.5" />
      </g>
      {/* Tiny snowflake at (98, 22) */}
      <g transform="translate(98 22)" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.7">
        <path d="M0-4.5v9M-3.9-2.25l7.8 4.5M3.9-2.25l-7.8 4.5" />
      </g>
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

/**
 * Frame shared by the Store Offers, Bank Offers, and Market Price panels. Festive looks ("Diwali" warm gold,
 * "December" Winter Sale sky-to-royal blue) and the label appear only while a campaign is running.
 * `variant="market"` gives the Market Price box its own competitor-comparison slate theme.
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
  const campaign = load.status === 'ready' ? load.data.campaign : null;
  const theme = campaign?.theme;
  const isMarket = variant === 'market';
  const isDiwali = !isMarket && theme === 'Diwali';
  const isDecember = !isMarket && theme === 'December';
  const label = isMarket ? (badgeLabel ?? 'Competitive Prices') : (campaign?.label || null);

  const frameClass = isMarket
    ? 'offer-theme-locked border-slate-400/60 ring-1 ring-slate-300/60 bg-[linear-gradient(180deg,#1e293b_0%,#64748b_24%,#cbd5e1_58%,#e2e8f0_82%,#f1f5f9_100%)] shadow-[0_12px_36px_-12px_rgba(15,23,42,0.28)] [color-scheme:light]'
    : isDiwali
    ? 'border-amber-300/80 dark:border-amber-600/50 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-amber-950/40 dark:via-pal-card-dark dark:to-orange-950/30 shadow-[0_8px_30px_-12px_rgba(217,119,6,0.45)]'
    : isDecember
    ? 'offer-theme-locked border-sky-400/60 ring-1 ring-sky-200/70 bg-[linear-gradient(180deg,#2b87dc_0%,#6bb6f4_24%,#b7dffa_58%,#d8eeff_82%,#f2f8ff_100%)] shadow-[0_12px_36px_-12px_rgba(23,87,173,0.30)] [color-scheme:light]'
    : 'border-gray-200/80 dark:border-white/10 bg-white dark:bg-pal-card-dark shadow-sm';

  const iconClass = isMarket
    ? 'text-amber-300'
    : isDiwali
    ? 'text-amber-600 dark:text-amber-400'
    : isDecember
    ? 'text-white'
    : 'text-blue-600 dark:text-blue-400';

  const pillClass = isMarket
    ? 'bg-amber-400 text-slate-950 shadow-sm'
    : isDiwali
    ? 'bg-amber-500 text-white shadow-sm'
    : isDecember
    ? 'bg-white/95 text-[#1757ad] shadow-sm ring-1 ring-white/50'
    : 'bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-gray-300';

  const hasDarkHeader = isMarket || isDecember;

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
          <div className="pointer-events-none absolute -left-10 -top-10 h-28 w-28 rounded-full bg-sky-200/35 blur-2xl" />
          <HangingSnowflakes className="pointer-events-none absolute right-1 top-0 h-16 w-28 opacity-95" />
          <SnowflakeIcon className="pointer-events-none absolute left-2 top-1 h-7 w-7 text-white/15" />
          <span aria-hidden className="pointer-events-none absolute left-1/3 top-4 h-1.5 w-1.5 rounded-full bg-white/55 blur-[0.5px]" />
          <span aria-hidden className="pointer-events-none absolute right-28 top-10 h-2 w-2 rounded-full bg-white/40 blur-[1px]" />
        </>
      )}

      <div className="relative">
        <div className="mb-3 flex flex-wrap items-center gap-2 pr-20">
          <h2 className={`flex items-center gap-2 text-base font-extrabold tracking-tight ${hasDarkHeader ? 'text-white drop-shadow-sm' : 'text-gray-950 dark:text-white'}`}>
            <span className={iconClass}>{icon}</span>
            {title}
          </h2>
          {label && <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${pillClass}`}>{label}</span>}
        </div>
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
