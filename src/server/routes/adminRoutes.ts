import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  answerKeys,
  auditLogs,
  examBoards,
  examNotices,
  examQuestions,
  exams,
  examStages,
  noticeDocuments,
  noticeExtractions,
  noticeReviews,
  officialRankings,
  officialResults,
  organizations,
  positionRequirements,
  positions,
  sourceRecords,
  subjects,
  users,
  vacancies,
} from '../../db/schema.ts';
import { isSafeHttpUrl, slugify, summarizeExtractionConfidence } from '../../domain/rules.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { recordAuditLog } from '../db/audit.ts';
import {
  extractNoticeWithGemini,
  GEMINI_NOTICE_MODEL,
  structuredNoticeExtractionSchema,
} from '../services/geminiNoticeService.ts';
import type { StructuredNoticeExtraction } from '../../types/domain.ts';

const router = Router();
router.use(requireAuth);
router.use(requireRole('reviewer'));

const uuidSchema = z.string().uuid();
const safeUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => isSafeHttpUrl(v), { message: 'URL deve iniciar com http:// ou https://' })
  .nullable()
  .optional();

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'notices');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Apenas arquivos PDF são aceitos para upload de editais.'));
    }
  },
});

function ensureUploadRoot(): void {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
}

function resolveConfinedFile(storageKey: string): string | null {
  if (!storageKey || storageKey.startsWith('demo/')) return null;
  const normalized = path.resolve(UPLOAD_ROOT, path.basename(storageKey));
  if (!normalized.startsWith(UPLOAD_ROOT + path.sep)) return null;
  return normalized;
}

// Dashboard administrativo (reviewer+)
router.get('/dashboard', async (_req, res) => {
  try {
    const [examCount] = await db.select({ count: sql<number>`count(*)::int` }).from(exams);
    const [orgCount] = await db.select({ count: sql<number>`count(*)::int` }).from(organizations);
    const [boardCount] = await db.select({ count: sql<number>`count(*)::int` }).from(examBoards);
    const [posCount] = await db.select({ count: sql<number>`count(*)::int` }).from(positions);
    const [noticeCount] = await db.select({ count: sql<number>`count(*)::int` }).from(examNotices);
    const [pendingExtractions] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(noticeExtractions)
      .where(eq(noticeExtractions.status, 'pending_review'));
    const [officialCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(officialResults);
    const [userCount] = await db.select({ count: sql<number>`count(*)::int` }).from(users);

    const bySphere = await db
      .select({
        sphere: exams.sphere,
        count: sql<number>`count(*)::int`,
        vacancies: sql<number>`coalesce(sum(${exams.totalVacancies}), 0)::int`,
      })
      .from(exams)
      .groupBy(exams.sphere);

    const byStatus = await db
      .select({
        status: exams.status,
        count: sql<number>`count(*)::int`,
      })
      .from(exams)
      .groupBy(exams.status);

    const recentLogs = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(8);

    res.json({
      counts: {
        exams: examCount?.count ?? 0,
        organizations: orgCount?.count ?? 0,
        examBoards: boardCount?.count ?? 0,
        positions: posCount?.count ?? 0,
        notices: noticeCount?.count ?? 0,
        pendingExtractions: pendingExtractions?.count ?? 0,
        officialResults: officialCount?.count ?? 0,
        users: userCount?.count ?? 0,
      },
      bySphere,
      byStatus,
      recentLogs,
    });
  } catch (error) {
    console.error('Failed to fetch admin dashboard:', error);
    res.status(500).json({ error: 'Erro ao carregar o painel administrativo.' });
  }
});

// ==================== ÓRGÃOS ====================
const organizationSchema = z.object({
  name: z.string().trim().min(2).max(240),
  acronym: z.string().trim().min(1).max(40),
  sphere: z.enum(['federal', 'estadual', 'municipal']),
  state: z.string().trim().max(2).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  area: z.string().trim().min(2).max(120),
  website: safeUrlSchema,
  isDemo: z.boolean().default(false),
});

router.get('/organizations', async (_req, res) => {
  try {
    const rows = await db.select().from(organizations).orderBy(asc(organizations.acronym));
    res.json({ organizations: rows });
  } catch (error) {
    console.error('Failed to list organizations:', error);
    res.status(500).json({ error: 'Erro ao listar órgãos.' });
  }
});

router.post('/organizations', requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = organizationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para cadastro de órgão.' });
    return;
  }
  try {
    const data = parsed.data;
    const [created] = await db
      .insert(organizations)
      .values({
        name: data.name,
        acronym: data.acronym.toUpperCase(),
        sphere: data.sphere,
        state: data.state ? data.state.toUpperCase() : null,
        city: data.city || null,
        area: data.area,
        website: data.website || null,
        isDemo: data.isDemo,
      })
      .returning();

    await recordAuditLog({
      actor: req.dbUser,
      action: 'organization.create',
      entityType: 'organizations',
      entityId: created.id,
      summary: `Órgão criado: ${created.acronym} — ${created.name}`,
      req,
    });
    res.status(201).json({ organization: created });
  } catch (error) {
    console.error('Failed to create organization:', error);
    res.status(500).json({ error: 'Erro ao criar órgão.' });
  }
});

router.delete('/organizations/:id', requireRole('admin'), async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }
  try {
    const [deleted] = await db.delete(organizations).where(eq(organizations.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Órgão não encontrado.' });
      return;
    }
    await recordAuditLog({
      actor: req.dbUser,
      action: 'organization.delete',
      entityType: 'organizations',
      entityId: id,
      summary: `Órgão removido: ${deleted.acronym}`,
      req,
    });
    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete organization:', error);
    res.status(409).json({ error: 'Não é possível remover um órgão vinculado a concursos cadastrados.' });
  }
});

