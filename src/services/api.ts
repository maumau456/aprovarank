import { authFetch } from '../lib/firebase.ts';
import type {
  AuthUser,
  CandidateApplicationItem,
  CompetitionModality,
  EducationLevel,
  ExamBoard,
  ExamDetail,
  ExamNoticeItem,
  ExamStatus,
  ExamSummary,
  NoticeExtractionItem,
  NoticeType,
  OfficialResultType,
  Organization,
  Sphere,
  TrackingStatus,
  UserRole,
} from '../types/domain.ts';

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Erro inesperado na requisição (HTTP ${res.status}).`;
    throw new Error(message);
  }
  return data as T;
}

export interface ExamSearchFilters {
  q?: string;
  sphere?: string;
  state?: string;
  organizationId?: string;
  examBoardId?: string;
  educationLevel?: string;
  minSalary?: string;
  maxSalary?: string;
  status?: string;
  area?: string;
}

export const publicApi = {
  overview: async () =>
    parseJson<{
      stats: {
        totalExams: number;
        openRegistrations: number;
        totalVacancies: number;
        totalOrganizations: number;
        totalNotices: number;
        totalOfficialResults: number;
      };
      featuredExams: ExamSummary[];
      recentNotices: ExamNoticeItem[];
    }>(await fetch('/api/public/overview')),

  filters: async () =>
    parseJson<{
      organizations: Organization[];
      examBoards: ExamBoard[];
      areas: string[];
    }>(await fetch('/api/filters')),

  exams: async (filters: ExamSearchFilters = {}) => {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(filters)) {
      if (val && String(val).trim()) params.set(key, String(val).trim());
    }
    const qs = params.toString();
    return parseJson<{ exams: ExamSummary[] }>(await fetch(`/api/exams${qs ? `?${qs}` : ''}`));
  },

  examDetail: async (id: string) =>
    parseJson<{ exam: ExamDetail }>(await fetch(`/api/exams/${encodeURIComponent(id)}`)),

  notices: async (q?: string, type?: string) => {
    const params = new URLSearchParams();
    if (q?.trim()) params.set('q', q.trim());
    if (type?.trim()) params.set('type', type.trim());
    const qs = params.toString();
    return parseJson<{ notices: (ExamNoticeItem & { organizationAcronym: string })[] }>(
      await fetch(`/api/notices${qs ? `?${qs}` : ''}`),
    );
  },
};

export interface CandidateDashboardData {
  metrics: {
    trackedExamsCount: number;
    selectedPositionsCount: number;
    openRegistrationsCount: number;
    waitingResultsCount: number;
    correctedExamsCount: number;
    officialResultsAvailableCount: number;
  };
  upcomingDates: Array<{
    label: string;
    date: string;
    examId: string;
    examTitle: string;
    kind: string;
  }>;
  openExams: Array<{
    id: string;
    title: string;
    organizationAcronym: string;
    registrationEnd: string | null;
    examDate: string | null;
    totalVacancies: number;
    isDemo: boolean;
  }>;
  waitingResults: CandidateApplicationItem[];
  recentNotices: ExamNoticeItem[];
  correctedScores: Array<{
    applicationId: string;
    examTitle: string;
    positionTitle: string;
    score: NonNullable<CandidateApplicationItem['latestCalculatedScore']>;
  }>;
  availableOfficialResults: CandidateApplicationItem[];
  notifications: Array<{
    id: string;
    title: string;
    body: string;
    category: string;
    isRead: boolean;
    createdAt: string;
  }>;
  recentApplications: CandidateApplicationItem[];
}

export const candidateApi = {
  me: async () => parseJson<{ user: AuthUser }>(await authFetch('/api/me')),

  updateProfile: async (payload: Record<string, unknown>) =>
    parseJson<{ user: AuthUser }>(
      await authFetch('/api/me/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    ),

  acceptLgpd: async () =>
    parseJson<{ lgpdConsentAt: string }>(
      await authFetch('/api/me/lgpd-consent', { method: 'POST' }),
    ),

  exportLgpdData: async () => {
    const res = await authFetch('/api/me/export');
    if (!res.ok) throw new Error('Não foi possível exportar seus dados.');
    return res.blob();
  },

  dashboard: async () =>
    parseJson<CandidateDashboardData>(await authFetch('/api/me/dashboard')),

  applications: async () =>
    parseJson<{ applications: CandidateApplicationItem[] }>(
      await authFetch('/api/me/applications'),
    ),

  trackPosition: async (payload: {
    examId: string;
    positionId: string;
    modality: CompetitionModality;
    trackingStatus: TrackingStatus;
    registrationNumber?: string | null;
    examCity?: string | null;
    notes?: string | null;
  }) =>
    parseJson<{ application: { id: string } }>(
      await authFetch('/api/me/applications', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  updateApplication: async (
    id: string,
    payload: Partial<{
      modality: CompetitionModality;
      trackingStatus: TrackingStatus;
      registrationNumber: string | null;
      examCity: string | null;
      notes: string | null;
    }>,
  ) =>
    parseJson<{ application: { id: string } }>(
      await authFetch(`/api/me/applications/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    ),

  removeApplication: async (id: string) =>
    parseJson<{ ok: boolean }>(
      await authFetch(`/api/me/applications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    ),

  answerKeys: async () =>
    parseJson<{
      answerKeys: Array<{
        id: string;
        examId: string;
        positionId: string | null;
        keyType: 'preliminar' | 'definitivo';
        version: number;
        bookletCode: string | null;
        publishedAt: string | null;
        answers: Record<string, string>;
        wrongAnswerPenalty: number;
      }>;
    }>(await authFetch('/api/me/answer-keys')),

  calculateScore: async (
    applicationId: string,
    payload: { answerKeyId: string; answers: Record<string, string>; notes?: string },
  ) =>
    parseJson<{
      score: { id: string; rawScore: number; weightedScore: number };
      summary: {
        totalQuestions: number;
        correctCount: number;
        wrongCount: number;
        blankCount: number;
        annulledCount: number;
        rawScore: number;
        weightedScore: number;
      };
    }>(
      await authFetch(`/api/me/applications/${encodeURIComponent(applicationId)}/calculate-score`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  scores: async () =>
    parseJson<{
      scores: Array<{
        id: string;
        applicationId: string;
        examId: string;
        examTitle: string;
        examIsDemo: boolean;
        positionTitle: string;
        scoreOrigin: 'calculada_candidato' | 'oficial_publicada';
        answerKeyType: string | null;
        rawScore: number;
        weightedScore: number;
        correctCount: number;
        wrongCount: number;
        blankCount: number;
        annulledCount: number;
        calculatedAt: string;
        notes: string | null;
      }>;
    }>(await authFetch('/api/me/scores')),

  markNotificationRead: async (id: string) =>
    parseJson<{ ok: boolean }>(
      await authFetch(`/api/me/notifications/${encodeURIComponent(id)}/read`, {
        method: 'PATCH',
      }),
    ),
};

export const adminApi = {
  dashboard: async () =>
    parseJson<{
      counts: {
        exams: number;
        organizations: number;
        examBoards: number;
        positions: number;
        notices: number;
        pendingExtractions: number;
        officialResults: number;
        users: number;
      };
      bySphere: Array<{ sphere: Sphere; count: number; vacancies: number }>;
      byStatus: Array<{ status: ExamStatus; count: number }>;
      recentLogs: Array<{
        id: string;
        actorEmail: string | null;
        actorRole: string | null;
        action: string;
        entityType: string;
        summary: string;
        createdAt: string;
      }>;
    }>(await authFetch('/api/admin/dashboard')),

  organizations: async () =>
    parseJson<{ organizations: Organization[] }>(await authFetch('/api/admin/organizations')),

  createOrganization: async (payload: Omit<Organization, 'id' | 'createdAt'>) =>
    parseJson<{ organization: Organization }>(
      await authFetch('/api/admin/organizations', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  deleteOrganization: async (id: string) =>
    parseJson<{ ok: boolean }>(
      await authFetch(`/api/admin/organizations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    ),

  examBoards: async () =>
    parseJson<{ examBoards: ExamBoard[] }>(await authFetch('/api/admin/exam-boards')),

  createExamBoard: async (payload: Omit<ExamBoard, 'id' | 'createdAt'>) =>
    parseJson<{ examBoard: ExamBoard }>(
      await authFetch('/api/admin/exam-boards', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  deleteExamBoard: async (id: string) =>
    parseJson<{ ok: boolean }>(
      await authFetch(`/api/admin/exam-boards/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    ),

  createExam: async (payload: {
    organizationId: string;
    examBoardId?: string | null;
    title: string;
    code?: string | null;
    sphere: Sphere;
    state?: string | null;
    city?: string | null;
    area: string;
    educationLevels: string[];
    status: ExamStatus;
    totalVacancies: number;
    minSalaryCents: number;
    maxSalaryCents: number;
    registrationStart?: string | null;
    registrationEnd?: string | null;
    examDate?: string | null;
    officialUrl?: string | null;
    summary?: string | null;
    isDemo: boolean;
  }) =>
    parseJson<{ exam: { id: string } }>(
      await authFetch('/api/admin/exams', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  updateExamStatus: async (id: string, status: ExamStatus) =>
    parseJson<{ exam: { id: string; status: ExamStatus } }>(
      await authFetch(`/api/admin/exams/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    ),

  deleteExam: async (id: string) =>
    parseJson<{ ok: boolean }>(
      await authFetch(`/api/admin/exams/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    ),

  positions: async () =>
    parseJson<{
      positions: Array<{
        id: string;
        examId: string;
        examTitle: string;
        code: string | null;
        title: string;
        area: string | null;
        educationLevel: EducationLevel;
        salaryCents: number;
        workloadHours: number;
        totalVacancies: number;
        immediateVacancies: number;
        reserveVacancies: number;
      }>;
    }>(await authFetch('/api/admin/positions')),

  createPosition: async (payload: {
    examId: string;
    code?: string | null;
    title: string;
    area?: string | null;
    educationLevel: EducationLevel;
    salaryCents: number;
    workloadHours: number;
    registrationFeeCents?: number;
    immediateVacancies: number;
    reserveVacancies: number;
    workLocation?: string | null;
    description?: string | null;
    requirementText?: string;
  }) =>
    parseJson<{ position: { id: string } }>(
      await authFetch('/api/admin/positions', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  deletePosition: async (id: string) =>
    parseJson<{ ok: boolean }>(
      await authFetch(`/api/admin/positions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    ),

  notices: async () =>
    parseJson<{ notices: ExamNoticeItem[] }>(await authFetch('/api/admin/notices')),

  createNotice: async (payload: {
    examId: string;
    title: string;
    noticeNumber: string;
    noticeType: NoticeType;
    parentNoticeId?: string | null;
    publishedAt?: string | null;
    officialUrl?: string | null;
    summary?: string | null;
    isPublished?: boolean;
    isDemo?: boolean;
  }) =>
    parseJson<{ notice: ExamNoticeItem }>(
      await authFetch('/api/admin/notices', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  uploadNoticePdf: async (noticeId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return parseJson<{
      document: { id: string; originalFilename: string; sha256Checksum: string };
    }>(
      await authFetch(`/api/admin/notices/${encodeURIComponent(noticeId)}/documents`, {
        method: 'POST',
        body: formData,
      }),
    );
  },

  downloadDocument: async (docId: string, filename: string) => {
    const res = await authFetch(`/api/admin/documents/${encodeURIComponent(docId)}/download`);
    if (!res.ok) throw new Error('Não foi possível abrir o documento.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  extractNotice: async (noticeId: string, payload: { documentId?: string; rawText?: string }) =>
    parseJson<{ extraction: { id: string; overallConfidence: number; lowConfidenceCount: number } }>(
      await authFetch(`/api/admin/notices/${encodeURIComponent(noticeId)}/extract`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  extractions: async () =>
    parseJson<{ extractions: NoticeExtractionItem[] }>(await authFetch('/api/admin/extractions')),

  reviewExtraction: async (
    id: string,
    payload: {
      decision: 'approved' | 'corrected' | 'rejected';
      comments?: string;
      correctedPayload?: unknown;
    },
  ) =>
    parseJson<{ extraction: { id: string; status: string } }>(
      await authFetch(`/api/admin/extractions/${encodeURIComponent(id)}/review`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  examsStructure: async () =>
    parseJson<{
      stages: Array<{
        id: string;
        examId: string;
        examTitle: string;
        stageOrder: number;
        name: string;
        stageType: string;
        character: string;
        scheduledDate: string | null;
        maxScore: number | null;
        minPassingScore: number | null;
      }>;
      subjects: Array<{
        id: string;
        examId: string;
        examTitle: string;
        name: string;
        knowledgeArea: string;
        questionCount: number;
        weight: number;
        wrongAnswerPenalty: number;
      }>;
      answerKeys: Array<{
        id: string;
        examId: string;
        examTitle: string;
        positionId: string | null;
        keyType: 'preliminar' | 'definitivo';
        version: number;
        bookletCode: string | null;
        publishedAt: string | null;
        answers: Record<string, string>;
        sourceUrl: string | null;
        wrongAnswerPenalty: number;
      }>;
    }>(await authFetch('/api/admin/exams-structure')),

  createStage: async (payload: Record<string, unknown>) =>
    parseJson(await authFetch('/api/admin/stages', { method: 'POST', body: JSON.stringify(payload) })),

  createSubject: async (payload: Record<string, unknown>) =>
    parseJson(await authFetch('/api/admin/subjects', { method: 'POST', body: JSON.stringify(payload) })),

  createAnswerKey: async (payload: Record<string, unknown>) =>
    parseJson(await authFetch('/api/admin/answer-keys', { method: 'POST', body: JSON.stringify(payload) })),

  officialResults: async () =>
    parseJson<{
      officialResults: Array<{
        id: string;
        examId: string;
        examTitle: string;
        positionId: string;
        positionTitle: string;
        resultStage: string;
        resultType: OfficialResultType;
        version: number;
        publishedAt: string;
        sourceName: string;
        sourceUrl: string;
        totalListed: number;
        isDemo: boolean;
      }>;
    }>(await authFetch('/api/admin/official-results')),

  importOfficialResult: async (payload: Record<string, unknown>) =>
    parseJson<{ officialResult: { id: string } }>(
      await authFetch('/api/admin/official-results', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),

  users: async () =>
    parseJson<{
      users: Array<{
        id: string;
        email: string;
        fullName: string;
        role: Exclude<UserRole, 'visitor'>;
        isActive: boolean;
        lgpdConsentAt: string | null;
        lastLoginAt: string | null;
        createdAt: string;
      }>;
    }>(await authFetch('/api/admin/users')),

  updateUser: async (id: string, payload: { role?: Exclude<UserRole, 'visitor'>; isActive?: boolean }) =>
    parseJson(
      await authFetch(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    ),

  auditLogs: async () =>
    parseJson<{
      logs: Array<{
        id: string;
        actorEmail: string | null;
        actorRole: string | null;
        action: string;
        entityType: string;
        entityId: string | null;
        summary: string;
        ipAddress: string | null;
        createdAt: string;
      }>;
    }>(await authFetch('/api/admin/audit-logs')),
};
