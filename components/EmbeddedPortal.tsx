'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { Navbar } from '@/components/Navbar';

const LOAD_TIMEOUT_MS = 20000;

interface EmbeddedPortalProps {
  title: string;
  subtitle: string;
  url: string;
  icon: React.ReactNode;
  iconTintClass?: string;
  /** Shown immediately if the target server is known to block iframe embedding. */
  blockedReason?: string;
}

/**
 * Shared responsive iframe container used by embedded internal/partner portals (e.g. Company CRM, GSX).
 * Preserves the CEC Connect Navbar, displays a loading indicator, and surfaces clear framing/load errors
 * without bypassing X-Frame-Options or CSP restrictions.
 */
export function EmbeddedPortal({
  title,
  subtitle,
  url,
  icon,
  iconTintClass = 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400',
  blockedReason,
}: EmbeddedPortalProps) {
  const router = useRouter();
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(!blockedReason);
  const [error, setError] = useState<string | null>(blockedReason ?? null);

  useEffect(() => {
    if (blockedReason) {
      setLoading(false);
      setError(blockedReason);
      return;
    }
    setLoading(true);
    setError(null);
    const timer = setTimeout(() => {
      setLoading((stillLoading) => {
        if (stillLoading) {
          setError(
            `${title} is taking too long to respond or could not be embedded by your browser. Please check your network connection or browser security settings and try again.`
          );
        }
        return false;
      });
    }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [reloadKey, title, blockedReason]);

  const handleReload = () => setReloadKey((k) => k + 1);
  const handleBack = () => {
    if (window.history.length > 1) router.back();
    else router.push('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-pal-page dark:bg-pal-page-dark text-pal-ink dark:text-pal-page transition-colors duration-200">
      <Navbar />

      <main className="relative z-[1] flex-1 flex flex-col w-full px-3 sm:px-6 lg:px-8 2xl:px-12 py-3 sm:py-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/8 dark:border-white/10 bg-white/85 dark:bg-pal-card-dark/85 px-4 py-2.5 shadow-sm backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Back to previous page"
              title="Back to previous page"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-100 dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-zinc-700 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconTintClass}`}>
              {icon}
            </span>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight text-gray-950 dark:text-white truncate">{title}</h1>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{subtitle}</p>
            </div>
          </div>
          {!blockedReason && (
            <button
              type="button"
              onClick={handleReload}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-100 dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-zinc-700 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Reload
            </button>
          )}
        </div>

        <div className="relative flex-1 flex flex-col min-h-[calc(100vh-10.5rem)] overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-pal-card-dark shadow-md">
          {loading && !error && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-white/95 dark:bg-pal-card-dark/95 text-center p-6"
            >
              <Loader2 className="h-7 w-7 animate-spin text-blue-600 dark:text-blue-400" />
              <p className="text-sm font-bold text-gray-900 dark:text-white">Loading {title}…</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Connecting to {new URL(url).hostname}</p>
            </div>
          )}

          {error ? (
            <div role="alert" className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div className="max-w-md space-y-1">
                <h2 className="text-base font-extrabold text-gray-950 dark:text-white">Unable to load {title}</h2>
                <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-300">{error}</p>
              </div>
              {!blockedReason && (
                <button
                  type="button"
                  onClick={handleReload}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Try again
                </button>
              )}
            </div>
          ) : (
            <iframe
              key={reloadKey}
              src={url}
              title={`iPlanet ${title}`}
              className="w-full flex-1 min-h-[calc(100vh-10.5rem)] border-0 bg-white"
              allow="clipboard-read; clipboard-write"
              onLoad={() => {
                setLoading(false);
                setError(null);
              }}
              onError={() => {
                setLoading(false);
                setError(
                  `${title} could not be loaded inside the frame. The server or your browser may be blocking iframe embedding (X-Frame-Options / CSP).`
                );
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}