// ==================== BANCAS ====================
const examBoardSchema = z.object({
  name: z.string().trim().min(2).max(240),
  acronym: z.string().trim().min(1).max(40),
  website: safeUrlSchema,
  description: z.string().trim().max(1000).nullable().optional(),
  isDemo: z.boolean().default(false),
});

router.get('/exam-boards', async (_req, res) => {
  try {
    const rows = await db.select().from(examBoards).orderBy(asc(examBoards.acronym));
    res.json({ examBoards: rows });
  } catch (error) {
    console.error('Failed to list exam boards:', error);
    res.status(500).json({ error: 'Erro ao listar bancas.' });
  }
});

router.post('/exam-boards', requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = examBoardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para cadastro de banca.' });
    return;
  }
  try {
    const [created] = await db
      .insert(examBoards)
      .values({
        name: parsed.data.name,
        acronym: parsed.data.acronym.toUpperCase(),
        website: parsed.data.website || null,
        description: parsed.data.description || null,
        isDemo: parsed.data.isDemo,
      })
      .returning();

    await recordAuditLog({
      actor: req.dbUser,
      action: 'exam_board.create',
      entityType: 'exam_boards',
      entityId: created.id,
      summary: `Banca criada: ${created.acronym} — ${created.name}`,
      req,
    });
    res.status(201).json({ examBoard: created });
  } catch (error) {
    console.error('Failed to create exam board:', error);
    res.status(500).json({ error: 'Erro ao criar banca.' });
  }
});

router.delete('/exam-boards/:id', requireRole('admin'), async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }
  try {
    const [deleted] = await db.delete(examBoards).where(eq(examBoards.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Banca não encontrada.' });
      return;
    }
    await recordAuditLog({
      actor: req.dbUser,
      action: 'exam_board.delete',
      entityType: 'exam_boards',
      entityId: id,
      summary: `Banca removida: ${deleted.acronym}`,
      req,
    });
    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete exam board:', error);
    res.status(500).json({ error: 'Erro ao remover banca.' });
  }
});

// ==================== CONCURSOS ====================
const examSchema = z.object({
  organizationId: z.string().uuid(),
  examBoardId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(4).max(260),
  code: z.string().trim().max(60).nullable().optional(),
  sphere: z.enum(['federal', 'estadual', 'municipal']),
  state: z.string().trim().max(2).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  area: z.string().trim().min(2).max(120),
  educationLevels: z.array(z.string()).default(['superior']),
  status: z.enum([
    'previsto',
    'edital_publicado',
    'inscricoes_abertas',
    'inscricoes_encerradas',
    'em_andamento',
    'aguardando_resultado',
    'resultado_publicado',
    'homologado',
    'suspenso',
    'cancelado',
  ]),
  totalVacancies: z.number().int().min(0).default(0),
  minSalaryCents: z.number().int().min(0).default(0),
  maxSalaryCents: z.number().int().min(0).default(0),
  registrationStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  registrationEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  officialUrl: safeUrlSchema,
  summary: z.string().trim().max(2500).nullable().optional(),
  isDemo: z.boolean().default(false),
});

router.post('/exams', requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = examSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para cadastro do concurso.' });
    return;
  }
  try {
    const d = parsed.data;
    const uniqueSlug = `${slugify(d.title)}-${crypto.randomBytes(3).toString('hex')}`;
    const [created] = await db
      .insert(exams)
      .values({
        organizationId: d.organizationId,
        examBoardId: d.examBoardId || null,
        title: d.title,
        slug: uniqueSlug,
        code: d.code || null,
        sphere: d.sphere,
        state: d.state ? d.state.toUpperCase() : null,
        city: d.city || null,
        area: d.area,
        educationLevels: d.educationLevels,
        status: d.status,
        totalVacancies: d.totalVacancies,
        minSalaryCents: d.minSalaryCents,
        maxSalaryCents: d.maxSalaryCents,
        registrationStart: d.registrationStart || null,
        registrationEnd: d.registrationEnd || null,
        examDate: d.examDate || null,
        officialUrl: d.officialUrl || null,
        summary: d.summary || null,
        isDemo: d.isDemo,
        createdBy: req.dbUser!.id,
      })
      .returning();

    await recordAuditLog({
      actor: req.dbUser,
      action: 'exam.create',
      entityType: 'exams',
      entityId: created.id,
      summary: `Concurso criado: ${created.title}`,
      metadata: { sphere: created.sphere, status: created.status, isDemo: created.isDemo },
      req,
    });
    res.status(201).json({ exam: created });
  } catch (error) {
    console.error('Failed to create exam:', error);
    res.status(500).json({ error: 'Erro ao cadastrar concurso.' });
  }
});

router.patch('/exams/:id/status', requireRole('admin'), async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }
  const parsed = z.object({ status: examSchema.shape.status }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Situação inválida.' });
    return;
  }
  try {
    const [updated] = await db
      .update(exams)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(exams.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Concurso não encontrado.' });
      return;
    }
    await recordAuditLog({
      actor: req.dbUser,
      action: 'exam.update_status',
      entityType: 'exams',
      entityId: id,
      summary: `Situação do concurso "${updated.title}" alterada para ${updated.status}`,
      req,
    });
    res.json({ exam: updated });
  } catch (error) {
    console.error('Failed to update exam status:', error);
    res.status(500).json({ error: 'Erro ao atualizar situação do concurso.' });
  }
});

