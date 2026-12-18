import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth';
import { DEFAULT_PALETTE, PALETTES } from '@/lib/palettes';

export const dynamic = 'force-dynamic';

const VALID_IDS = new Set(PALETTES.map((p) => p.id));

const CACHE_TTL_MS = 15 * 1000;
let cached: { at: number; palette: string } | null = null;

function safePalette(id: string | null | undefined): string {
  return id && VALID_IDS.has(id) ? id : DEFAULT_PALETTE;
}

/** Public read: every page (including /login) fetches the active global palette chosen by an Admin. */
export async function GET() {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return NextResponse.json({ palette: cached.palette }, { headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const row = await prisma.appSetting.findUnique({
      where: { id: 'default' },
      select: { palette: true },
    });
    const palette = safePalette(row?.palette);
    cached = { at: Date.now(), palette };
    return NextResponse.json({ palette }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('GET /api/theme error:', error);
    return NextResponse.json({ palette: cached?.palette ?? DEFAULT_PALETTE }, { headers: { 'Cache-Control': 'no-store' } });
  }
}

/** Admin only: updates the global colour palette for all users across every login. */
export async function PUT(request: NextRequest) {
  const auth = await requireRole(request, 'ADMIN');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    const palette = typeof body.palette === 'string' ? body.palette.trim() : '';
    if (!VALID_IDS.has(palette)) {
      return NextResponse.json({ error: 'Unknown theme palette.' }, { status: 400 });
    }

    await prisma.appSetting.upsert({
      where: { id: 'default' },
      create: { id: 'default', palette, updatedByName: auth.user.name },
      update: { palette, updatedByName: auth.user.name },
    });

    cached = { at: Date.now(), palette };
    return NextResponse.json({ palette });
  } catch (error) {
    console.error('PUT /api/theme error:', error);
    return NextResponse.json({ error: 'Failed to save theme.' }, { status: 500 });
  }
}
