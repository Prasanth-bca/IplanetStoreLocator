'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, UserRound, X } from 'lucide-react';
import { fieldCls, fmtDateTime } from './common';
import type { Assignee, ExecutiveReport } from '@/lib/storeLeads/assign';

/** "Assigned to Karthik" or "Unassigned", for lead rows. Shows nothing if the feature is not set up. */
export function AssigneeTag({ assignee }: { assignee?: Assignee }) {
  if (!assignee) return null;
  return assignee.name ? (
    <p data-assignee className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800 dark:bg-blue-950/50 dark:text-blue-200">
      <UserRound className="h-3 w-3" /> {assignee.name}
      {assignee.at && <span className="font-normal opacity-70">· {fmtDateTime(assignee.at)}</span>}
    </p>
  ) : (
    <p data-assignee className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-400" title="Unassigned: no executive assigned"><UserRound className="h-3 w-3" /> Unassigned</p>
  );
}

interface Person { id: string; name: string }

/** The optional Assign To box in the follow-up dialog. It saves on its own and never holds up a follow-up. */
export function AssignTo({ leadId, posCode, initial, onChanged }: { leadId: string; posCode?: string; initial: Assignee; onChanged: () => void }) {
  const [current, setCurrent] = useState(initial);
  const [people, setPeople] = useState<Person[]>([]);
  const [canReassign, setCanReassign] = useState(true);
  const [pick, setPick] = useState('');
  const [typed, setTyped] = useState('');
  const [confirm, setConfirm] = useState<null | 'change' | 'remove'>(null);
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const query = posCode ? `?posCode=${encodeURIComponent(posCode)}` : '';

  useEffect(() => {
    fetch(`/api/store/executives${query}`)
      .then(async (r) => {
        const b = await r.json().catch(() => ({}));
        if (!r.ok) { setUnavailable(true); setError(b.error ?? null); return; }
        setPeople(b.executives);
        setCanReassign(b.canReassign);
      })
      .catch(() => setError('The list of names could not be loaded.'));
  }, [query]);

  const locked = !!current.name && !canReassign;

  const send = async (change: { executiveId?: string; name?: string }) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/store/leads/${leadId}/assign`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...change, expectedSeq: current.seq, confirmed: confirm !== null }) });
      const b = await res.json().catch(() => ({}));
      if (b.assignee) setCurrent(b.assignee);
      setConfirm(null);
      if (!res.ok) { setError(b.error || 'The name could not be saved.'); return; }
      setPick('');
      setTyped('');
      onChanged();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const chosen = pick ? { executiveId: pick } : typed.trim() ? { name: typed } : null;
  const assign = () => {
    if (!chosen) return;
    if (current.name && confirm !== 'change') setConfirm('change');
    else send(chosen);
  };
  const remove = () => (confirm === 'remove' ? send({}) : setConfirm('remove'));

  const editList = async (method: 'POST' | 'DELETE', body: Record<string, unknown>) => {
    setError(null);
    const res = await fetch('/api/store/executives', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, posCode }) });
    const b = await res.json().catch(() => ({}));
    if (!res.ok) { setError(b.error || 'The list could not be updated.'); return; }
    setPeople(b.executives);
    setNewName('');
    setPick('');
  };
  const addName = () => newName.trim() && editList('POST', { name: newName });

  if (unavailable) return error ? <p className="text-xs text-amber-700 dark:text-amber-300">{error}</p> : null;

  return (
    <section aria-label="Assign To" className="space-y-2.5 rounded-2xl border border-gray-200 p-3.5 dark:border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-gray-700 dark:text-gray-300">Assign To <span className="font-normal text-gray-400">(optional)</span></p>
        <p data-current className={`text-xs font-bold ${current.name ? 'text-blue-700 dark:text-blue-300' : 'text-gray-400'}`}>{current.name ? `${current.name}${current.at ? ` · ${fmtDateTime(current.at)}` : ''}` : 'Unassigned – no executive assigned'}</p>
      </div>
      {locked ? (
        <p className="text-[11px] text-gray-500">Only the centre manager or an admin can change this.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <select value={pick} onChange={(e) => { setPick(e.target.value); setTyped(''); setConfirm(null); }} aria-label="Pick a name" className={fieldCls}>
            <option value="">{people.length ? 'Pick a name' : 'No names listed yet'}</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input value={typed} onChange={(e) => { setTyped(e.target.value); setPick(''); setConfirm(null); }} onKeyDown={(e) => e.key === 'Enter' && assign()} maxLength={60} autoComplete="off" aria-label="Or type a name" placeholder="…or type a name" className={fieldCls} />
          <button type="button" onClick={assign} disabled={busy || !chosen} className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-40 ${confirm === 'change' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}{confirm === 'change' ? 'Confirm reassign' : current.name ? 'Reassign' : 'Assign'}
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
        {current.name && !locked && <button type="button" onClick={remove} disabled={busy} className={confirm === 'remove' ? 'text-amber-700' : 'text-gray-500 hover:text-red-600'}>{confirm === 'remove' ? `Confirm: remove ${current.name}` : 'Remove name'}</button>}
        <button type="button" onClick={() => setEditing((v) => !v)} aria-expanded={editing} className="text-blue-600 dark:text-blue-300">{editing ? 'Close name list' : 'Edit name list'}</button>
      </div>
      {editing && (
        <div className="space-y-2 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
          <div className="flex flex-wrap gap-1.5">
            {people.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-gray-700 dark:border-white/10 dark:bg-white/5 dark:text-gray-200">
                {p.name}
                <button type="button" onClick={() => editList('DELETE', { id: p.id })} aria-label={`Remove ${p.name} from the list`} className="text-gray-400 hover:text-red-600"><X className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addName()} maxLength={60} autoComplete="off" aria-label="New name for the list" placeholder="Add an executive’s name" className={fieldCls} />
            <button type="button" onClick={addName} disabled={!newName.trim()} className="rounded-xl bg-gray-800 px-3 text-xs font-bold text-white disabled:opacity-40 dark:bg-white/20">Add</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="flex items-start gap-1.5 text-xs text-red-700 dark:text-red-300"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />{error}</p>}
    </section>
  );
}

/** Assigned / unassigned counts and one row per named executive, for the dashboards. */
export function ExecutiveTable({ report, showPos = false }: { report: ExecutiveReport | null | undefined; showPos?: boolean }) {
  if (!report) return null;
  const num = 'px-3 py-2 text-right font-mono';
  return (
    <div data-executives className="space-y-1.5">
      <h3 className="text-sm font-bold text-gray-900 dark:text-white">Executive-wise <span className="font-normal text-gray-500">· {report.assigned} assigned, {report.unassigned} unassigned</span></h3>
      {report.rows.length === 0 ? <p className="text-xs text-gray-500">No lead in this period has an executive’s name yet.</p> : (
        <div className="max-h-80 overflow-auto rounded-2xl border border-gray-100 dark:border-white/10">
          <table className="w-full min-w-[520px] text-xs">
            <thead><tr className="bg-gray-50 text-left text-[10.5px] uppercase tracking-wide text-gray-500 dark:bg-white/5"><th className="px-3 py-2">Executive</th>{showPos && <th className="px-3 py-2">POS</th>}<th className={num}>Assigned</th><th className={num}>Converted</th><th className={num}>Pending</th><th className={num}>Conversion</th></tr></thead>
            <tbody>{report.rows.map((r) => <tr key={r.key} className="border-t border-gray-100 dark:border-white/10"><td className="px-3 py-2 font-semibold">{r.name}{r.type === 'MANUAL' && <span className="ml-1.5 text-[10px] font-bold text-gray-400">typed</span>}</td>{showPos && <td className="px-3 py-2">{r.posCode}</td>}<td className={num}>{r.assigned}</td><td className={num}>{r.converted}</td><td className={num}>{r.pending}</td><td className={`${num} font-bold`}>{r.conversionPercent}%</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