router.delete('/exams/:id', requireRole('admin'), async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }
  try {
    const [deleted] = await db.delete(exams).where(eq(exams.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Concurso não encontrado.' });
      return;
    }
    await recordAuditLog({
      actor: req.dbUser,
      action: 'exam.delete',
      entityType: 'exams',
      entityId: id,
      summary: `Concurso excluído: ${deleted.title}`,
      req,
    });
    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete exam:', error);
    res.status(500).json({ error: 'Erro ao excluir concurso.' });
  }
});

// ==================== CARGOS ====================
const positionSchema = z.object({
  examId: z.string().uuid(),
  code: z.string().trim().max(40).nullable().optional(),
  title: z.string().trim().min(2).max(220),
  area: z.string().trim().max(120).nullable().optional(),
  educationLevel: z.enum(['fundamental', 'medio', 'tecnico', 'superior', 'pos_graduacao']),
  salaryCents: z.number().int().min(0).default(0),
  workloadHours: z.number().int().min(1).max(60).default(40),
  registrationFeeCents: z.number().int().min(0).default(0),
  immediateVacancies: z.number().int().min(0).default(0),
  reserveVacancies: z.number().int().min(0).default(0),
  workLocation: z.string().trim().max(200).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  requirementText: z.string().trim().max(500).optional(),
});

router.get('/positions', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: positions.id,
        examId: positions.examId,
        examTitle: exams.title,
        code: positions.code,
        title: positions.title,
        area: positions.area,
        educationLevel: positions.educationLevel,
        salaryCents: positions.salaryCents,
        workloadHours: positions.workloadHours,
        totalVacancies: positions.totalVacancies,
        immediateVacancies: positions.immediateVacancies,
        reserveVacancies: positions.reserveVacancies,
      })
      .from(positions)
      .innerJoin(exams, eq(positions.examId, exams.id))
      .orderBy(desc(positions.createdAt));
    res.json({ positions: rows });
  } catch (error) {
    console.error('Failed to list positions:', error);
    res.status(500).json({ error: 'Erro ao listar cargos.' });
  }
});

router.post('/positions', requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = positionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para cadastro do cargo.' });
    return;
  }
  try {
    const d = parsed.data;
    const total = d.immediateVacancies + d.reserveVacancies;
    const [created] = await db
      .insert(positions)
      .values({
        examId: d.examId,
        code: d.code || null,
        title: d.title,
        area: d.area || null,
        educationLevel: d.educationLevel,
        salaryCents: d.salaryCents,
        workloadHours: d.workloadHours,
        registrationFeeCents: d.registrationFeeCents,
        immediateVacancies: d.immediateVacancies,
        reserveVacancies: d.reserveVacancies,
        totalVacancies: total,
        workLocation: d.workLocation || null,
        description: d.description || null,
      })
      .returning();

    if (d.requirementText && d.requirementText.length > 2) {
      await db.insert(positionRequirements).values({
        positionId: created.id,
        category: 'Requisito principal',
        description: d.requirementText,
        isMandatory: true,
      });
    }

    if (total > 0) {
      await db.insert(vacancies).values({
        positionId: created.id,
        modality: 'ampla_concorrencia',
        modalityLabel: 'Ampla concorrência',
        immediateCount: d.immediateVacancies,
        reserveCount: d.reserveVacancies,
        location: d.workLocation || null,
      });
    }

    await recordAuditLog({
      actor: req.dbUser,
      action: 'position.create',
      entityType: 'positions',
      entityId: created.id,
      summary: `Cargo criado: ${created.title} (${total} vagas)`,
      req,
    });
    res.status(201).json({ position: created });
  } catch (error) {
    console.error('Failed to create position:', error);
    res.status(500).json({ error: 'Erro ao cadastrar cargo.' });
  }
});

router.delete('/positions/:id', requireRole('admin'), async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }
  try {
    const [deleted] = await db.delete(positions).where(eq(positions.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Cargo não encontrado.' });
      return;
    }
    await recordAuditLog({
      actor: req.dbUser,
      action: 'position.delete',
      entityType: 'positions',
      entityId: id,
      summary: `Cargo removido: ${deleted.title}`,
      req,
    });
    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete position:', error);
    res.status(500).json({ error: 'Erro ao remover cargo.' });
  }
});

// ==================== EDITAIS E DOCUMENTOS ====================
const noticeSchema = z.object({
  examId: z.string().uuid(),
  title: z.string().trim().min(3).max(260),
  noticeNumber: z.string().trim().min(1).max(80),
  noticeType: z.enum([
    'abertura',
    'retificacao',
    'prorrogacao',
    'convocacao',
    'gabarito',
    'resultado',
    'homologacao',
    'outro',
  ]),
  parentNoticeId: z.string().uuid().nullable().optional(),
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  officialUrl: safeUrlSchema,
  summary: z.string().trim().max(2000).nullable().optional(),
  isPublished: z.boolean().default(true),
  isDemo: z.boolean().default(false),
});

router.get('/notices', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: examNotices.id,
        examId: examNotices.examId,
        examTitle: exams.title,
        title: examNotices.title,
        noticeNumber: examNotices.noticeNumber,
        noticeType: examNotices.noticeType,
        version: examNotices.version,
        parentNoticeId: examNotices.parentNoticeId,
        publishedAt: examNotices.publishedAt,
        officialUrl: examNotices.officialUrl,
        summary: examNotices.summary,
        isPublished: examNotices.isPublished,
        isDemo: examNotices.isDemo,
        createdAt: examNotices.createdAt,
      })
      .from(examNotices)
      .innerJoin(exams, eq(examNotices.examId, exams.id))
      .orderBy(desc(examNotices.createdAt));

    const docs = await db
      .select({
        id: noticeDocuments.id,
        examNoticeId: noticeDocuments.examNoticeId,
        originalFilename: noticeDocuments.originalFilename,
        fileSizeBytes: noticeDocuments.fileSizeBytes,
        sha256Checksum: noticeDocuments.sha256Checksum,
        pageCount: noticeDocuments.pageCount,
        createdAt: noticeDocuments.createdAt,
      })
      .from(noticeDocuments)
      .orderBy(desc(noticeDocuments.createdAt));

    res.json({
      notices: rows.map((r) => ({
        ...r,
        documents: docs.filter((d) => d.examNoticeId === r.id),
      })),
    });
  } catch (error) {
    console.error('Failed to list admin notices:', error);
    res.status(500).json({ error: 'Erro ao listar editais.' });
  }
});

