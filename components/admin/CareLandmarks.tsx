'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Loader2, MapPin, X } from 'lucide-react';

interface Row { posCode: string; storeName: string; city: string; address: string; suggestion: { landmark: string; source: 'address' | 'retail'; note: string } | null }
interface Data { total: number; haveLandmark: number; rows: Row[] }

/** Button + review dialog that fills in missing Care centre landmarks. Nothing is saved until the admin presses Save. */
export function CareLandmarks({ onSaved }: { onSaved: (message: string) => void }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [text, setText] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setData(null); setError(null); setSkip(new Set());
    fetch('/api/admin/care-landmarks')
      .then(async (r) => { const b = await r.json(); if (!r.ok) throw new Error(b.error); return b as Data; })
      .then((b) => { setData(b); setText(Object.fromEntries(b.rows.map((r) => [r.posCode, r.suggestion?.landmark ?? '']))); })
      .catch((e) => setError(e.message || 'The suggestions could not be loaded.'));
  }, [open]);

  const chosen = (data?.rows ?? []).filter((r) => !skip.has(r.posCode) && text[r.posCode]?.trim()).map((r) => ({ posCode: r.posCode, landmark: text[r.posCode].trim() }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await fetch('/api/admin/care-landmarks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: chosen }) });
      const b = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(b.error || 'The landmarks could not be saved.');
      setOpen(false);
      onSaved(`Saved ${b.updated} landmark${b.updated === 1 ? '' : 's'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The landmarks could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-bold text-purple-700 hover:bg-purple-100 dark:border-purple-900/50 dark:bg-purple-950/40 dark:text-purple-300">
        <MapPin className="h-3.5 w-3.5" /> Suggest landmarks
      </button>
      {open && createPortal(
        <form onSubmit={save} className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Suggest landmarks">
          <div className="flex max-h-[90vh] w-full flex-col rounded-t-3xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-pal-card-dark sm:max-w-3xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3 px-5 pt-5">
              <div>
                <h2 className="text-base font-extrabold text-gray-950 dark:text-white">Care centre landmarks</h2>
                <p className="text-xs text-gray-500">{data ? `${data.haveLandmark} of ${data.total} centres already have one. Check each suggestion, edit or untick, then save. Addresses and map positions are not touched.` : 'Loading…'}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-xl p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-zinc-800"><X className="h-5 w-5" /></button>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-5">
              {!data && !error && <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>}
              {data && data.rows.length === 0 && <p className="text-sm text-gray-500">Every centre has a landmark.</p>}
              {data?.rows.map((r) => (
                <div key={r.posCode} className="rounded-2xl border border-gray-100 p-3 dark:border-white/10">
                  <label className="flex items-center gap-2 text-xs font-bold text-gray-900 dark:text-white">
                    <input type="checkbox" checked={!skip.has(r.posCode) && !!text[r.posCode]?.trim()} disabled={!text[r.posCode]?.trim()} onChange={() => setSkip((s) => { const n = new Set(s); n.has(r.posCode) ? n.delete(r.posCode) : n.add(r.posCode); return n; })} />
                    {r.posCode} · {r.city}
                  </label>
                  <p className="mt-0.5 text-[11px] text-gray-500">{r.address}</p>
                  <input value={text[r.posCode] ?? ''} onChange={(e) => setText({ ...text, [r.posCode]: e.target.value })} maxLength={150} aria-label={`Landmark for ${r.posCode}`} placeholder="No reliable suggestion. Type one if you know it." className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-white" />
                  {r.suggestion && <p className="mt-1 text-[11px] text-gray-400">{r.suggestion.note}</p>}
                </div>
              ))}
              {error && <p role="alert" className="flex items-start gap-1.5 text-sm text-red-600"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
            </div>
            <div className="flex justify-end gap-2 px-5 pb-5">
              <button type="button" onClick={() => setOpen(false)} className="rounded-xl bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700 dark:bg-zinc-800 dark:text-gray-200">Cancel</button>
              <button type="submit" disabled={busy || chosen.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save {chosen.length} landmark{chosen.length === 1 ? '' : 's'}</button>
            </div>
          </div>
        </form>,
        document.body
      )}
    </>
  );
}
