'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Tag, TrendingUp } from 'lucide-react';
import { deviceLabel } from '@/components/offers/DeviceSearch';
import { useOffers } from '@/components/offers/OffersContext';
import { OfferLoadError, OfferLoading, OfferMessage, OfferShell } from '@/components/offers/OfferShell';
import { bestConditional, inr, OFFER_KIND_LABEL, offerSaving, offerState, platformLabel, type OfferKind } from '@/lib/market/rules';
import { formatInr } from '@/lib/offers/present';

interface MarketOfferRow {
  id: string;
  kind: string;
  title: string;
  bank: string | null;
  discountAmount: number | null;
  discountPercent: number | null;
  minAmount: number | null;
  maxDiscount: number | null;
  validFrom: string | null;
  validUntil: string | null;
  variants: string | null;
  terms: string | null;
  link: string | null;
}

interface MarketPriceRow {
  id: string;
  platform: string;
  retailerName: string | null;
  mrp: number | null;
  sellingPrice: number;
  availability: string;
  sourceUrl: string;
  offers: MarketOfferRow[];
}

interface MarketGroup {
  productKey: string;
  label: string;
  category: string;
  rows: MarketPriceRow[];
}

type MarketLoad =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'ready'; groups: MarketGroup[]; serverNow: string }
  | { status: 'error'; message: string };

function offerSummaryLine(o: MarketOfferRow): string {
  const bits: string[] = [];
  if (o.discountAmount !== null) bits.push(`${inr(o.discountAmount)} off`);
  else if (o.discountPercent !== null) bits.push(`${o.discountPercent}% off`);
  if (o.maxDiscount !== null && o.discountAmount === null) bits.push(`up to ${inr(o.maxDiscount)}`);
  if (o.minAmount !== null) bits.push(`min. ${inr(o.minAmount)}`);
  return bits.join(' · ');
}

