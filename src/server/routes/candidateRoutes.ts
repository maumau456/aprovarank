import { Router } from 'express';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  answerKeys,
  candidateAnswers,
  candidateApplications,
  candidateScores,
  examBoards,
  examNotices,
  exams,
  notifications,
  officialRankings,
  officialResults,
  organizations,
  positions,
  userProfiles,
  users,
} from '../../db/schema.ts';
import { calculateCandidateObjectiveScore } from '../../domain/rules.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();
router.use(requireAuth);

const uuidSchema = z.string().uuid();

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  state: z.string().trim().max(2).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  educationLevel: z
    .enum(['fundamental', 'medio', 'tecnico', 'superior', 'pos_graduacao'])
    .nullable()
    .optional(),
  targetSphere: z.enum(['federal', 'estadual', 'municipal']).nullable().optional(),
  targetArea: z.string().trim().max(120).nullable().optional(),
  preferredModality: z
    .enum(['ampla_concorrencia', 'pcd', 'ppp', 'indigena', 'quilombola', 'hipossuficiente'])
    .nullable()
    .optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  notifyNewNotices: z.boolean().optional(),
  notifyExamDates: z.boolean().optional(),
  notifyOfficialResults: z.boolean().optional(),
});

const createApplicationSchema = z.object({
  examId: z.string().uuid(),
  positionId: z.string().uuid(),
  modality: z
    .enum(['ampla_concorrencia', 'pcd', 'ppp', 'indigena', 'quilombola', 'hipossuficiente'])
    .default('ampla_concorrencia'),
  trackingStatus: z
    .enum([
      'interessado',
      'inscrito',
      'isencao_solicitada',
      'prova_realizada',
      'aguardando_resultado',
      'aprovado',
      'eliminado',
      'desistente',
    ])
    .default('interessado'),
  registrationNumber: z.string().trim().max(80).nullable().optional(),
  examCity: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(1500).nullable().optional(),
});

const updateApplicationSchema = createApplicationSchema
  .pick({
    modality: true,
    trackingStatus: true,
    registrationNumber: true,
    examCity: true,
    notes: true,
  })
  .partial();

const calculateScoreSchema = z.object({
  answerKeyId: z.string().uuid(),
  answers: z.record(z.string().max(10), z.string().max(10)),
  notes: z.string().trim().max(500).optional(),
});

