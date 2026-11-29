import { AuthUser } from '@/types';
import prisma from './prisma';

export interface AuditLogOptions {
  user?: AuthUser | null;
  action: string;
  entity: string;
  entityId?: string;
  previousValue?: unknown;
  newValue?: unknown;
  ipAddress?: string;
  userAgent?: string;
}

export async function createAuditLog({
  user,
  action,
  entity,
  entityId,
  previousValue,
  newValue,
  ipAddress,
  userAgent,
}: AuditLogOptions) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: user?.id || null,
        userEmail: user?.email || null,
        role: user?.role || 'SYSTEM',
        action,
        entity,
        entityId: entityId || null,
        previousValue: previousValue ? JSON.stringify(previousValue) : null,
        newValue: newValue ? JSON.stringify(newValue) : null,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      },
    });
  } catch (err) {
    console.error('Failed to create audit log:', err);
    // Audit logging shouldn't crash primary user operation
  }
}
