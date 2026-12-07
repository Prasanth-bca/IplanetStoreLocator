'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, BellRing, Home, Inbox, LayoutDashboard, Loader2, Share2 } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useCurrentUser } from '@/lib/useCurrentUser';
import { PeriodPicker, periodLabel, Stat, usePolling } from '@/components/storeLeads/common';
import { todayInIndia } from '@/lib/storeLeads/clientDates';
import { ExecutiveTable } from '@/components/storeLeads/AssignTo';
import type { ExecutiveReport } from '@/lib/storeLeads/assign';

interface Tally { shared: number; received: number; converted: number; pending: number; notInterested: number; conversionPercent: number }
interface Person extends Tally { sharedConverted: number }
interface Data {
  range: { type: string; value: string };
  centre: { posCode: string; centreName: string; isManager: boolean };
  mine: Person;
  centreTotals: Tally;
  waiting: { total: number; over20: number; over40: number };
  executives?: ExecutiveReport | null;
  team: (Person & { userId: string; name: string; active: boolean; isManager: boolean })[] | null;
}

const card = 'space-y-2.5 rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-white/10 dark:bg-pal-card-dark';
const num = 'px-3 py-2 text-right font-mono';

function Numbers({ t, convertedLabel, receivedLabel }: { t: Tally; convertedLabel: string; receivedLabel: string }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
      <Stat label="Shared" value={t.shared} /><Stat label={receivedLabel} value={t.received} /><Stat label={convertedLabel} value={t.converted} tone={t.converted ? 'good' : 'plain'} />
      <Stat label="Pending" value={t.pending} tone={t.pending ? 'warn' : 'plain'} hint="Received and still open" /><Stat label="Not Interested" value={t.notInterested} /><Stat label="Conversion" value={`${t.conversionPercent}%`} tone={t.converted ? 'good' : 'plain'} />
    </div>
  );
}

export default function CareDashboardPage() {
  const { user, loading } = useCurrentUser();
  const today = useMemo(() => todayInIndia(), []);
  const [period, setPeriod] = useState(`month=${today.slice(0, 7)}`);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/care/dashboard?${period}`);
      const b = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(b.error || 'The dashboard could not be loaded.');
      setData(b);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The dashboard could not be loaded.');
    }
  }, [period]);
  useEffect(() => {
    if (user?.role === 'SERVICE') load();
  }, [load, user]);
  usePolling(() => user?.role === 'SERVICE' && load(), 45_000);

  if (!loading && user?.role === 'ADMIN') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-sm text-gray-700 dark:text-gray-200">Service Centre logins use this page. As an admin, open Store and centre leads and choose Service Centres.</p>
        <Link href="/admin/store-leads" className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white">Open leads (admin)</Link>
      </div>
    );
  }

  const w = data?.waiting;
  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 px-4 py-3.5 backdrop-blur dark:border-white/10 dark:bg-pal-bar-dark/90 sm:px-6 lg:px-8 2xl:px-12">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <LayoutDashboard className="h-5 w-5 shrink-0 text-blue-600" />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold leading-tight text-gray-950 dark:text-white">Centre dashboard</h1>
              {data && <p className="truncate text-xs text-gray-500 dark:text-gray-400">{data.centre.centreName} · {data.centre.posCode}{data.centre.isManager ? ' · you are the manager' : ''}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/store-leads" className="inline-flex items-center gap-1.5 rounded-xl bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 hover:text-blue-600 dark:bg-zinc-800 dark:text-gray-200"><Inbox className="h-3.5 w-3.5" /> Received</Link>
            <Link href="/share-lead" className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"><Share2 className="h-3.5 w-3.5" /> Share a lead</Link>
            <Link href="/" aria-label="Home" title="Home" className="rounded-xl bg-gray-100 p-2 text-gray-600 hover:text-blue-600 dark:bg-zinc-800 dark:text-gray-300"><Home className="h-4 w-4" /></Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="w-full space-y-4 px-4 py-6 sm:px-6 lg:px-8 2xl:px-12">
        <PeriodPicker value={period} onChange={setPeriod} today={today} allowAll allowRange />
        {error ? (
          <div role="alert" className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>
        ) : !data ? <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div> : (
          <>
            {w!.total > 0 && (
              <Link href="/store-leads" role="alert" className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold ${w!.over20 ? 'bg-red-600 text-white' : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200'}`}>
                <BellRing className="h-4 w-4 shrink-0" />{w!.total} received lead{w!.total === 1 ? ' is' : 's are'} waiting for a first response{w!.over20 ? ` (${w!.over20} over 20 min, ${w!.over40} over 40 min)` : ''}. Open Received Leads.
              </Link>
            )}
            <section className={card}>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">Your numbers <span className="font-normal text-gray-500">· {periodLabel(data.range)}</span></h2>
              <Numbers t={data.mine} receivedLabel="Received (centre)" convertedLabel="Closed by you" />
              <p className="text-[11px] text-gray-400">Shared is what you sent ({data.mine.sharedConverted} of those converted). Received and pending are your centre’s. Conversion is the leads you closed out of those received.</p>
            </section>
            <section className={card}>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">Your centre</h2>
              <Numbers t={data.centreTotals} receivedLabel="Received" convertedLabel="Converted" />
              <ExecutiveTable report={data.executives} />
            </section>
            {data.team && (
              <section className={card}>
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">Your team</h2>
                <div className="overflow-x-auto rounded-2xl border border-gray-100 dark:border-white/10">
                  <table className="w-full min-w-[620px] text-xs">
                    <thead><tr className="bg-gray-50 text-left text-[10.5px] uppercase tracking-wide text-gray-500 dark:bg-white/5"><th className="px-3 py-2">User</th><th className={num}>Shared</th><th className={num}>Of those, converted</th><th className={num}>Closed by them</th><th className={num}>Personal conversion</th></tr></thead>
                    <tbody>{data.team.map((u) => <tr key={u.userId} className={`border-t border-gray-100 dark:border-white/10 ${u.active ? '' : 'opacity-50'}`}><td className="px-3 py-2 font-semibold">{u.name}{u.isManager && <span className="ml-1.5 text-[10px] font-bold text-blue-600">Manager</span>}{u.active ? '' : ' (disabled)'}</td><td className={num}>{u.shared}</td><td className={num}>{u.sharedConverted}</td><td className={num}>{u.converted}</td><td className={`${num} font-bold`}>{u.conversionPercent}%</td></tr>)}</tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
