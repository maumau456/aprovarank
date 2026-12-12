import { Router } from 'express';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  answerKeys,
  examBoards,
  examNotices,
  exams,
  examStages,
  noticeDocuments,
  officialRankings,
  officialResults,
  organizations,
  positionRequirements,
  positions,
  subjects,
  vacancies,
} from '../../db/schema.ts';

const router = Router();
const uuidSchema = z.string().uuid();

router.get('/public/overview', async (_req, res) => {
  try {
    const [examStats] = await db
      .select({
        totalExams: sql<number>`count(*)::int`,
        openRegistrations: sql<number>`count(*) filter (where ${exams.status} = 'inscricoes_abertas')::int`,
        totalVacancies: sql<number>`coalesce(sum(${exams.totalVacancies}), 0)::int`,
      })
      .from(exams);

    const [orgStats] = await db
      .select({ totalOrganizations: sql<number>`count(*)::int` })
      .from(organizations);

    const [noticeStats] = await db
      .select({ totalNotices: sql<number>`count(*)::int` })
      .from(examNotices)
      .where(eq(examNotices.isPublished, true));

    const [resultStats] = await db
      .select({ totalOfficialResults: sql<number>`count(*)::int` })
      .from(officialResults);

    const featuredRows = await db
      .select({
        id: exams.id,
        organizationId: exams.organizationId,
        organizationName: organizations.name,
        organizationAcronym: organizations.acronym,
        examBoardId: exams.examBoardId,
        examBoardName: examBoards.name,
        examBoardAcronym: examBoards.acronym,
        title: exams.title,
        slug: exams.slug,
        code: exams.code,
        sphere: exams.sphere,
        state: exams.state,
        city: exams.city,
        area: exams.area,
        educationLevels: exams.educationLevels,
        status: exams.status,
        totalVacancies: exams.totalVacancies,
        minSalaryCents: exams.minSalaryCents,
        maxSalaryCents: exams.maxSalaryCents,
        registrationStart: exams.registrationStart,
        registrationEnd: exams.registrationEnd,
        examDate: exams.examDate,
        officialUrl: exams.officialUrl,
        summary: exams.summary,
        isDemo: exams.isDemo,
        updatedAt: exams.updatedAt,
      })
      .from(exams)
      .innerJoin(organizations, eq(exams.organizationId, organizations.id))
      .leftJoin(examBoards, eq(exams.examBoardId, examBoards.id))
      .orderBy(desc(exams.updatedAt))
      .limit(4);

    const recentNotices = await db
      .select({
        id: examNotices.id,
        examId: examNotices.examId,
        examTitle: exams.title,
        title: examNotices.title,
        noticeNumber: examNotices.noticeNumber,
        noticeType: examNotices.noticeType,
        version: examNotices.version,
        publishedAt: examNotices.publishedAt,
        officialUrl: examNotices.officialUrl,
        isDemo: examNotices.isDemo,
      })
      .from(examNotices)
      .innerJoin(exams, eq(examNotices.examId, exams.id))
      .where(eq(examNotices.isPublished, true))
      .orderBy(desc(examNotices.publishedAt), desc(examNotices.version))
      .limit(5);

    res.json({
      stats: {
        totalExams: examStats?.totalExams ?? 0,
        openRegistrations: examStats?.openRegistrations ?? 0,
        totalVacancies: examStats?.totalVacancies ?? 0,
        totalOrganizations: orgStats?.totalOrganizations ?? 0,
        totalNotices: noticeStats?.totalNotices ?? 0,
        totalOfficialResults: resultStats?.totalOfficialResults ?? 0,
      },
      featuredExams: featuredRows,
      recentNotices,
    });
  } catch (error) {
    console.error('Failed to fetch public overview:', error);
    res.status(500).json({ error: 'Não foi possível carregar o resumo da plataforma.' });
  }
});