async function loadEnrichedApplications(userId: string) {
  const rows = await db
    .select({
      id: candidateApplications.id,
      examId: candidateApplications.examId,
      examTitle: exams.title,
      examStatus: exams.status,
      examDate: exams.examDate,
      registrationEnd: exams.registrationEnd,
      examIsDemo: exams.isDemo,
      organizationAcronym: organizations.acronym,
      organizationName: organizations.name,
      examBoardAcronym: examBoards.acronym,
      positionId: candidateApplications.positionId,
      positionTitle: positions.title,
      positionCode: positions.code,
      salaryCents: positions.salaryCents,
      educationLevel: positions.educationLevel,
      modality: candidateApplications.modality,
      trackingStatus: candidateApplications.trackingStatus,
      registrationNumber: candidateApplications.registrationNumber,
      examCity: candidateApplications.examCity,
      notes: candidateApplications.notes,
      trackedAt: candidateApplications.trackedAt,
      updatedAt: candidateApplications.updatedAt,
    })
    .from(candidateApplications)
    .innerJoin(exams, eq(candidateApplications.examId, exams.id))
    .innerJoin(organizations, eq(exams.organizationId, organizations.id))
    .leftJoin(examBoards, eq(exams.examBoardId, examBoards.id))
    .innerJoin(positions, eq(candidateApplications.positionId, positions.id))
    .where(eq(candidateApplications.userId, userId))
    .orderBy(desc(candidateApplications.updatedAt));

  if (rows.length === 0) return [];

  const appIds = rows.map((r) => r.id);
  const posIds = Array.from(new Set(rows.map((r) => r.positionId)));

  const [scoreRows, resultRows] = await Promise.all([
    db
      .select()
      .from(candidateScores)
      .where(inArray(candidateScores.applicationId, appIds))
      .orderBy(desc(candidateScores.calculatedAt)),
    db
      .select()
      .from(officialResults)
      .where(inArray(officialResults.positionId, posIds))
      .orderBy(desc(officialResults.version), desc(officialResults.publishedAt)),
  ]);

  const resultIds = resultRows.map((r) => r.id);
  const regNumbers = rows.map((r) => r.registrationNumber?.trim()).filter((v): v is string => Boolean(v));
  const rankingMatches =
    resultIds.length && regNumbers.length
      ? await db
          .select()
          .from(officialRankings)
          .where(
            and(
              inArray(officialRankings.officialResultId, resultIds),
              inArray(officialRankings.registrationNumber, regNumbers),
            ),
          )
      : [];

  return rows.map((row) => {
    const latestCalc = scoreRows.find(
      (s) => s.applicationId === row.id && s.scoreOrigin === 'calculada_candidato',
    );
    const posResults = resultRows.filter((r) => r.positionId === row.positionId);
    const latestResult = posResults[0] ?? null;
    const match =
      latestResult && row.registrationNumber
        ? rankingMatches.find(
            (rk) =>
              rk.officialResultId === latestResult.id &&
              rk.registrationNumber.trim().toLowerCase() ===
                row.registrationNumber!.trim().toLowerCase(),
          )
        : undefined;

    return {
      ...row,
      latestCalculatedScore: latestCalc
        ? {
            id: latestCalc.id,
            rawScore: latestCalc.rawScore,
            weightedScore: latestCalc.weightedScore,
            correctCount: latestCalc.correctCount,
            wrongCount: latestCalc.wrongCount,
            blankCount: latestCalc.blankCount,
            annulledCount: latestCalc.annulledCount,
            answerKeyType: latestCalc.answerKeyType,
            calculatedAt: latestCalc.calculatedAt,
          }
        : null,
      officialResultAvailable: posResults.length > 0,
      officialMatch:
        latestResult && match
          ? {
              officialPosition: match.officialPosition,
              finalOfficialScore: match.finalOfficialScore,
              resultType: latestResult.resultType,
              publishedAt: latestResult.publishedAt,
              sourceName: latestResult.sourceName,
              sourceUrl: latestResult.sourceUrl,
              situation: match.situation,
              version: latestResult.version,
            }
          : null,
    };
  });
}

router.get('/me', async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    res.json({
      user: {
        ...user,
        profile: profile ?? null,
      },
    });
  } catch (error) {
    console.error('Failed to fetch current user:', error);
    res.status(500).json({ error: 'Não foi possível carregar os dados da sua conta.' });
  }
});

router.put('/me/profile', async (req: AuthRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados de perfil inválidos.', details: parsed.error.flatten() });
    return;
  }

  try {
    const user = req.dbUser!;
    const data = parsed.data;

    if (data.fullName !== undefined) {
      await db
        .update(users)
        .set({ fullName: data.fullName, updatedAt: new Date() })
        .where(eq(users.id, user.id));
    }

    const profilePatch = {
      phone: data.phone,
      state: data.state ? data.state.toUpperCase() : data.state,
      city: data.city,
      educationLevel: data.educationLevel,
      targetSphere: data.targetSphere,
      targetArea: data.targetArea,
      preferredModality: data.preferredModality ?? undefined,
      bio: data.bio,
      notifyNewNotices: data.notifyNewNotices,
      notifyExamDates: data.notifyExamDates,
      notifyOfficialResults: data.notifyOfficialResults,
      updatedAt: new Date(),
    };

    const cleaned = Object.fromEntries(
      Object.entries(profilePatch).filter(([, value]) => value !== undefined),
    );

    const [updatedProfile] = await db
      .insert(userProfiles)
      .values({ userId: user.id, ...cleaned })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: cleaned,
      })
      .returning();

    const [updatedUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    res.json({ user: { ...updatedUser, profile: updatedProfile } });
  } catch (error) {
    console.error('Failed to update profile:', error);
    res.status(500).json({ error: 'Não foi possível atualizar seu perfil.' });
  }
});

router.post('/me/lgpd-consent', async (req: AuthRequest, res) => {
  try {
    const [updated] = await db
      .update(users)
      .set({ lgpdConsentAt: new Date(), updatedAt: new Date() })
      .where(eq(users.id, req.dbUser!.id))
      .returning();
    res.json({ lgpdConsentAt: updated.lgpdConsentAt });
  } catch (error) {
    console.error('Failed to save LGPD consent:', error);
    res.status(500).json({ error: 'Erro ao registrar consentimento LGPD.' });
  }
});