router.post('/notices', requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = noticeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para cadastro de edital.' });
    return;
  }
  try {
    const d = parsed.data;
    const [latest] = await db
      .select({ maxVersion: sql<number>`coalesce(max(${examNotices.version}), 0)::int` })
      .from(examNotices)
      .where(eq(examNotices.examId, d.examId));

    const nextVersion = (latest?.maxVersion ?? 0) + 1;

    let sourceRecordId: string | null = null;
    if (d.officialUrl) {
      const [src] = await db
        .insert(sourceRecords)
        .values({
          sourceName: `Edital ${d.noticeNumber}`,
          sourceType: 'edital',
          officialUrl: d.officialUrl,
          publishedAt: d.publishedAt || null,
          createdBy: req.dbUser!.id,
        })
        .returning();
      sourceRecordId = src.id;
    }

    const [created] = await db
      .insert(examNotices)
      .values({
        examId: d.examId,
        title: d.title,
        noticeNumber: d.noticeNumber,
        noticeType: d.noticeType,
        version: nextVersion,
        parentNoticeId: d.parentNoticeId || null,
        publishedAt: d.publishedAt || null,
        officialUrl: d.officialUrl || null,
        sourceRecordId,
        summary: d.summary || null,
        isPublished: d.isPublished,
        isDemo: d.isDemo,
        createdBy: req.dbUser!.id,
      })
      .returning();

    await recordAuditLog({
      actor: req.dbUser,
      action: 'notice.create',
      entityType: 'exam_notices',
      entityId: created.id,
      summary: `Edital v${nextVersion} cadastrado: ${created.title}`,
      req,
    });
    res.status(201).json({ notice: created });
  } catch (error) {
    console.error('Failed to create notice:', error);
    res.status(500).json({ error: 'Erro ao cadastrar edital.' });
  }
});

router.post(
  '/notices/:id/documents',
  requireRole('admin'),
  upload.single('file'),
  async (req: AuthRequest, res) => {
    const noticeId = req.params['id'] ?? '';
    if (!uuidSchema.safeParse(noticeId).success) {
      res.status(400).json({ error: 'Identificador de edital inválido.' });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Envie um arquivo PDF válido no campo "file".' });
      return;
    }

    // Validação de assinatura binária (magic bytes %PDF-)
    if (file.buffer.length < 5 || file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      res.status(400).json({ error: 'O arquivo enviado não possui assinatura válida de documento PDF.' });
      return;
    }

    try {
      const [notice] = await db
        .select()
        .from(examNotices)
        .where(eq(examNotices.id, noticeId))
        .limit(1);
      if (!notice) {
        res.status(404).json({ error: 'Edital não encontrado.' });
        return;
      }

      ensureUploadRoot();
      const storageKey = `${crypto.randomUUID()}.pdf`;
      const targetPath = resolveConfinedFile(storageKey);
      if (!targetPath) {
        res.status(500).json({ error: 'Falha ao preparar caminho de armazenamento seguro.' });
        return;
      }

      fs.writeFileSync(targetPath, file.buffer);
      const checksum = crypto.createHash('sha256').update(file.buffer).digest('hex');

      const safeFilename = path.basename(file.originalname).slice(0, 220);
      const [doc] = await db
        .insert(noticeDocuments)
        .values({
          examNoticeId: notice.id,
          originalFilename: safeFilename,
          storageKey,
          mimeType: 'application/pdf',
          fileSizeBytes: file.size,
          sha256Checksum: checksum,
          uploadedBy: req.dbUser!.id,
        })
        .returning();

      await recordAuditLog({
        actor: req.dbUser,
        action: 'notice_document.upload',
        entityType: 'notice_documents',
        entityId: doc.id,
        summary: `PDF anexado ao edital v${notice.version}: ${safeFilename} (${checksum.slice(0, 12)})`,
        req,
      });

      res.status(201).json({ document: doc });
    } catch (error) {
      console.error('Failed to upload notice PDF:', error);
      res.status(500).json({ error: 'Erro ao salvar o arquivo PDF do edital.' });
    }
  },
);

router.get('/documents/:id/download', async (req, res) => {
  const docId = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(docId).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }
  try {
    const [doc] = await db
      .select()
      .from(noticeDocuments)
      .where(eq(noticeDocuments.id, docId))
      .limit(1);
    if (!doc) {
      res.status(404).json({ error: 'Documento não encontrado.' });
      return;
    }

    const confined = resolveConfinedFile(doc.storageKey);
    if (!confined || !fs.existsSync(confined)) {
      if (doc.extractedText) {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Disposition', `inline; filename="${path.basename(doc.originalFilename)}"`);
        res.send(doc.extractedText);
        return;
      }
      res.status(404).json({ error: 'Arquivo binário não encontrado no armazenamento.' });
      return;
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${path.basename(doc.originalFilename)}"`);
    fs.createReadStream(confined).pipe(res);
  } catch (error) {
    console.error('Failed to download document:', error);
    res.status(500).json({ error: 'Erro ao recuperar o documento.' });
  }
});

