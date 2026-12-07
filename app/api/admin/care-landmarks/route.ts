import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth';
import { suggestLandmark } from '@/lib/care/landmarks';
import { fillCareLandmarks } from '@/lib/storeRepo';

export const dynamic = 'force-dynamic';

const FIELDS = { posCode: true, storeName: true, city: true, address: true, pincode: true, landmark: true, latitude: true, longitude: true, category: true } as const;

/** Admin: Care centres without a landmark, each with a suggestion where a reliable one exists. Changes nothing. */
export async function GET(request: NextRequest) {
  const auth = await requireRole(request, 'ADMIN');
  if (!auth.ok) return auth.response;
  try {
    const all = await prisma.store.findMany({ select: FIELDS, orderBy: [{ city: 'asc' }, { posCode: 'asc' }] });
    const retail = all.filter((s) => s.category === 'Retail');
    const care = all.filter((s) => s.category === 'Care');
    const missing = care.filter((c) => !c.landmark?.trim());
    return NextResponse.json({
      total: care.length,
      haveLandmark: care.length - missing.length,
      rows: missing.map((c) => ({ posCode: c.posCode, storeName: c.storeName, city: c.city, address: c.address, suggestion: suggestLandmark(c, retail) })),
    });
  } catch (error) {
    console.error('GET /api/admin/care-landmarks error:', (error as Error)?.message);
    return NextResponse.json({ error: 'The suggestions could not be loaded.' }, { status: 500 });
  }
}

/** Admin: save the approved landmarks. Body: { items: [{ posCode, landmark }] }. */
export async function POST(request: NextRequest) {
  const auth = await requireRole(request, 'ADMIN');
  if (!auth.ok) return auth.response;
  try {
    const body = await request.json().catch(() => ({}));
    const items: { posCode: string; landmark: string }[] = (Array.isArray(body?.items) ? body.items : [])
      .map((i: { posCode?: unknown; landmark?: unknown }) => ({ posCode: String(i?.posCode ?? '').trim(), landmark: String(i?.landmark ?? '').replace(/\s+/g, ' ').trim().slice(0, 150) }))
      .filter((i: { posCode: string; landmark: string }) => i.posCode && i.landmark)
      .slice(0, 300);
    if (items.length === 0) return NextResponse.json({ error: 'Choose at least one landmark to save.' }, { status: 400 });
    return NextResponse.json({ updated: await fillCareLandmarks(items) });
  } catch (error) {
    console.error('POST /api/admin/care-landmarks error:', (error as Error)?.message);
    return NextResponse.json({ error: 'The landmarks could not be saved.' }, { status: 500 });
  }
}
