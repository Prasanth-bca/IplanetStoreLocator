'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, CheckCircle, Copy, Download, Home, KeyRound, Loader2, UserPlus } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { fieldCls, fmtDateTime } from '@/components/storeLeads/common';

interface StoreRow { posCode: string; storeName: string; city: string; status: string; suggestedUsername: string; account: { userId: string; username: string; active: boolean; lastLoginAt: string | null } | null; others?: number }
interface Created { posCode: string; storeName: string; username: string; password: string }
const BATCH = 20;

export default function StoreAccountsPage() {
  const [category, setCategory] = useState<'Retail' | 'Care'>('Retail');
  const care = category === 'Care';
  const noun = care ? 'centre' : 'store';
  const [stores, setStores] = useState<StoreRow[] | null>(null);
  const [error, setError] = useState<{ text: string; missing: boolean } | null>(null);
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [created, setCreated] = useState<Created[]>([]);
  const [skipped, setSkipped] = useState<{ posCode: string; reason: string }[]>([]);
  const [copied, setCopied] = useState(false);

  const latest = useRef(0);
  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const res = await fetch(`/api/admin/store-accounts?category=${category}`);
      const b = await res.json().catch(() => ({}));
      if (mine !== latest.current) return;
      if (!res.ok) throw Object.assign(new Error(b.error || 'The stores could not be loaded.'), { missing: !!b.tableMissing });
      setStores(b.stores);
      setError(null);
    } catch (e) {
      if (mine !== latest.current) return;
      setError({ text: e instanceof Error ? e.message : 'The stores could not be loaded.', missing: !!(e as { missing?: boolean }).missing });
    }
  }, [category]);
  useEffect(() => {
    load();
  }, [load]);
  const switchTo = (c: 'Retail' | 'Care') => {
    if (c === category || busy) return;
    setCategory(c); setStores(null); setError(null); setPick(new Set()); setCreated([]); setSkipped([]); setQ('');
  };

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return (stores ?? []).filter((s) => !words.length || words.every((w) => `${s.posCode} ${s.storeName} ${s.city} ${s.account?.username ?? ''}`.toLowerCase().includes(w)));
  }, [stores, q]);
  const missing = useMemo(() => (stores ?? []).filter((s) => !s.account && s.status === 'Active'), [stores]);

  const toggle = (code: string) => setPick((p) => { const n = new Set(p); n.has(code) ? n.delete(code) : n.add(code); return n; });

  const create = async (codes: string[]) => {
    if (!codes.length) return;
    setBusy(true);
    setSkipped([]);
    setCreated([]);
    setCopied(false);
    const made: Created[] = [];
    const skip: { posCode: string; reason: string }[] = [];
    try {
      for (let i = 0; i < codes.length; i += BATCH) {
        setProgress(`Creating logins ${Math.min(i + BATCH, codes.length)} of ${codes.length}…`);
        const res = await fetch('/api/admin/store-accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ category, posCodes: codes.slice(i, i + BATCH) }) });
        const b = await res.json().catch(() => ({}));
        if (!res.ok) { skip.push({ posCode: '—', reason: b.error || 'A batch failed.' }); break; }
        made.push(...b.created);
        skip.push(...b.skipped);
        setCreated([...made]);
      }
    } finally {
      setSkipped(skip);
      setProgress('');
      setBusy(false);
      setPick(new Set());
      load();
    }
  };

  const [resetting, setResetting] = useState<string | null>(null);
  const reset = async (st: StoreRow, own: boolean) => {
    let password: string | undefined;
    if (own) {
      const typed = window.prompt(`New password for ${st.account?.username} (at least 8 characters). Everyone using this login will be signed out.`);
      if (!typed) return;
      password = typed;
    } else if (!window.confirm(`Make a new random password for ${st.storeName} (${st.account?.username})?\n\nThe old password stops working and everyone signed in with this login is signed out.`)) return;
    setResetting(st.posCode);
    try {
      const res = await fetch('/api/admin/store-accounts/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ posCode: st.posCode, ...(care ? { userId: st.account!.userId } : {}), ...(password ? { password } : {}) }) });
      const b = await res.json().catch(() => ({}));
      if (!res.ok) { setSkipped([{ posCode: st.posCode, reason: b.error || 'The password could not be reset.' }]); return; }
      setSkipped([]);
      setCopied(false);
      setCreated([{ posCode: b.posCode, storeName: b.storeName, username: b.username, password: b.password }]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setResetting(null);
      load();
    }
  };

  const text = () => [`${care ? 'Service Centre' : 'Store'}\tPOS code\tUsername\tPassword`, ...created.map((c) => `${c.storeName}\t${c.posCode}\t${c.username}\t${c.password}`)].join('\n');
  const copy = async () => { try { await navigator.clipboard.writeText(text()); setCopied(true); } catch { /* the table below can be selected by hand */ } };
  const download = () => {
    const rows = [`${care ? 'Service Centre' : 'Store'},POS code,Username,Password`, ...created.map((c) => [c.storeName, c.posCode, c.username, c.password].map((v) => `"${v.replace(/"/g, '""')}"`).join(','))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = care ? 'Service_Centre_Logins.csv' : 'Store_Logins.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 px-4 py-3.5 backdrop-blur dark:border-white/10 dark:bg-pal-bar-dark/90 sm:px-6 lg:px-8 2xl:px-12">
        <div className="flex w-full items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/admin/store-leads" aria-label="Back to store leads" className="rounded-xl bg-gray-100 p-2 text-gray-600 dark:bg-zinc-800 dark:text-gray-300"><ArrowLeft className="h-4 w-4" /></Link>
            <h1 className="flex items-center gap-2 truncate text-lg font-extrabold text-gray-950 dark:text-white"><KeyRound className="h-5 w-5 shrink-0 text-blue-600" /> Store accounts</h1>
          </div>
          <div className="flex items-center gap-2"><Link href="/" aria-label="Home" className="rounded-xl bg-gray-100 p-2 text-gray-600 hover:text-blue-600 dark:bg-zinc-800 dark:text-gray-300"><Home className="h-4 w-4" /></Link><ThemeToggle /></div>
        </div>
      </header>

      <main className="w-full space-y-4 px-4 py-6 sm:px-6 lg:px-8 2xl:px-12">
        <div role="group" aria-label="Kind of account" className="inline-flex rounded-xl bg-gray-100 p-0.5 dark:bg-zinc-800">
          {([['Retail', 'Retail stores'], ['Care', 'Service Centres']] as const).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={category === k} onClick={() => switchTo(k)} className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${category === k ? 'bg-white text-blue-700 shadow-sm dark:bg-zinc-700 dark:text-blue-300' : 'text-gray-600 dark:text-gray-400'}`}>{label}</button>
          ))}
        </div>
        {care ? (
          <section className="rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-white/10 dark:bg-pal-card-dark">
            <h2 className="text-base font-bold text-gray-900 dark:text-white">A login for every Service Centre</h2>
            <p className="mt-1 max-w-3xl text-sm text-gray-600 dark:text-gray-300">Each centre’s own login looks like <code className="rounded bg-gray-100 px-1 dark:bg-white/10">care.nsn2</code>. It shares leads with other centres, receives its own, and is the centre manager. Passwords are random and shown <strong>once</strong>. To give more people at a centre their own login, or to disable one, use the <Link href="/admin/users" className="font-bold text-blue-600 underline">Users page</Link> and choose the Service user role.</p>
          </section>
        ) : (
        <section className="rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-white/10 dark:bg-pal-card-dark">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">One login for every retail store</h2>
          <p className="mt-1 max-w-3xl text-sm text-gray-600 dark:text-gray-300">Each store logs in with its own username and password and sees only the leads sent to its own POS code. Usernames look like <code className="rounded bg-gray-100 px-1 dark:bg-white/10">store.pbz1</code>. Passwords are random and shown <strong>once</strong>, right after they are created. A password can’t be looked up later (it is stored scrambled), so use <strong>Reset password</strong> on a store’s row to make a new one, shown once, or <strong>Set my own</strong>. A store login can be used by several staff at the same time with the same ID and password.</p>
        </section>
        )}

        {error ? (
          <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"><p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error.text}</p></div>
        ) : !stores ? <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div> : (
          <>
            {created.length > 0 && (
              <section role="status" className="space-y-3 rounded-3xl border-2 border-emerald-400 bg-emerald-50/70 p-5 dark:border-emerald-700 dark:bg-emerald-950/20">
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-emerald-900 dark:text-emerald-200"><CheckCircle className="h-4 w-4" /> {created.length} {noun} login{created.length === 1 ? "" : "s"} ready. Save these passwords now: they cannot be shown again.</h2>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-gray-800 shadow-sm dark:bg-white/10 dark:text-white"><Copy className="h-3.5 w-3.5" />{copied ? 'Copied' : 'Copy all'}</button>
                  <button type="button" onClick={download} className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-gray-800 shadow-sm dark:bg-white/10 dark:text-white"><Download className="h-3.5 w-3.5" />Download CSV</button>
                </div>
                <div className="max-h-80 overflow-auto rounded-2xl border border-emerald-200 bg-white dark:border-emerald-900/50 dark:bg-zinc-900">
                  <table className="w-full min-w-[520px] text-xs"><thead><tr className="bg-emerald-50 text-left text-[10.5px] uppercase tracking-wide text-emerald-800 dark:bg-emerald-950/40"><th className="px-3 py-2">{care ? 'Service Centre' : 'Store'}</th><th className="px-3 py-2">POS</th><th className="px-3 py-2">Username</th><th className="px-3 py-2">Password</th></tr></thead>
                    <tbody>{created.map((c) => <tr key={c.username} className="border-t border-gray-100 dark:border-white/10"><td className="px-3 py-1.5">{c.storeName}</td><td className="px-3 py-1.5 font-semibold">{c.posCode}</td><td className="px-3 py-1.5 font-mono">{c.username}</td><td className="px-3 py-1.5 font-mono font-bold">{c.password}</td></tr>)}</tbody></table>
                </div>
              </section>
            )}
            {skipped.length > 0 && <ul className="space-y-1 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{skipped.map((s, i) => <li key={i}><strong>{s.posCode}</strong>: {s.reason}</li>)}</ul>}

            <section className="space-y-3 rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-white/10 dark:bg-pal-card-dark">
              <div className="flex flex-wrap items-center gap-3">
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${noun}, POS code, city or username`} aria-label={`Search ${noun}s`} className={`${fieldCls} min-w-[220px] flex-1`} />
                <span className="text-xs text-gray-500">{stores.length - missing.length} of {stores.length} {noun}s have a login</span>
                <button type="button" onClick={() => setPick(new Set(missing.map((m) => m.posCode)))} disabled={busy || missing.length === 0} className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-bold text-gray-700 disabled:opacity-50 dark:border-white/10 dark:text-gray-200">Select all without a login ({missing.length})</button>
                <button type="button" onClick={() => create(Array.from(pick))} disabled={busy || pick.size === 0} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}{busy ? progress : `Create ${pick.size} login${pick.size === 1 ? '' : 's'}`}</button>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-gray-100 dark:border-white/10">
                <table className="w-full min-w-[640px] text-xs">
                  <thead><tr className="bg-gray-50 text-left text-[10.5px] uppercase tracking-wide text-gray-500 dark:bg-white/5"><th className="w-10 px-3 py-2" /><th className="px-3 py-2">{care ? 'Service Centre' : 'Store'}</th><th className="px-3 py-2">POS</th><th className="px-3 py-2">City</th><th className="px-3 py-2">Login</th><th className="px-3 py-2">Last sign-in</th><th className="px-3 py-2" /></tr></thead>
                  <tbody>{shown.map((s) => (
                    <tr key={s.posCode} className="border-t border-gray-100 dark:border-white/10">
                      <td className="px-3 py-2">{!s.account && <input type="checkbox" aria-label={`Select ${s.storeName}`} checked={pick.has(s.posCode)} onChange={() => toggle(s.posCode)} disabled={busy} />}</td>
                      <td className="px-3 py-2 font-semibold">{s.storeName}{s.status !== 'Active' && <span className="ml-1.5 text-[10px] font-bold text-gray-400">({s.status})</span>}</td><td className="px-3 py-2">{s.posCode}</td><td className="px-3 py-2">{s.city}</td>
                      <td className="px-3 py-2">{s.account ? <span className="font-mono">{s.account.username}{!s.account.active && <span className="ml-1.5 font-sans font-bold text-red-600">disabled</span>}{!!s.others && <Link href="/admin/users" className="ml-1.5 font-sans font-bold text-blue-600">+{s.others} more</Link>}</span> : <span className="text-gray-400">None yet <span className="font-mono text-gray-300">({s.suggestedUsername})</span></span>}</td>
                      <td className="px-3 py-2 text-gray-500">{s.account?.lastLoginAt ? fmtDateTime(s.account.lastLoginAt) : '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">{s.account && (<>
                        <button type="button" onClick={() => navigator.clipboard?.writeText(s.account!.username).catch(() => {})} title="Copy the user ID" className="mr-1 rounded-lg px-2 py-1 text-[11px] font-bold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10">Copy ID</button>
                        <button type="button" onClick={() => reset(s, false)} disabled={resetting === s.posCode} className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50 dark:bg-blue-950/40 dark:text-blue-300">{resetting === s.posCode ? 'Resetting…' : 'Reset password'}</button>
                        <button type="button" onClick={() => reset(s, true)} disabled={resetting === s.posCode} className="ml-1 rounded-lg px-2 py-1 text-[11px] font-bold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10">Set my own</button>
                      </>)}</td>
                    </tr>))}</tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