// ==================== EXTRAÇÃO COM GEMINI IA & REVISÃO ====================
router.post('/notices/:id/extract', requireRole('admin'), async (req: AuthRequest, res) => {
  const noticeId = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(noticeId).success) {
    res.status(400).json({ error: 'Identificador de edital inválido.' });
    return;
  }

  const parsed = z
    .object({
      documentId: z.string().uuid().optional(),
      rawText: z.string().max(150000).optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Parâmetros inválidos para processamento com IA.' });
    return;
  }

  try {
    const [notice] = await db
      .select()
      .from(examNotices)
      .where(eq(examNotices.id, noticeId))
      .limit(1);
    if (!notice) {
      res.status(404).json({ error: 'Edital não encontrado.' });
      return;
    }

    let pdfBase64: string | undefined;
    let rawText = parsed.data.rawText?.trim();
    let docId: string | null = parsed.data.documentId ?? null;

    if (docId) {
      const [doc] = await db
        .select()
        .from(noticeDocuments)
        .where(eq(noticeDocuments.id, docId))
        .limit(1);
      if (!doc) {
        res.status(404).json({ error: 'Documento PDF informado não foi encontrado.' });
        return;
      }
      const confined = resolveConfinedFile(doc.storageKey);
      if (confined && fs.existsSync(confined)) {
        pdfBase64 = fs.readFileSync(confined).toString('base64');
      } else if (doc.extractedText) {
        rawText = doc.extractedText;
      }
    }

    const result = await extractNoticeWithGemini({
      noticeVersion: notice.version,
      pdfBase64,
      rawText,
    });

    // Se texto foi colado diretamente, persiste referência em notice_documents
    if (!docId && rawText) {
      const checksum = crypto.createHash('sha256').update(rawText, 'utf8').digest('hex');
      const [textDoc] = await db
        .insert(noticeDocuments)
        .values({
          examNoticeId: notice.id,
          originalFilename: `texto-edital-v${notice.version}.txt`,
          storageKey: `demo/inline-${checksum.slice(0, 12)}.txt`,
          mimeType: 'text/plain',
          fileSizeBytes: Buffer.byteLength(rawText, 'utf8'),
          sha256Checksum: checksum,
          extractedText: rawText,
          uploadedBy: req.dbUser!.id,
        })
        .returning();
      docId = textDoc.id;
    }

    // IMPORTANTE: sempre salva como pending_review — nunca publica automaticamente!
    const [saved] = await db
      .insert(noticeExtractions)
      .values({
        examNoticeId: notice.id,
        noticeDocumentId: docId,
        noticeVersion: notice.version,
        provider: 'gemini',
        modelName: result.modelName || GEMINI_NOTICE_MODEL,
        status: 'pending_review',
        rawPayload: { text: result.rawTextResponse },
        structuredPayload: result.structured,
        overallConfidence: result.overallConfidence,
        lowConfidenceCount: result.lowConfidenceCount,
        createdBy: req.dbUser!.id,
      })
      .returning();

    await recordAuditLog({
      actor: req.dbUser,
      action: 'notice_extraction.run',
      entityType: 'notice_extractions',
      entityId: saved.id,
      summary: `Extração por IA executada para edital "${notice.title}" v${notice.version} (confiança média ${Math.round(result.overallConfidence * 100)}%, pendente de revisão).`,
      metadata: {
        model: saved.modelName,
        lowConfidenceCount: saved.lowConfidenceCount,
      },
      req,
    });

    res.status(201).json({ extraction: saved });
  } catch (error) {
    console.error('Gemini notice extraction failed:', error);
    const message =
      error instanceof Error
        ? error.message
        : 'Falha ao processar o edital com a API Gemini.';
    res.status(502).json({ error: message });
  }
});

router.get('/extractions', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: noticeExtractions.id,
        examNoticeId: noticeExtractions.examNoticeId,
        noticeTitle: examNotices.title,
        noticeNumber: examNotices.noticeNumber,
        examId: exams.id,
        examTitle: exams.title,
        noticeDocumentId: noticeExtractions.noticeDocumentId,
        originalFilename: noticeDocuments.originalFilename,
        extractedText: noticeDocuments.extractedText,
        noticeVersion: noticeExtractions.noticeVersion,
        provider: noticeExtractions.provider,
        modelName: noticeExtractions.modelName,
        status: noticeExtractions.status,
        structuredPayload: noticeExtractions.structuredPayload,
        overallConfidence: noticeExtractions.overallConfidence,
        lowConfidenceCount: noticeExtractions.lowConfidenceCount,
        errorMessage: noticeExtractions.errorMessage,
        createdAt: noticeExtractions.createdAt,
      })
      .from(noticeExtractions)
      .innerJoin(examNotices, eq(noticeExtractions.examNoticeId, examNotices.id))
      .innerJoin(exams, eq(examNotices.examId, exams.id))
      .leftJoin(noticeDocuments, eq(noticeExtractions.noticeDocumentId, noticeDocuments.id))
      .orderBy(desc(noticeExtractions.createdAt));

    const ids = rows.map((r) => r.id);
    const reviewRows = ids.length
      ? await db
          .select({
            id: noticeReviews.id,
            extractionId: noticeReviews.extractionId,
            decision: noticeReviews.decision,
            comments: noticeReviews.comments,
            reviewerEmail: users.email,
            reviewedAt: noticeReviews.reviewedAt,
          })
          .from(noticeReviews)
          .leftJoin(users, eq(noticeReviews.reviewerId, users.id))
          .where(inArray(noticeReviews.extractionId, ids))
          .orderBy(desc(noticeReviews.reviewedAt))
      : [];

    res.json({
      extractions: rows.map((r) => ({
        ...r,
        reviews: reviewRows.filter((rv) => rv.extractionId === r.id),
      })),
    });
  } catch (error) {
    console.error('Failed to list extractions:', error);
    res.status(500).json({ error: 'Erro ao carregar a fila de revisões.' });
  }
});

