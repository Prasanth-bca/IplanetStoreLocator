'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle, Loader2, Send, Share2, X } from 'lucide-react';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { fieldCls } from '@/components/storeLeads/common';

const newClientId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

// One shared lookup per category of which places have a login, for every card on the page.
const accountsPromises = new Map<string, Promise<Set<string> | null>>();
function placesWithLogin(category: string): Promise<Set<string> | null> {
  let promise = accountsPromises.get(category);
  if (!promise) {
    promise = fetch(`/api/store-leads/stores?category=${category}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => (b ? new Set<string>((b.stores ?? []).filter((s: { hasAccount: boolean }) => s.hasAccount).map((s: { posCode: string }) => s.posCode)) : null))
      .catch(() => null);
    accountsPromises.set(category, promise);
    promise.then((v) => { if (!v) accountsPromises.delete(category); });
  }
  return promise;
}

/** Who may pass a lead: Admin and CEC logins to retail stores and Care centres, Service logins to Care centres only. */
export function useCanPassLead(category: string | undefined): boolean {
  const { user } = useCurrentUser();
  return !!category && (user?.role === 'ADMIN' || user?.role === 'SALES' || (category === 'Care' && user?.role === 'SERVICE'));
}

/** "Pass lead" button + inline form inside a store card. */
export function PassToStore({ posCode, storeName, category }: { posCode: string; storeName: string; category: string }) {
  const [open, setOpen] = useState(false);
  const allowed = useCanPassLead(category);
  const place = category === 'Care' ? 'centre' : 'store';

  if (!allowed) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div onClick={stop} onKeyDown={stop}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="btn-maps mt-2" title={`Pass a customer lead to this ${place}`}>
        <Share2 className="h-4 w-4" /><span className="text-[13px]">{open ? 'Close lead form' : `Pass lead to this ${place}`}</span>
      </button>
      <PassLeadForm open={open} onClose={() => setOpen(false)} posCode={posCode} storeName={storeName} category={category} className="mt-2" />
    </div>
  );
}

/**
 * The form that puts a lead into the store's Received Leads. It stays mounted while closed, so typed details are kept.
 * `requirement` fills the requirement box (e.g. the product picked in View stock); a new `requestKey` applies it again.
 */
export function PassLeadForm({ open, onClose, posCode, storeName, category, requirement, requestKey, className = '' }: { open: boolean; onClose: () => void; posCode: string; storeName: string; category: string; requirement?: string; requestKey?: number; className?: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [hasLogin, setHasLogin] = useState<boolean | null>(null);
  const [clientId, setClientId] = useState(newClientId);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [need, setNeed] = useState('');
  const [remarks, setRemarks] = useState('');
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);

  const care = category === 'Care';
  const place = care ? 'centre' : 'store';
  useEffect(() => {
    if (!open) return;
    setDone(null);
    placesWithLogin(category).then((set) => setHasLogin(set ? set.has(posCode) : null));
  }, [open, posCode, category]);

  // A product was picked: fill it in and bring the form into view.
  useEffect(() => {
    if (!open || requirement === undefined) return;
    setNeed(requirement.slice(0, 120));
    setErrors([]);
    setDone(null);
    formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    nameRef.current?.focus({ preventScroll: true });
  }, [open, requirement, requestKey]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setErrors([]);
    setDone(null);
    try {
      const res = await fetch('/api/store-leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, customerName: name, customerMobile: mobile, requirement: need, remarks, posCode }) });
      const b = await res.json().catch(() => ({}));
      if (!res.ok) { setErrors(b.errors ?? [b.error || 'The lead could not be passed.']); return; }
      setDone(`${b.duplicate ? 'Already passed to' : 'Lead passed to'} ${b.storeName ?? storeName}. The ${place} is reminded automatically if it doesn’t respond within 20 minutes.`);
      setName(''); setMobile(''); setNeed(''); setRemarks('');
      setClientId(newClientId());
    } catch {
      setErrors(['Something went wrong. Please check your connection and try again.']);
    } finally {
      setSending(false);
    }
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-label="Pass lead to store" className={`${className} space-y-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5 dark:border-blue-900/50 dark:bg-blue-950/20`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold text-gray-800 dark:text-gray-100">Pass lead to {storeName} <span className="font-mono font-normal text-gray-500">({posCode})</span></p>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded p-0.5 text-gray-500 hover:bg-white/60"><X className="h-4 w-4" /></button>
      </div>
      {hasLogin === false && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">This {place} has no login yet, so it can’t receive leads. Ask the admin to create it under Store accounts.</p>}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" aria-label="Customer name" placeholder="Customer name" className={fieldCls} />
        <input value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="tel" autoComplete="off" aria-label="Customer contact number" placeholder="Contact number" className={fieldCls} />
        <input value={need} onChange={(e) => setNeed(e.target.value)} maxLength={120} autoComplete="off" aria-label="Customer requirement" placeholder={care ? 'Requirement, e.g. iPhone 14 screen cracked' : 'Requirement, e.g. iPhone 17 Pro 256GB'} className={`${fieldCls} sm:col-span-2`} />
        <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={2} maxLength={500} aria-label="Remarks" placeholder="Remarks (optional)" className={`${fieldCls} sm:col-span-2`} />
      </div>
      {errors.length > 0 && <ul role="alert" className="space-y-1 text-xs text-red-700 dark:text-red-300">{errors.map((er, i) => <li key={i} className="flex gap-1.5"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />{er}</li>)}</ul>}
      {done && <p role="status" className="flex items-start gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200"><CheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{done}</p>}
      <div className="flex justify-end"><button type="submit" disabled={sending || hasLogin === false} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60">{sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Pass to {place}</button></div>
    </form>
  );
}