router.get('/me/export', async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
    const apps = await loadEnrichedApplications(userId);
    const notifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="aprovarank-meus-dados-lgpd.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      timezone: 'America/Sao_Paulo',
      account: {
        id: req.dbUser!.id,
        email: req.dbUser!.email,
        fullName: req.dbUser!.fullName,
        role: req.dbUser!.role,
        lgpdConsentAt: req.dbUser!.lgpdConsentAt,
        createdAt: req.dbUser!.createdAt,
      },
      profile: profile ?? null,
      applications: apps,
      notifications: notifs,
    });
  } catch (error) {
    console.error('Failed to export LGPD data:', error);
    res.status(500).json({ error: 'Não foi possível exportar seus dados.' });
  }
});

router.get('/me/dashboard', async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const applications = await loadEnrichedApplications(userId);
    const trackedExamIds = Array.from(new Set(applications.map((a) => a.examId)));

    const [openExams, recentNotices, userNotifs] = await Promise.all([
      db
        .select({
          id: exams.id,
          title: exams.title,
          organizationAcronym: organizations.acronym,
          registrationEnd: exams.registrationEnd,
          examDate: exams.examDate,
          totalVacancies: exams.totalVacancies,
          isDemo: exams.isDemo,
        })
        .from(exams)
        .innerJoin(organizations, eq(exams.organizationId, organizations.id))
        .where(eq(exams.status, 'inscricoes_abertas'))
        .orderBy(asc(exams.registrationEnd))
        .limit(5),
      db
        .select({
          id: examNotices.id,
          examId: examNotices.examId,
          examTitle: exams.title,
          title: examNotices.title,
          noticeNumber: examNotices.noticeNumber,
          noticeType: examNotices.noticeType,
          version: examNotices.version,
          publishedAt: examNotices.publishedAt,
          isDemo: examNotices.isDemo,
        })
        .from(examNotices)
        .innerJoin(exams, eq(examNotices.examId, exams.id))
        .where(eq(examNotices.isPublished, true))
        .orderBy(desc(examNotices.publishedAt), desc(examNotices.version))
        .limit(6),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, userId))
        .orderBy(desc(notifications.createdAt))
        .limit(10),
    ]);

    const upcomingDates = applications
      .flatMap((app) => {
        const items: Array<{ label: string; date: string; examId: string; examTitle: string; kind: string }> = [];
        if (app.registrationEnd) {
          items.push({
            label: `Fim das inscrições — ${app.organizationAcronym}`,
            date: app.registrationEnd,
            examId: app.examId,
            examTitle: app.examTitle,
            kind: 'inscricao',
          });
        }
        if (app.examDate) {
          items.push({
            label: `Prova prevista — ${app.organizationAcronym}`,
            date: app.examDate,
            examId: app.examId,
            examTitle: app.examTitle,
            kind: 'prova',
          });
        }
        return items;
      })
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6);

    const waitingResults = applications.filter(
      (a) =>
        (a.examStatus === 'aguardando_resultado' ||
          a.trackingStatus === 'aguardando_resultado' ||
          a.trackingStatus === 'prova_realizada') &&
        !a.officialResultAvailable,
    );

    const correctedScores = applications
      .filter((a) => a.latestCalculatedScore !== null)
      .map((a) => ({
        applicationId: a.id,
        examTitle: a.examTitle,
        positionTitle: a.positionTitle,
        score: a.latestCalculatedScore!,
      }));

    const availableOfficialResults = applications.filter((a) => a.officialResultAvailable);

    res.json({
      metrics: {
        trackedExamsCount: trackedExamIds.length,
        selectedPositionsCount: applications.length,
        openRegistrationsCount: openExams.length,
        waitingResultsCount: waitingResults.length,
        correctedExamsCount: correctedScores.length,
        officialResultsAvailableCount: availableOfficialResults.length,
      },
      upcomingDates,
      openExams,
      waitingResults,
      recentNotices,
      correctedScores,
      availableOfficialResults,
      notifications: userNotifs,
      recentApplications: applications.slice(0, 5),
    });
  } catch (error) {
    console.error('Failed to build candidate dashboard:', error);
    res.status(500).json({ error: 'Não foi possível carregar seu painel.' });
  }
});