router.post('/extractions/:id/review', async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }

  const parsed = z
    .object({
      decision: z.enum(['approved', 'corrected', 'rejected']),
      comments: z.string().trim().max(2000).optional(),
      correctedPayload: z.unknown().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Decisão de revisão inválida.' });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(noticeExtractions)
      .where(eq(noticeExtractions.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Extração não encontrada.' });
      return;
    }

    let nextPayload = existing.structuredPayload as StructuredNoticeExtraction;
    let nextConfidence = existing.overallConfidence;
    let nextLowCount = existing.lowConfidenceCount;

    if (parsed.data.decision === 'corrected' && parsed.data.correctedPayload) {
      const validatedPayload = structuredNoticeExtractionSchema.safeParse(
        parsed.data.correctedPayload,
      );
      if (!validatedPayload.success) {
        res.status(400).json({
          error: 'O JSON corrigido não obedece ao esquema estruturado esperado.',
        });
        return;
      }
      nextPayload = validatedPayload.data as StructuredNoticeExtraction;
      const summary = summarizeExtractionConfidence(nextPayload);
      nextConfidence = summary.overallConfidence;
      nextLowCount = summary.lowConfidenceCount;
    }

    const nextStatus =
      parsed.data.decision === 'approved'
        ? 'approved'
        : parsed.data.decision === 'corrected'
          ? 'approved_with_corrections'
          : 'rejected';

    await db.insert(noticeReviews).values({
      extractionId: existing.id,
      reviewerId: req.dbUser!.id,
      decision: parsed.data.decision,
      correctedPayload: parsed.data.decision === 'corrected' ? nextPayload : null,
      comments: parsed.data.comments || null,
    });

    const [updated] = await db
      .update(noticeExtractions)
      .set({
        status: nextStatus,
        structuredPayload: nextPayload,
        overallConfidence: nextConfidence,
        lowConfidenceCount: nextLowCount,
        updatedAt: new Date(),
      })
      .where(eq(noticeExtractions.id, existing.id))
      .returning();

    await recordAuditLog({
      actor: req.dbUser,
      action: `notice_extraction.${parsed.data.decision}`,
      entityType: 'notice_extractions',
      entityId: existing.id,
      summary: `Revisão registrada (${nextStatus}) na extração ${existing.id.slice(0, 8)}`,
      metadata: { comments: parsed.data.comments ?? null },
      req,
    });

    res.json({ extraction: updated });
  } catch (error) {
    console.error('Failed to record extraction review:', error);
    res.status(500).json({ error: 'Erro ao salvar revisão administrativa.' });
  }
});

// ==================== PROVAS, ETAPAS, DISCIPLINAS E GABARITOS ====================
router.get('/exams-structure', async (_req, res) => {
  try {
    const [stages, subjectRows, keys, questionCounts] = await Promise.all([
      db
        .select({
          id: examStages.id,
          examId: examStages.examId,
          examTitle: exams.title,
          stageOrder: examStages.stageOrder,
          name: examStages.name,
          stageType: examStages.stageType,
          character: examStages.character,
          scheduledDate: examStages.scheduledDate,
          maxScore: examStages.maxScore,
          minPassingScore: examStages.minPassingScore,
        })
        .from(examStages)
        .innerJoin(exams, eq(examStages.examId, exams.id))
        .orderBy(asc(exams.title), asc(examStages.stageOrder)),
      db
        .select({
          id: subjects.id,
          examId: subjects.examId,
          examTitle: exams.title,
          name: subjects.name,
          knowledgeArea: subjects.knowledgeArea,
          questionCount: subjects.questionCount,
          weight: subjects.weight,
          wrongAnswerPenalty: subjects.wrongAnswerPenalty,
        })
        .from(subjects)
        .innerJoin(exams, eq(subjects.examId, exams.id))
        .orderBy(asc(exams.title), asc(subjects.name)),
      db
        .select({
          id: answerKeys.id,
          examId: answerKeys.examId,
          examTitle: exams.title,
          positionId: answerKeys.positionId,
          keyType: answerKeys.keyType,
          version: answerKeys.version,
          bookletCode: answerKeys.bookletCode,
          publishedAt: answerKeys.publishedAt,
          answers: answerKeys.answers,
          sourceUrl: answerKeys.sourceUrl,
          wrongAnswerPenalty: answerKeys.wrongAnswerPenalty,
        })
        .from(answerKeys)
        .innerJoin(exams, eq(answerKeys.examId, exams.id))
        .orderBy(desc(answerKeys.createdAt)),
      db
        .select({
          examId: examQuestions.examId,
          count: sql<number>`count(*)::int`,
        })
        .from(examQuestions)
        .groupBy(examQuestions.examId),
    ]);

    res.json({ stages, subjects: subjectRows, answerKeys: keys, questionCounts });
  } catch (error) {
    console.error('Failed to fetch exams structure:', error);
    res.status(500).json({ error: 'Erro ao carregar estrutura de provas e gabaritos.' });
  }
});