export function MarketPricePanel() {
  const { device } = useOffers();
  const [state, setState] = useState<MarketLoad>({ status: 'idle' });
  const [reloadKey, setReloadKey] = useState(0);

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!device) {
      setState({ status: 'idle' });
      return;
    }

    let cancelled = false;
    setState({ status: 'loading' });

    const q = device.name.trim();
    fetch(`/api/market/search?q=${encodeURIComponent(q)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (res.status === 403) {
          if (!cancelled) setState({ status: 'denied' });
          return;
        }
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || 'Market prices could not be loaded.');
        if (!cancelled) {
          setState({
            status: 'ready',
            groups: (body.groups as MarketGroup[]) || [],
            serverNow: typeof body.serverNow === 'string' ? body.serverNow : new Date().toISOString(),
          });
        }
      })
      .catch((e) => {
        if (!cancelled) setState({ status: 'error', message: e instanceof Error ? e.message : 'Market prices could not be loaded.' });
      });

    return () => {
      cancelled = true;
    };
  }, [device, reloadKey]);

  if (state.status === 'denied') return null;

  return (
    <OfferShell title="Market Price" icon={<TrendingUp className="h-4 w-4" />} variant="market" badgeLabel="Competitive Prices">
      {device && (
        <p className="-mt-1 mb-3 text-xs text-gray-500 dark:text-gray-400">
          For <strong className="font-bold text-gray-900 dark:text-white">{deviceLabel(device)}</strong>
        </p>
      )}

      {!device ? (
        <OfferMessage>Pick a device in the Store Offers search to see live market prices.</OfferMessage>
      ) : state.status === 'loading' ? (
        <OfferLoading />
      ) : state.status === 'error' ? (
        <OfferLoadError message={state.message} onRetry={retry} />
      ) : state.status === 'ready' && state.groups.length === 0 ? (
        <OfferMessage>
          <p>No saved market price yet for this device.</p>
          <Link href={`/market?q=${encodeURIComponent(device.name)}`} className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline dark:text-blue-400">
            Open Market Price <ExternalLink className="h-3 w-3" />
          </Link>
        </OfferMessage>
      ) : state.status === 'ready' ? (
        <div className="space-y-3">
          {(() => {
            const now = new Date(state.serverNow);
            return state.groups.map((g) => (
              <div key={g.productKey} className="space-y-2">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-500 dark:text-gray-400">{g.label}</p>
                <ul className="space-y-2">
                  {g.rows.map((r) => {
                    const cond = bestConditional(r as never, now);
                    return (
                      <li key={r.id} className="rounded-2xl border border-gray-100 bg-white/85 px-3.5 py-3 dark:border-white/10 dark:bg-zinc-900/50">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-gray-950 dark:text-white">
                              {r.platform === 'OTHER' && r.retailerName ? r.retailerName : platformLabel(r.platform)}
                            </p>
                            {r.availability && r.availability !== 'UNKNOWN' && (
                              <p className="text-[11px] text-gray-500 dark:text-gray-400">{r.availability.replace(/_/g, ' ')}</p>
                            )}
                          </div>
                          <div className="shrink-0 text-right">
                            <span className="inline-block rounded-xl bg-blue-50 px-2.5 py-1 text-sm font-extrabold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                              {formatInr(r.sellingPrice)}
                            </span>
                            {r.mrp && r.mrp > r.sellingPrice && (
                              <p className="mt-0.5 text-[11px] text-gray-400 line-through">{formatInr(r.mrp)}</p>
                            )}
                            {cond && cond.price < r.sellingPrice && (
                              <p className="mt-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                {formatInr(cond.price)} w/ offer
                              </p>
                            )}
                          </div>
                        </div>

                        {r.offers.length > 0 && (
                          <div className="mt-2.5 border-t border-gray-100 pt-2 dark:border-white/10">
                            <p className="mb-1.5 flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                              <Tag className="h-3 w-3" />
                              Bank &amp; Card Offers ({r.offers.length})
                            </p>
                            <ul className="space-y-1.5">
                              {r.offers.map((o) => {
                                const st = offerState(o, now);
                                const saving = offerSaving(o as never, r.sellingPrice, now);
                                const details = offerSummaryLine(o);
                                return (
                                  <li
                                    key={o.id}
                                    className={`rounded-xl border px-2.5 py-2 text-[11px] ${
                                      st === 'ACTIVE'
                                        ? 'border-gray-200/80 bg-gray-50/70 text-gray-800 dark:border-white/10 dark:bg-white/5 dark:text-gray-200'
                                        : 'border-gray-100 bg-gray-50/40 text-gray-400 dark:border-white/5 dark:bg-white/[0.02]'
                                    }`}
                                  >
                                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                                        {OFFER_KIND_LABEL[o.kind as OfferKind] ?? o.kind}
                                      </span>
                                      {o.bank && (
                                        <span className="rounded-full bg-gray-200/80 px-2 py-0.5 text-[10px] font-bold text-gray-700 dark:bg-zinc-800 dark:text-gray-300">
                                          {o.bank}
                                        </span>
                                      )}
                                      {st === 'ACTIVE' && saving > 0 && (
                                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                          Save {formatInr(saving)}
                                        </span>
                                      )}
                                      {st === 'EXPIRED' && (
                                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                          Expired
                                        </span>
                                      )}
                                    </div>
                                    <p className="font-semibold leading-snug text-gray-900 dark:text-white">{o.title}</p>
                                    {details && (
                                      <p className="mt-0.5 text-[10.5px] text-gray-600 dark:text-gray-400">{details}</p>
                                    )}
                                    {o.terms && (
                                      <p className="mt-0.5 text-[10px] leading-snug text-gray-500 dark:text-gray-400">{o.terms}</p>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ));
          })()}
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2 text-[11px] dark:border-white/10">
        <span className="text-gray-400">Online competitor pricing</span>
        <Link href={device ? `/market?q=${encodeURIComponent(device.name)}` : '/market'} className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline dark:text-blue-400">
          Open Market Price <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
    </OfferShell>
  );
}
