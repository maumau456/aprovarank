import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../../lib/firebase-admin.ts';
import { db } from '../../db/index.ts';
import { userProfiles, users } from '../../db/schema.ts';
import { hasRoleAtLeast } from '../../domain/rules.ts';
import type { UserRole } from '../../types/domain.ts';

export type DbUser = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser;
}

const BOOTSTRAP_SUPERADMIN_EMAIL = (
  process.env['SUPERADMIN_EMAIL'] || 'mauricio.berlanda11@gmail.com'
)
  .trim()
  .toLowerCase();

export async function getOrCreateDbUser(decoded: DecodedIdToken): Promise<DbUser> {
  const email = (decoded.email ?? `${decoded.uid}@usuario.local`).trim().toLowerCase();
  const fullName = (decoded.name ?? email.split('@')[0] ?? 'Candidato').trim();
  const avatarUrl = decoded.picture ?? null;
  const shouldBeSuperadmin = BOOTSTRAP_SUPERADMIN_EMAIL.length > 0 && email === BOOTSTRAP_SUPERADMIN_EMAIL;

  try {
    const [existingByEmail] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let synced: DbUser;

    if (existingByEmail && existingByEmail.uid !== decoded.uid) {
      const [updated] = await db
        .update(users)
        .set({
          uid: decoded.uid,
          fullName: existingByEmail.fullName || fullName,
          avatarUrl: avatarUrl ?? existingByEmail.avatarUrl,
          role: shouldBeSuperadmin ? 'superadmin' : existingByEmail.role,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail.id))
        .returning();
      synced = updated;
    } else {
      const [upserted] = await db
        .insert(users)
        .values({
          uid: decoded.uid,
          email,
          fullName,
          avatarUrl,
          role: shouldBeSuperadmin ? 'superadmin' : 'candidate',
          lastLoginAt: new Date(),
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email,
            avatarUrl,
            ...(shouldBeSuperadmin ? { role: 'superadmin' as const } : {}),
            lastLoginAt: new Date(),
            updatedAt: new Date(),
          },
        })
        .returning();
      synced = upserted;
    }

    await db
      .insert(userProfiles)
      .values({ userId: synced.id })
      .onConflictDoNothing({ target: userProfiles.userId });

    return synced;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Falha ao sincronizar conta no banco de dados.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação obrigatória. Faça login para continuar.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de autenticação ausente.' });
    return;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Firebase ID token verification failed:', error);
    res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    return;
  }

  try {
    const dbUser = await getOrCreateDbUser(decoded);
    if (!dbUser.isActive) {
      res.status(403).json({ error: 'Sua conta está desativada. Contate a administração.' });
      return;
    }
    req.firebaseUser = decoded;
    req.dbUser = dbUser;
    next();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro interno de autenticação.';
    res.status(500).json({ error: message });
  }
};

export const requireRole = (minimumRole: Exclude<UserRole, 'visitor'>) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const userRole = req.dbUser?.role;
    if (!userRole || !hasRoleAtLeast(userRole, minimumRole)) {
      res.status(403).json({
        error: 'Acesso negado. Seu perfil não possui permissão para esta operação.',
      });
      return;
    }
    next();
  };
};