router.post('/stages', requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      examId: z.string().uuid(),
      stageOrder: z.number().int().min(1).max(20).default(1),
      name: z.string().trim().min(2).max(180),
      stageType: z.string().trim().min(2).max(80),
      character: z.enum(['eliminatoria', 'classificatoria', 'eliminatoria_e_classificatoria']),
      scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      maxScore: z.number().nullable().optional(),
      minPassingScore: z.number().nullable().optional(),
      description: z.string().trim().max(1000).nullable().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para etapa.' });
    return;
  }

  try {
    const [created] = await db.insert(examStages).values(parsed.data).returning();
    await recordAuditLog({
      actor: req.dbUser,
      action: 'exam_stage.create',
      entityType: 'exam_stages',
      entityId: created.id,
      summary: `Etapa criada: ${created.name}`,
      req,
    });
    res.status(201).json({ stage: created });
  } catch (error) {
    console.error('Failed to create stage:', error);
    res.status(500).json({ error: 'Erro ao cadastrar etapa.' });
  }
});

router.post('/subjects', requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      examId: z.string().uuid(),
      positionId: z.string().uuid().nullable().optional(),
      name: z.string().trim().min(2).max(180),
      knowledgeArea: z.string().trim().min(2).max(100),
      questionCount: z.number().int().min(0).max(500),
      weight: z.number().min(0).max(20).default(1),
      wrongAnswerPenalty: z.number().min(0).max(5).default(0),
      syllabus: z.string().trim().max(4000).nullable().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para disciplina.' });
    return;
  }

  try {
    const [created] = await db
      .insert(subjects)
      .values({
        ...parsed.data,
        positionId: parsed.data.positionId || null,
        maxScore: parsed.data.questionCount * parsed.data.weight,
      })
      .returning();
    await recordAuditLog({
      actor: req.dbUser,
      action: 'subject.create',
      entityType: 'subjects',
      entityId: created.id,
      summary: `Disciplina criada: ${created.name}`,
      req,
    });
    res.status(201).json({ subject: created });
  } catch (error) {
    console.error('Failed to create subject:', error);
    res.status(500).json({ error: 'Erro ao cadastrar disciplina.' });
  }
});

router.post('/answer-keys', requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      examId: z.string().uuid(),
      positionId: z.string().uuid().nullable().optional(),
      keyType: z.enum(['preliminar', 'definitivo']),
      bookletCode: z.string().trim().min(1).max(40).default('Caderno Único'),
      publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      sourceUrl: safeUrlSchema,
      wrongAnswerPenalty: z.number().min(0).max(5).default(0),
      answers: z.record(z.string().max(10), z.string().trim().min(1).max(10)),
    })
    .safeParse(req.body);

  if (!parsed.success || Object.keys(parsed.data.answers).length === 0) {
    res.status(400).json({ error: 'Informe ao menos uma questão válida no gabarito.' });
    return;
  }

  try {
    const d = parsed.data;
    const [latest] = await db
      .select({ maxV: sql<number>`coalesce(max(${answerKeys.version}), 0)::int` })
      .from(answerKeys)
      .where(eq(answerKeys.examId, d.examId));

    const normalizedAnswers: Record<string, string> = {};
    for (const [k, v] of Object.entries(d.answers)) {
      normalizedAnswers[k.trim()] = v.trim().toUpperCase();
    }

    const [created] = await db
      .insert(answerKeys)
      .values({
        examId: d.examId,
        positionId: d.positionId || null,
        keyType: d.keyType,
        version: (latest?.maxV ?? 0) + 1,
        bookletCode: d.bookletCode,
        publishedAt: d.publishedAt || null,
        sourceUrl: d.sourceUrl || null,
        wrongAnswerPenalty: d.wrongAnswerPenalty,
        answers: normalizedAnswers,
        createdBy: req.dbUser!.id,
      })
      .returning();

    await recordAuditLog({
      actor: req.dbUser,
      action: 'answer_key.create',
      entityType: 'answer_keys',
      entityId: created.id,
      summary: `Gabarito ${created.keyType} v${created.version} salvo (${Object.keys(normalizedAnswers).length} itens)`,
      req,
    });
    res.status(201).json({ answerKey: created });
  } catch (error) {
    console.error('Failed to create answer key:', error);
    res.status(500).json({ error: 'Erro ao cadastrar gabarito.' });
  }
});

// ==================== IMPORTAÇÃO DE RESULTADOS OFICIAIS ====================
const importOfficialResultSchema = z.object({
  examId: z.string().uuid(),
  positionId: z.string().uuid(),
  resultStage: z.string().trim().min(2).max(120),
  resultType: z.enum(['preliminar', 'definitivo', 'homologado']),
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sourceName: z.string().trim().min(3).max(200),
  sourceUrl: z
    .string()
    .trim()
    .refine((v) => isSafeHttpUrl(v) && v.length > 0, {
      message: 'Informe a URL oficial (http:// ou https://).',
    }),
  tiebreakerRules: z.array(z.string().trim().min(1)).default([]),
  notes: z.string().trim().max(1500).nullable().optional(),
  isDemo: z.boolean().default(false),
  entries: z
    .array(
      z.object({
        modality: z
          .enum(['ampla_concorrencia', 'pcd', 'ppp', 'indigena', 'quilombola', 'hipossuficiente'])
          .default('ampla_concorrencia'),
        officialPosition: z.number().int().positive(),
        registrationNumber: z.string().trim().min(1).max(80),
        candidateDisplayName: z.string().trim().min(2).max(200),
        objectiveScore: z.number(),
        discursiveScore: z.number().nullable().optional(),
        titlesScore: z.number().nullable().optional(),
        finalOfficialScore: z.number(),
        situation: z.string().trim().min(1).max(80).default('Classificado'),
      }),
    )
    .min(1)
    .max(5000),
});