router.get('/me/applications', async (req: AuthRequest, res) => {
  try {
    const applications = await loadEnrichedApplications(req.dbUser!.id);
    res.json({ applications });
  } catch (error) {
    console.error('Failed to list candidate applications:', error);
    res.status(500).json({ error: 'Erro ao carregar seus cargos acompanhados.' });
  }
});

router.post('/me/applications', async (req: AuthRequest, res) => {
  const parsed = createApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para acompanhar cargo.' });
    return;
  }

  try {
    const { examId, positionId, modality, trackingStatus, registrationNumber, examCity, notes } =
      parsed.data;

    const [position] = await db
      .select()
      .from(positions)
      .where(and(eq(positions.id, positionId), eq(positions.examId, examId)))
      .limit(1);

    if (!position) {
      res.status(404).json({ error: 'Cargo não encontrado para o concurso informado.' });
      return;
    }

    const [saved] = await db
      .insert(candidateApplications)
      .values({
        userId: req.dbUser!.id,
        examId,
        positionId,
        modality,
        trackingStatus,
        registrationNumber: registrationNumber || null,
        examCity: examCity || null,
        notes: notes || null,
      })
      .onConflictDoUpdate({
        target: [candidateApplications.userId, candidateApplications.positionId],
        set: {
          modality,
          trackingStatus,
          registrationNumber: registrationNumber || null,
          examCity: examCity || null,
          notes: notes || null,
          updatedAt: new Date(),
        },
      })
      .returning();

    res.status(201).json({ application: saved });
  } catch (error) {
    console.error('Failed to save candidate application:', error);
    res.status(500).json({ error: 'Não foi possível salvar o acompanhamento do cargo.' });
  }
});

router.patch('/me/applications/:id', async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }

  const parsed = updateApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dados inválidos para atualização.' });
    return;
  }

  try {
    const patch = Object.fromEntries(
      Object.entries({ ...parsed.data, updatedAt: new Date() }).filter(([, v]) => v !== undefined),
    );
    const [updated] = await db
      .update(candidateApplications)
      .set(patch)
      .where(and(eq(candidateApplications.id, id), eq(candidateApplications.userId, req.dbUser!.id)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Acompanhamento não encontrado.' });
      return;
    }

    res.json({ application: updated });
  } catch (error) {
    console.error('Failed to update application:', error);
    res.status(500).json({ error: 'Erro ao atualizar o acompanhamento.' });
  }
});

router.delete('/me/applications/:id', async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }

  try {
    const deleted = await db
      .delete(candidateApplications)
      .where(and(eq(candidateApplications.id, id), eq(candidateApplications.userId, req.dbUser!.id)))
      .returning({ id: candidateApplications.id });

    if (deleted.length === 0) {
      res.status(404).json({ error: 'Acompanhamento não encontrado.' });
      return;
    }

    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to remove application:', error);
    res.status(500).json({ error: 'Erro ao remover o acompanhamento.' });
  }
});

router.get('/me/answer-keys', async (req: AuthRequest, res) => {
  try {
    const apps = await db
      .select({ examId: candidateApplications.examId, positionId: candidateApplications.positionId })
      .from(candidateApplications)
      .where(eq(candidateApplications.userId, req.dbUser!.id));

    const examIds = Array.from(new Set(apps.map((a) => a.examId)));
    if (examIds.length === 0) {
      res.json({ answerKeys: [] });
      return;
    }

    const keys = await db
      .select()
      .from(answerKeys)
      .where(inArray(answerKeys.examId, examIds))
      .orderBy(desc(answerKeys.version), desc(answerKeys.publishedAt));

    res.json({ answerKeys: keys });
  } catch (error) {
    console.error('Failed to fetch candidate answer keys:', error);
    res.status(500).json({ error: 'Erro ao buscar gabaritos vinculados aos seus concursos.' });
  }
});

