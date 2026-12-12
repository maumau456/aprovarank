import type { ExtractedField, StructuredNoticeExtraction, UserRole } from '../types/domain.ts';

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  visitor: 0,
  candidate: 1,
  reviewer: 2,
  admin: 3,
  superadmin: 4,
};

export const hasRoleAtLeast = (role: UserRole | undefined, minimum: UserRole): boolean => {
  if (!role) return false;
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[minimum];
};

export const canAccessAdminPanel = (role: UserRole | undefined): boolean =>
  hasRoleAtLeast(role, 'reviewer');

export const canManageCatalog = (role: UserRole | undefined): boolean =>
  hasRoleAtLeast(role, 'admin');

export const canReviewExtractions = (role: UserRole | undefined): boolean =>
  hasRoleAtLeast(role, 'reviewer');

export const canManageUsers = (role: UserRole | undefined): boolean =>
  hasRoleAtLeast(role, 'superadmin');

export const isSafeHttpUrl = (value: string | null | undefined): boolean => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const slugify = (input: string): string =>
  input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);

export interface ScoreCalculationInput {
  officialAnswers: Record<string, string>;
  candidateAnswers: Record<string, string>;
  questionWeights?: Record<string, number>;
  wrongAnswerPenalty?: number;
}

export interface ScoreCalculationResult {
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  annulledCount: number;
  rawScore: number;
  weightedScore: number;
}

/**
 * Calcula a pontuação estimada a partir das marcações informadas pelo candidato
 * comparadas ao gabarito cadastrado. Resultado sempre identificado como
 * "calculada_candidato" (não substitui nota oficial publicada).
 */
export const calculateCandidateObjectiveScore = ({
  officialAnswers,
  candidateAnswers,
  questionWeights = {},
  wrongAnswerPenalty = 0,
}: ScoreCalculationInput): ScoreCalculationResult => {
  const keys = Object.keys(officialAnswers);
  let correctCount = 0;
  let wrongCount = 0;
  let blankCount = 0;
  let annulledCount = 0;
  let rawScore = 0;
  let weightedScore = 0;

  for (const qNum of keys) {
    const official = (officialAnswers[qNum] ?? '').trim().toUpperCase();
    const chosen = (candidateAnswers[qNum] ?? '').trim().toUpperCase();
    const weight = Number.isFinite(questionWeights[qNum]) ? questionWeights[qNum] : 1;

    if (official === 'X' || official === 'ANULADA') {
      annulledCount += 1;
      rawScore += 1;
      weightedScore += weight;
      continue;
    }

    if (!chosen || chosen === '-' || chosen === 'BRANCO') {
      blankCount += 1;
      continue;
    }

    if (chosen === official) {
      correctCount += 1;
      rawScore += 1;
      weightedScore += weight;
    } else {
      wrongCount += 1;
      rawScore -= wrongAnswerPenalty;
      weightedScore -= wrongAnswerPenalty * weight;
    }
  }

  return {
    totalQuestions: keys.length,
    correctCount,
    wrongCount,
    blankCount,
    annulledCount,
    rawScore: Math.round(rawScore * 100) / 100,
    weightedScore: Math.round(weightedScore * 100) / 100,
  };
};

export const LOW_CONFIDENCE_THRESHOLD = 0.75;

export const summarizeExtractionConfidence = (
  payload: StructuredNoticeExtraction,
): { overallConfidence: number; lowConfidenceCount: number } => {
  const fields: Array<ExtractedField<unknown>> = [
    payload.organization,
    payload.examBoard,
    payload.examTitle,
    payload.noticeNumber,
    payload.sphere,
    payload.registrationPeriod,
    payload.examDate,
    payload.evaluationRules,
    payload.eliminationCriteria,
    payload.tiebreakerCriteria,
  ];

  for (const pos of payload.positions ?? []) {
    fields.push(pos.title, pos.educationLevel, pos.vacancies, pos.salaryBrl, pos.requirements);
  }
  for (const sub of payload.subjects ?? []) {
    fields.push(sub.name, sub.questionCount, sub.weight);
  }
  for (const st of payload.stages ?? []) {
    fields.push(st.name, st.character, st.scheduledDate);
  }
  for (const sc of payload.schedule ?? []) {
    fields.push(sc.event, sc.date);
  }

  const valid = fields.filter((f) => f && typeof f.confidence === 'number');
  if (valid.length === 0) {
    return { overallConfidence: 0, lowConfidenceCount: 0 };
  }

  const sum = valid.reduce((acc, f) => acc + Math.max(0, Math.min(1, f.confidence)), 0);
  const lowConfidenceCount = valid.filter((f) => f.confidence < LOW_CONFIDENCE_THRESHOLD).length;
  return {
    overallConfidence: Math.round((sum / valid.length) * 1000) / 1000,
    lowConfidenceCount,
  };
};