router.get('/official-results', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: officialResults.id,
        examId: officialResults.examId,
        examTitle: exams.title,
        positionId: officialResults.positionId,
        positionTitle: positions.title,
        resultStage: officialResults.resultStage,
        resultType: officialResults.resultType,
        version: officialResults.version,
        publishedAt: officialResults.publishedAt,
        sourceName: officialResults.sourceName,
        sourceUrl: officialResults.sourceUrl,
        totalListed: officialResults.totalListed,
        isDemo: officialResults.isDemo,
        createdAt: officialResults.createdAt,
      })
      .from(officialResults)
      .innerJoin(exams, eq(officialResults.examId, exams.id))
      .innerJoin(positions, eq(officialResults.positionId, positions.id))
      .orderBy(desc(officialResults.publishedAt), desc(officialResults.version));
    res.json({ officialResults: rows });
  } catch (error) {
    console.error('Failed to list official results:', error);
    res.status(500).json({ error: 'Erro ao listar resultados oficiais importados.' });
  }
});

router.post('/official-results', requireRole('admin'), async (req: AuthRequest, res) => {
  const parsed = importOfficialResultSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Verifique os campos obrigatórios do resultado oficial (fonte oficial, data e lista de classificados).',
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const d = parsed.data;
    const [latest] = await db
      .select({ maxV: sql<number>`coalesce(max(${officialResults.version}), 0)::int` })
      .from(officialResults)
      .where(eq(officialResults.positionId, d.positionId));

    const nextVersion = (latest?.maxV ?? 0) + 1;

    const [src] = await db
      .insert(sourceRecords)
      .values({
        sourceName: d.sourceName,
        sourceType: 'resultado_oficial',
        officialUrl: d.sourceUrl,
        publishedAt: d.publishedAt,
        createdBy: req.dbUser!.id,
      })
      .returning();

    const [header] = await db
      .insert(officialResults)
      .values({
        examId: d.examId,
        positionId: d.positionId,
        resultStage: d.resultStage,
        resultType: d.resultType,
        version: nextVersion,
        publishedAt: d.publishedAt,
        sourceName: d.sourceName,
        sourceUrl: d.sourceUrl,
        sourceRecordId: src.id,
        tiebreakerRules: d.tiebreakerRules,
        totalListed: d.entries.length,
        notes: d.notes || null,
        isDemo: d.isDemo,
        importedBy: req.dbUser!.id,
      })
      .returning();

    await db.insert(officialRankings).values(
      d.entries.map((entry) => ({
        officialResultId: header.id,
        positionId: d.positionId,
        modality: entry.modality,
        officialPosition: entry.officialPosition,
        registrationNumber: entry.registrationNumber,
        candidateDisplayName: entry.candidateDisplayName,
        objectiveScore: entry.objectiveScore,
        discursiveScore: entry.discursiveScore ?? null,
        titlesScore: entry.titlesScore ?? null,
        finalOfficialScore: entry.finalOfficialScore,
        situation: entry.situation,
      })),
    );

    await db
      .update(exams)
      .set({
        status: d.resultType === 'homologado' ? 'homologado' : 'resultado_publicado',
        updatedAt: new Date(),
      })
      .where(eq(exams.id, d.examId));

    await recordAuditLog({
      actor: req.dbUser,
      action: 'official_result.import',
      entityType: 'official_results',
      entityId: header.id,
      summary: `Resultado oficial (${d.resultType} v${nextVersion}) importado com ${d.entries.length} registros. Fonte: ${d.sourceName}`,
      metadata: { sourceUrl: d.sourceUrl, publishedAt: d.publishedAt, isDemo: d.isDemo },
      req,
    });

    res.status(201).json({ officialResult: header });
  } catch (error) {
    console.error('Failed to import official result:', error);
    res.status(500).json({ error: 'Erro ao importar o resultado oficial.' });
  }
});

// ==================== USUÁRIOS & RBAC (superadmin) ====================
router.get('/users', requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        isActive: users.isActive,
        lgpdConsentAt: users.lgpdConsentAt,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));
    res.json({ users: rows });
  } catch (error) {
    console.error('Failed to list users:', error);
    res.status(500).json({ error: 'Erro ao listar usuários.' });
  }
});

router.patch('/users/:id', requireRole('superadmin'), async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }
  const parsed = z
    .object({
      role: z.enum(['candidate', 'reviewer', 'admin', 'superadmin']).optional(),
      isActive: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para alteração de usuário.' });
    return;
  }

  if (id === req.dbUser!.id && parsed.data.role && parsed.data.role !== 'superadmin') {
    res.status(400).json({ error: 'Não é permitido rebaixar o próprio perfil de superadministrador.' });
    return;
  }

  try {
    const patch = Object.fromEntries(
      Object.entries({ ...parsed.data, updatedAt: new Date() }).filter(([, v]) => v !== undefined),
    );
    const [updated] = await db.update(users).set(patch).where(eq(users.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    await recordAuditLog({
      actor: req.dbUser,
      action: 'user.update_access',
      entityType: 'users',
      entityId: id,
      summary: `Permissões atualizadas para ${updated.email}: perfil ${updated.role}, ativo=${updated.isActive}`,
      req,
    });

    res.json({ user: updated });
  } catch (error) {
    console.error('Failed to update user role:', error);
    res.status(500).json({ error: 'Erro ao atualizar permissões do usuário.' });
  }
});

// ==================== AUDITORIA ====================
router.get('/audit-logs', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(120);
    res.json({ logs: rows });
  } catch (error) {
    console.error('Failed to fetch audit logs:', error);
    res.status(500).json({ error: 'Erro ao consultar logs de auditoria.' });
  }
});

export default router;