router.get('/filters', async (_req, res) => {
  try {
    const [orgList, boardList, areaRows] = await Promise.all([
      db.select().from(organizations).orderBy(asc(organizations.acronym)),
      db.select().from(examBoards).orderBy(asc(examBoards.acronym)),
      db.selectDistinct({ area: exams.area }).from(exams).orderBy(asc(exams.area)),
    ]);

    res.json({
      organizations: orgList,
      examBoards: boardList,
      areas: areaRows.map((r) => r.area).filter(Boolean),
    });
  } catch (error) {
    console.error('Failed to load filter options:', error);
    res.status(500).json({ error: 'Não foi possível carregar as opções de filtro.' });
  }
});

router.get('/exams', async (req, res) => {
  try {
    const q = typeof req.query['q'] === 'string' ? req.query['q'].trim().toLowerCase() : '';
    const sphere = typeof req.query['sphere'] === 'string' ? req.query['sphere'].trim() : '';
    const state = typeof req.query['state'] === 'string' ? req.query['state'].trim().toUpperCase() : '';
    const organizationId = typeof req.query['organizationId'] === 'string' ? req.query['organizationId'].trim() : '';
    const examBoardId = typeof req.query['examBoardId'] === 'string' ? req.query['examBoardId'].trim() : '';
    const educationLevel = typeof req.query['educationLevel'] === 'string' ? req.query['educationLevel'].trim() : '';
    const status = typeof req.query['status'] === 'string' ? req.query['status'].trim() : '';
    const area = typeof req.query['area'] === 'string' ? req.query['area'].trim().toLowerCase() : '';
    const minSalary = typeof req.query['minSalary'] === 'string' ? Number(req.query['minSalary']) : NaN;
    const maxSalary = typeof req.query['maxSalary'] === 'string' ? Number(req.query['maxSalary']) : NaN;

    const allExams = await db
      .select({
        id: exams.id,
        organizationId: exams.organizationId,
        organizationName: organizations.name,
        organizationAcronym: organizations.acronym,
        examBoardId: exams.examBoardId,
        examBoardName: examBoards.name,
        examBoardAcronym: examBoards.acronym,
        title: exams.title,
        slug: exams.slug,
        code: exams.code,
        sphere: exams.sphere,
        state: exams.state,
        city: exams.city,
        area: exams.area,
        educationLevels: exams.educationLevels,
        status: exams.status,
        totalVacancies: exams.totalVacancies,
        minSalaryCents: exams.minSalaryCents,
        maxSalaryCents: exams.maxSalaryCents,
        registrationStart: exams.registrationStart,
        registrationEnd: exams.registrationEnd,
        examDate: exams.examDate,
        officialUrl: exams.officialUrl,
        summary: exams.summary,
        isDemo: exams.isDemo,
        updatedAt: exams.updatedAt,
      })
      .from(exams)
      .innerJoin(organizations, eq(exams.organizationId, organizations.id))
      .leftJoin(examBoards, eq(exams.examBoardId, examBoards.id))
      .orderBy(desc(exams.updatedAt));

    const allPositions = await db
      .select({
        examId: positions.examId,
        title: positions.title,
        educationLevel: positions.educationLevel,
      })
      .from(positions);

    const officialCounts = await db
      .select({
        examId: officialResults.examId,
        cnt: sql<number>`count(*)::int`,
      })
      .from(officialResults)
      .groupBy(officialResults.examId);

    const positionsByExam = new Map<string, Array<{ title: string; educationLevel: string }>>();
    for (const p of allPositions) {
      const list = positionsByExam.get(p.examId) ?? [];
      list.push(p);
      positionsByExam.set(p.examId, list);
    }

    const officialByExam = new Map(officialCounts.map((o) => [o.examId, o.cnt]));

    const filtered = allExams
      .filter((exam) => {
        if (sphere && exam.sphere !== sphere) return false;
        if (state && (exam.state ?? '').toUpperCase() !== state) return false;
        if (organizationId && exam.organizationId !== organizationId) return false;
        if (examBoardId && exam.examBoardId !== examBoardId) return false;
        if (status && exam.status !== status) return false;
        if (area && !exam.area.toLowerCase().includes(area)) return false;

        const examPos = positionsByExam.get(exam.id) ?? [];
        if (educationLevel) {
          const matchesExamLevel = Array.isArray(exam.educationLevels) && exam.educationLevels.includes(educationLevel);
          const matchesPosLevel = examPos.some((p) => p.educationLevel === educationLevel);
          if (!matchesExamLevel && !matchesPosLevel) return false;
        }

        if (Number.isFinite(minSalary) && minSalary > 0) {
          const minCents = minSalary * 100;
          if ((exam.maxSalaryCents || exam.minSalaryCents) < minCents) return false;
        }
        if (Number.isFinite(maxSalary) && maxSalary > 0) {
          const maxCents = maxSalary * 100;
          if (exam.minSalaryCents > maxCents) return false;
        }

        if (q) {
          const inExam =
            exam.title.toLowerCase().includes(q) ||
            exam.organizationName.toLowerCase().includes(q) ||
            exam.organizationAcronym.toLowerCase().includes(q) ||
            (exam.examBoardName ?? '').toLowerCase().includes(q) ||
            (exam.examBoardAcronym ?? '').toLowerCase().includes(q) ||
            exam.area.toLowerCase().includes(q) ||
            (exam.city ?? '').toLowerCase().includes(q) ||
            (exam.code ?? '').toLowerCase().includes(q);
          const inPositions = examPos.some((p) => p.title.toLowerCase().includes(q));
          if (!inExam && !inPositions) return false;
        }

        return true;
      })
      .map((exam) => ({
        ...exam,
        positionsCount: (positionsByExam.get(exam.id) ?? []).length,
        officialResultsCount: officialByExam.get(exam.id) ?? 0,
      }));

    res.json({ exams: filtered });
  } catch (error) {
    console.error('Failed to search exams:', error);
    res.status(500).json({ error: 'Erro ao consultar o catálogo de concursos.' });
  }
});