router.post('/me/applications/:id/calculate-score', async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }

  const parsed = calculateScoreSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Informe um gabarito válido e suas respostas.' });
    return;
  }

  try {
    const [app] = await db
      .select()
      .from(candidateApplications)
      .where(and(eq(candidateApplications.id, id), eq(candidateApplications.userId, req.dbUser!.id)))
      .limit(1);

    if (!app) {
      res.status(404).json({ error: 'Acompanhamento não encontrado.' });
      return;
    }

    const [key] = await db
      .select()
      .from(answerKeys)
      .where(and(eq(answerKeys.id, parsed.data.answerKeyId), eq(answerKeys.examId, app.examId)))
      .limit(1);

    if (!key) {
      res.status(404).json({ error: 'Gabarito não encontrado para este concurso.' });
      return;
    }

    const officialAnswers = key.answers ?? {};
    const calc = calculateCandidateObjectiveScore({
      officialAnswers,
      candidateAnswers: parsed.data.answers,
      wrongAnswerPenalty: key.wrongAnswerPenalty ?? 0,
    });

    for (const qKey of Object.keys(officialAnswers)) {
      const qNumber = Number(qKey);
      if (!Number.isInteger(qNumber) || qNumber <= 0) continue;
      const official = (officialAnswers[qKey] ?? '').trim().toUpperCase();
      const chosen = (parsed.data.answers[qKey] ?? '').trim().toUpperCase();
      const isBlank = !chosen || chosen === '-' || chosen === 'BRANCO';
      const isCorrect =
        official === 'X' || official === 'ANULADA' ? true : isBlank ? null : chosen === official;

      await db
        .insert(candidateAnswers)
        .values({
          applicationId: app.id,
          answerKeyId: key.id,
          questionNumber: qNumber,
          selectedOption: isBlank ? null : chosen.slice(0, 10),
          isCorrect,
          isBlank,
        })
        .onConflictDoUpdate({
          target: [candidateAnswers.applicationId, candidateAnswers.questionNumber],
          set: {
            answerKeyId: key.id,
            selectedOption: isBlank ? null : chosen.slice(0, 10),
            isCorrect,
            isBlank,
            updatedAt: new Date(),
          },
        });
    }

    const [scoreRow] = await db
      .insert(candidateScores)
      .values({
        applicationId: app.id,
        scoreOrigin: 'calculada_candidato',
        answerKeyType: `${key.keyType} v${key.version}`,
        rawScore: calc.rawScore,
        weightedScore: calc.weightedScore,
        correctCount: calc.correctCount,
        wrongCount: calc.wrongCount,
        blankCount: calc.blankCount,
        annulledCount: calc.annulledCount,
        notes:
          parsed.data.notes ||
          'Nota calculada exclusivamente a partir das marcações informadas pelo candidato.',
      })
      .returning();

    res.status(201).json({ score: scoreRow, summary: calc });
  } catch (error) {
    console.error('Failed to calculate candidate score:', error);
    res.status(500).json({ error: 'Erro ao calcular e salvar sua pontuação.' });
  }
});

router.get('/me/scores', async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: candidateScores.id,
        applicationId: candidateScores.applicationId,
        examId: exams.id,
        examTitle: exams.title,
        examIsDemo: exams.isDemo,
        positionTitle: positions.title,
        scoreOrigin: candidateScores.scoreOrigin,
        answerKeyType: candidateScores.answerKeyType,
        rawScore: candidateScores.rawScore,
        weightedScore: candidateScores.weightedScore,
        correctCount: candidateScores.correctCount,
        wrongCount: candidateScores.wrongCount,
        blankCount: candidateScores.blankCount,
        annulledCount: candidateScores.annulledCount,
        calculatedAt: candidateScores.calculatedAt,
        notes: candidateScores.notes,
      })
      .from(candidateScores)
      .innerJoin(candidateApplications, eq(candidateScores.applicationId, candidateApplications.id))
      .innerJoin(exams, eq(candidateApplications.examId, exams.id))
      .innerJoin(positions, eq(candidateApplications.positionId, positions.id))
      .where(eq(candidateApplications.userId, req.dbUser!.id))
      .orderBy(desc(candidateScores.calculatedAt));

    res.json({ scores: rows });
  } catch (error) {
    console.error('Failed to load candidate scores:', error);
    res.status(500).json({ error: 'Erro ao carregar histórico de notas.' });
  }
});

router.patch('/me/notifications/:id/read', async (req: AuthRequest, res) => {
  const id = req.params['id'] ?? '';
  if (!uuidSchema.safeParse(id).success) {
    res.status(400).json({ error: 'Identificador inválido.' });
    return;
  }

  try {
    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.dbUser!.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to mark notification read:', error);
    res.status(500).json({ error: 'Erro ao atualizar notificação.' });
  }
});

export default router;
