import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { forgetUser, hashPassword, requireRole } from '@/lib/auth';
import { forgetStoreAccount } from '@/lib/storeLeads/server';
import { Role } from '@/lib/access';
import { parseRole, validateName, validatePassword, wouldRemoveLastAdmin } from '@/lib/userRules';
import { tableMissing } from '@/lib/storeLeads/server';
import { CARE_MISSING_MSG, centreOfUser, findActiveCentre } from '@/lib/care/server';

export const dynamic = 'force-dynamic';

/**
 * Body: any of { name, role, active, password }, and for a Service user { centrePosCode, isManager }.
 * Changing role, status, password or centre also signs that person out of all their sessions.
 * Disabling keeps the account; use DELETE below to remove it for good.
 */
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(request, 'ADMIN');
  if (!auth.ok) return auth.response;

  try {
    const target = await prisma.user.findUnique({ where: { id: params.id } });
    if (!target) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const data: { name?: string; role?: Role; active?: boolean; passwordHash?: string; tokenVersion?: { increment: number } } = {};
    let revokeSessions = false;

    if (body.name !== undefined) {
      const name = String(body.name).replace(/\s+/g, ' ').trim();
      const problem = validateName(name);
      if (problem) return NextResponse.json({ error: problem }, { status: 400 });
      data.name = name;
    }

    let newRole: Role | undefined;
    if (body.role !== undefined && !(target.role === 'STORE' && body.role === 'STORE')) {
      const role = parseRole(body.role);
      if (!role) return NextResponse.json({ error: 'Choose a valid role.' }, { status: 400 });
      if (target.role === 'STORE') return NextResponse.json({ error: 'A store login keeps its role. Create a normal user instead.' }, { status: 400 });
      if (role !== target.role) {
        newRole = role;
        data.role = role;
        revokeSessions = true;
      }
    }

    let newActive: boolean | undefined;
    if (body.active !== undefined) {
      if (typeof body.active !== 'boolean') return NextResponse.json({ error: 'active must be true or false' }, { status: 400 });
      if (body.active !== target.active) {
        newActive = body.active;
        data.active = body.active;
        revokeSessions = true;
      }
    }

    if (body.password !== undefined) {
      const problem = validatePassword(String(body.password));
      if (problem) return NextResponse.json({ error: problem }, { status: 400 });
      data.passwordHash = await hashPassword(String(body.password));
      revokeSessions = true;
    }

    // The Service Centre link. It is only read or written when a Service user is involved.
    const effectiveRole = newRole ?? (target.role as Role);
    let centreWrite: { posCode: string; centreName: string; isManager: boolean } | null = null;
    let centreRemove = false;
    if (effectiveRole === 'SERVICE' && (newRole || body.centrePosCode !== undefined || body.isManager !== undefined)) {
      const current = await centreOfUser(target.id);
      const code = body.centrePosCode !== undefined ? String(body.centrePosCode).trim() : current?.posCode ?? '';
      if (!code) return NextResponse.json({ error: 'Choose the Service Centre this person works at.' }, { status: 400 });
      const isManager = typeof body.isManager === 'boolean' ? body.isManager : current?.isManager ?? false;
      const moved = code !== current?.posCode;
      if (moved || isManager !== current?.isManager) {
        const centre = moved ? await findActiveCentre(code) : { posCode: current!.posCode, storeName: current!.centreName };
        if (!centre) return NextResponse.json({ error: 'That Service Centre was not found or is not active.' }, { status: 400 });
        centreWrite = { posCode: centre.posCode, centreName: centre.storeName, isManager };
        if (moved) revokeSessions = true;
      }
    } else if (newRole && target.role === 'SERVICE') {
      centreRemove = true;
    }

    if (Object.keys(data).length === 0 && !centreWrite) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });

    // Safety rails against locking everyone out.
    if (target.id === auth.user.id && ((newRole !== undefined && newRole !== 'ADMIN') || newActive === false)) {
      return NextResponse.json({ error: 'You can’t remove your own admin access or disable your own account.' }, { status: 400 });
    }
    const targetRole = target.role as Role;
    const otherActiveAdmins = await prisma.user.count({ where: { role: 'ADMIN', active: true, NOT: { id: target.id } } });
    if (wouldRemoveLastAdmin({ role: targetRole, active: target.active }, { role: newRole, active: newActive }, otherActiveAdmins)) {
      return NextResponse.json({ error: 'There must always be at least one active admin.' }, { status: 400 });
    }

    if (revokeSessions) data.tokenVersion = { increment: 1 };
    const user = await prisma.user.update({
      where: { id: target.id },
      data: {
        ...data,
        ...(centreWrite ? { careAccount: { upsert: { create: centreWrite, update: centreWrite } } } : {}),
      },
      select: { id: true, username: true, name: true, role: true, active: true },
    });
    if (centreRemove) await prisma.careAccount.deleteMany({ where: { userId: target.id } }).catch((e) => { if (!tableMissing(e)) throw e; });
    forgetUser(target.id);
    return NextResponse.json({ success: true, user, signedOut: revokeSessions });
  } catch (error) {
    if (tableMissing(error)) return NextResponse.json({ error: CARE_MISSING_MSG }, { status: 503 });
    console.error('PATCH /api/admin/users/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update the user' }, { status: 500 });
  }
}

/**
 * Permanently removes a user (admin only). Safety rails: you can't delete yourself, and the last active admin
 * can't be deleted. Their leads stay in history (each lead keeps a copy of the person's name) and their login
 * sessions stay in the monitoring history under the same username, but are detached from the deleted account.
 */
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireRole(request, 'ADMIN');
  if (!auth.ok) return auth.response;

  try {
    const target = await prisma.user.findUnique({ where: { id: params.id } });
    if (!target) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    if (target.id === auth.user.id) {
      return NextResponse.json({ error: 'You can’t delete your own account.' }, { status: 400 });
    }
    const otherActiveAdmins = await prisma.user.count({ where: { role: 'ADMIN', active: true, NOT: { id: target.id } } });
    if (wouldRemoveLastAdmin({ role: target.role as Role, active: target.active }, { active: false }, otherActiveAdmins)) {
      return NextResponse.json({ error: 'There must always be at least one active admin.' }, { status: 400 });
    }

    await prisma.$transaction([
      // Sessions would be deleted with the user; keep them for the audit trail instead.
      prisma.userSession.updateMany({ where: { userId: target.id, status: 'ACTIVE' }, data: { status: 'REVOKED', endedAt: new Date() } }),
      prisma.userSession.updateMany({ where: { userId: target.id }, data: { userId: null } }),
      prisma.user.delete({ where: { id: target.id } }),
    ]);
    forgetUser(target.id);
    forgetStoreAccount(target.id);
    return NextResponse.json({ success: true, deleted: { username: target.username, name: target.name } });
  } catch (error) {
    console.error('DELETE /api/admin/users/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete the user' }, { status: 500 });
  }
}