router.get('/exams/:id', async (req, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador de concurso inválido.' });
    return;
  }

  try {
    const [exam] = await db
      .select({
        id: exams.id,
        organizationId: exams.organizationId,
        organizationName: organizations.name,
        organizationAcronym: organizations.acronym,
        examBoardId: exams.examBoardId,
        examBoardName: examBoards.name,
        examBoardAcronym: examBoards.acronym,
        title: exams.title,
        slug: exams.slug,
        code: exams.code,
        sphere: exams.sphere,
        state: exams.state,
        city: exams.city,
        area: exams.area,
        educationLevels: exams.educationLevels,
        status: exams.status,
        totalVacancies: exams.totalVacancies,
        minSalaryCents: exams.minSalaryCents,
        maxSalaryCents: exams.maxSalaryCents,
        registrationStart: exams.registrationStart,
        registrationEnd: exams.registrationEnd,
        examDate: exams.examDate,
        officialUrl: exams.officialUrl,
        summary: exams.summary,
        isDemo: exams.isDemo,
        updatedAt: exams.updatedAt,
      })
      .from(exams)
      .innerJoin(organizations, eq(exams.organizationId, organizations.id))
      .leftJoin(examBoards, eq(exams.examBoardId, examBoards.id))
      .where(eq(exams.id, id))
      .limit(1);

    if (!exam) {
      res.status(404).json({ error: 'Concurso não encontrado.' });
      return;
    }

    const [posRows, noticeRows, stageRows, subjectRows, keyRows, resultRows] = await Promise.all([
      db.select().from(positions).where(eq(positions.examId, id)).orderBy(asc(positions.code), asc(positions.title)),
      db.select().from(examNotices).where(eq(examNotices.examId, id)).orderBy(desc(examNotices.version), desc(examNotices.publishedAt)),
      db.select().from(examStages).where(eq(examStages.examId, id)).orderBy(asc(examStages.stageOrder)),
      db.select().from(subjects).where(eq(subjects.examId, id)).orderBy(asc(subjects.knowledgeArea), asc(subjects.name)),
      db.select().from(answerKeys).where(eq(answerKeys.examId, id)).orderBy(desc(answerKeys.version), desc(answerKeys.publishedAt)),
      db.select().from(officialResults).where(eq(officialResults.examId, id)).orderBy(desc(officialResults.version), desc(officialResults.publishedAt)),
    ]);

    const positionIds = posRows.map((p) => p.id);
    const noticeIds = noticeRows.map((n) => n.id);
    const resultIds = resultRows.map((r) => r.id);

    const [reqRows, vacRows, docRows, rankingRows] = await Promise.all([
      positionIds.length
        ? db.select().from(positionRequirements).where(inArray(positionRequirements.positionId, positionIds))
        : Promise.resolve([]),
      positionIds.length
        ? db.select().from(vacancies).where(inArray(vacancies.positionId, positionIds))
        : Promise.resolve([]),
      noticeIds.length
        ? db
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
            .where(inArray(noticeDocuments.examNoticeId, noticeIds))
        : Promise.resolve([]),
      resultIds.length
        ? db
            .select()
            .from(officialRankings)
            .where(inArray(officialRankings.officialResultId, resultIds))
            .orderBy(asc(officialRankings.modality), asc(officialRankings.officialPosition))
        : Promise.resolve([]),
    ]);

    const posTitleMap = new Map(posRows.map((p) => [p.id, p.title]));

    res.json({
      exam: {
        ...exam,
        positionsCount: posRows.length,
        officialResultsCount: resultRows.length,
        positions: posRows.map((p) => ({
          ...p,
          requirements: reqRows.filter((r) => r.positionId === p.id),
          vacancies: vacRows.filter((v) => v.positionId === p.id),
        })),
        notices: noticeRows
          .filter((n) => n.isPublished)
          .map((n) => ({
            ...n,
            documents: docRows.filter((d) => d.examNoticeId === n.id),
          })),
        stages: stageRows,
        subjects: subjectRows,
        answerKeys: keyRows,
        officialResults: resultRows.map((r) => ({
          ...r,
          positionTitle: posTitleMap.get(r.positionId) ?? 'Cargo não especificado',
          rankings: rankingRows.filter((rk) => rk.officialResultId === r.id),
        })),
      },
    });
  } catch (error) {
    console.error('Failed to fetch exam detail:', error);
    res.status(500).json({ error: 'Não foi possível carregar os detalhes do concurso.' });
  }
});

router.get('/notices', async (req, res) => {
  try {
    const q = typeof req.query['q'] === 'string' ? req.query['q'].trim().toLowerCase() : '';
    const noticeType = typeof req.query['type'] === 'string' ? req.query['type'].trim() : '';

    const rows = await db
      .select({
        id: examNotices.id,
        examId: examNotices.examId,
        examTitle: exams.title,
        organizationAcronym: organizations.acronym,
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
      .innerJoin(organizations, eq(exams.organizationId, organizations.id))
      .where(eq(examNotices.isPublished, true))
      .orderBy(desc(examNotices.publishedAt), desc(examNotices.version));

    const filtered = rows.filter((row) => {
      if (noticeType && row.noticeType !== noticeType) return false;
      if (q) {
        return (
          row.title.toLowerCase().includes(q) ||
          row.noticeNumber.toLowerCase().includes(q) ||
          row.examTitle.toLowerCase().includes(q) ||
          row.organizationAcronym.toLowerCase().includes(q)
        );
      }
      return true;
    });

    res.json({ notices: filtered });
  } catch (error) {
    console.error('Failed to list public notices:', error);
    res.status(500).json({ error: 'Erro ao consultar os editais publicados.' });
  }
});

export default router;
