import type { Request } from 'express';
import { db } from '../../db/index.ts';
import { auditLogs } from '../../db/schema.ts';
import type { DbUser } from '../middleware/auth.ts';

interface AuditInput {
  actor?: DbUser;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  req?: Request;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  try {
    const forwarded = input.req?.headers['x-forwarded-for'];
    const rawIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
        ? forwarded.split(',')[0]
        : input.req?.ip;

    await db.insert(auditLogs).values({
      actorUserId: input.actor?.id ?? null,
      actorEmail: input.actor?.email ?? null,
      actorRole: input.actor?.role ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? null,
      ipAddress: rawIp ? rawIp.trim().slice(0, 64) : null,
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}
