export type UserRole = 'visitor' | 'candidate' | 'reviewer' | 'admin' | 'superadmin';
export type Sphere = 'federal' | 'estadual' | 'municipal';
export type ExamStatus =
  | 'previsto'
  | 'edital_publicado'
  | 'inscricoes_abertas'
  | 'inscricoes_encerradas'
  | 'em_andamento'
  | 'aguardando_resultado'
  | 'resultado_publicado'
  | 'homologado'
  | 'suspenso'
  | 'cancelado';

export type EducationLevel =
  | 'fundamental'
  | 'medio'
  | 'tecnico'
  | 'superior'
  | 'pos_graduacao';

export type NoticeType =
  | 'abertura'
  | 'retificacao'
  | 'prorrogacao'
  | 'convocacao'
  | 'gabarito'
  | 'resultado'
  | 'homologacao'
  | 'outro';

export type CompetitionModality =
  | 'ampla_concorrencia'
  | 'pcd'
  | 'ppp'
  | 'indigena'
  | 'quilombola'
  | 'hipossuficiente';

export type TrackingStatus =
  | 'interessado'
  | 'inscrito'
  | 'isencao_solicitada'
  | 'prova_realizada'
  | 'aguardando_resultado'
  | 'aprovado'
  | 'eliminado'
  | 'desistente';

export type ExtractionStatus =
  | 'pending_review'
  | 'approved'
  | 'approved_with_corrections'
  | 'rejected'
  | 'failed';

export type OfficialResultType = 'preliminar' | 'definitivo' | 'homologado';

export interface AuthUser {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: Exclude<UserRole, 'visitor'>;
  isActive: boolean;
  lgpdConsentAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  profile: UserProfile | null;
}

export interface UserProfile {
  id?: string;
  userId?: string;
  phone: string | null;
  state: string | null;
  city: string | null;
  educationLevel: EducationLevel | null;
  targetSphere: Sphere | null;
  targetArea: string | null;
  preferredModality: CompetitionModality | null;
  bio: string | null;
  notifyNewNotices: boolean;
  notifyExamDates: boolean;
  notifyOfficialResults: boolean;
}

export interface Organization {
  id: string;
  name: string;
  acronym: string;
  sphere: Sphere;
  state: string | null;
  city: string | null;
  area: string;
  website: string | null;
  isDemo: boolean;
  createdAt?: string;
}

export interface ExamBoard {
  id: string;
  name: string;
  acronym: string;
  website: string | null;
  description: string | null;
  isDemo: boolean;
  createdAt?: string;
}

export interface ExamSummary {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationAcronym: string;
  examBoardId: string | null;
  examBoardName: string | null;
  examBoardAcronym: string | null;
  title: string;
  slug: string;
  code: string | null;
  sphere: Sphere;
  state: string | null;
  city: string | null;
  area: string;
  educationLevels: string[];
  status: ExamStatus;
  totalVacancies: number;
  minSalaryCents: number;
  maxSalaryCents: number;
  registrationStart: string | null;
  registrationEnd: string | null;
  examDate: string | null;
  officialUrl: string | null;
  summary: string | null;
  isDemo: boolean;
  positionsCount?: number;
  officialResultsCount?: number;
  updatedAt?: string;
}

export interface PositionDetail {
  id: string;
  examId: string;
  code: string | null;
  title: string;
  area: string | null;
  educationLevel: EducationLevel;
  salaryCents: number;
  workloadHours: number;
  registrationFeeCents: number;
  totalVacancies: number;
  immediateVacancies: number;
  reserveVacancies: number;
  workLocation: string | null;
  description: string | null;
  evaluationRules: string[] | null;
  eliminationCriteria: string[] | null;
  tiebreakerCriteria: string[] | null;
  requirements: Array<{
    id: string;
    category: string;
    description: string;
    isMandatory: boolean;
  }>;
  vacancies: Array<{
    id: string;
    modality: CompetitionModality;
    modalityLabel: string;
    immediateCount: number;
    reserveCount: number;
    location: string | null;
  }>;
}

export interface ExamNoticeItem {
  id: string;
  examId: string;
  examTitle?: string;
  title: string;
  noticeNumber: string;
  noticeType: NoticeType;
  version: number;
  parentNoticeId: string | null;
  publishedAt: string | null;
  officialUrl: string | null;
  summary: string | null;
  isPublished: boolean;
  isDemo: boolean;
  createdAt?: string;
  documents?: Array<{
    id: string;
    originalFilename: string;
    fileSizeBytes: number;
    sha256Checksum: string;
    pageCount: number | null;
    createdAt: string;
  }>;
}

export interface ExamDetail extends ExamSummary {
  positions: PositionDetail[];
  notices: ExamNoticeItem[];
  stages: Array<{
    id: string;
    positionId: string | null;
    stageOrder: number;
    name: string;
    stageType: string;
    character: 'eliminatoria' | 'classificatoria' | 'eliminatoria_e_classificatoria';
    scheduledDate: string | null;
    maxScore: number | null;
    minPassingScore: number | null;
    description: string | null;
  }>;
  subjects: Array<{
    id: string;
    positionId: string | null;
    name: string;
    knowledgeArea: string;
    questionCount: number;
    weight: number;
    maxScore: number | null;
    minScore: number | null;
    wrongAnswerPenalty: number;
    syllabus: string | null;
  }>;
  answerKeys: Array<{
    id: string;
    positionId: string | null;
    keyType: 'preliminar' | 'definitivo';
    version: number;
    bookletCode: string | null;
    publishedAt: string | null;
    answers: Record<string, string>;
    sourceUrl: string | null;
    wrongAnswerPenalty: number;
  }>;
  officialResults: Array<{
    id: string;
    positionId: string;
    positionTitle?: string;
    resultStage: string;
    resultType: OfficialResultType;
    version: number;
    publishedAt: string;
    sourceName: string;
    sourceUrl: string;
    tiebreakerRules: string[] | null;
    totalListed: number;
    notes: string | null;
    isDemo: boolean;
    rankings?: Array<{
      id: string;
      modality: CompetitionModality;
      officialPosition: number;
      registrationNumber: string;
      candidateDisplayName: string;
      objectiveScore: number;
      discursiveScore: number | null;
      titlesScore: number | null;
      finalOfficialScore: number;
      situation: string;
    }>;
  }>;
}

export interface CandidateApplicationItem {
  id: string;
  examId: string;
  examTitle: string;
  examStatus: ExamStatus;
  examDate: string | null;
  registrationEnd: string | null;
  examIsDemo: boolean;
  organizationAcronym: string;
  organizationName: string;
  examBoardAcronym: string | null;
  positionId: string;
  positionTitle: string;
  positionCode: string | null;
  salaryCents: number;
  educationLevel: EducationLevel;
  modality: CompetitionModality;
  trackingStatus: TrackingStatus;
  registrationNumber: string | null;
  examCity: string | null;
  notes: string | null;
  trackedAt: string;
  updatedAt: string;
  latestCalculatedScore: {
    id: string;
    rawScore: number;
    weightedScore: number;
    correctCount: number;
    wrongCount: number;
    blankCount: number;
    annulledCount: number;
    answerKeyType: string | null;
    calculatedAt: string;
  } | null;
  officialResultAvailable: boolean;
  officialMatch: {
    officialPosition: number;
    finalOfficialScore: number;
    resultType: OfficialResultType;
    publishedAt: string;
    sourceName: string;
    sourceUrl: string;
    situation: string;
    version: number;
  } | null;
}

export interface ExtractedField<T = string> {
  value: T;
  sourcePage: number | null;
  evidenceExcerpt: string;
  confidence: number;
  noticeVersion: number;
}

export interface StructuredNoticeExtraction {
  organization: ExtractedField<string>;
  examBoard: ExtractedField<string>;
  examTitle: ExtractedField<string>;
  noticeNumber: ExtractedField<string>;
  sphere: ExtractedField<string>;
  registrationPeriod: ExtractedField<string>;
  examDate: ExtractedField<string>;
  positions: Array<{
    title: ExtractedField<string>;
    educationLevel: ExtractedField<string>;
    vacancies: ExtractedField<number>;
    salaryBrl: ExtractedField<string>;
    requirements: ExtractedField<string[]>;
  }>;
  subjects: Array<{
    name: ExtractedField<string>;
    questionCount: ExtractedField<number>;
    weight: ExtractedField<number>;
  }>;
  evaluationRules: ExtractedField<string[]>;
  eliminationCriteria: ExtractedField<string[]>;
  tiebreakerCriteria: ExtractedField<string[]>;
  stages: Array<{
    name: ExtractedField<string>;
    character: ExtractedField<string>;
    scheduledDate: ExtractedField<string>;
  }>;
  schedule: Array<{
    event: ExtractedField<string>;
    date: ExtractedField<string>;
  }>;
}

export interface NoticeExtractionItem {
  id: string;
  examNoticeId: string;
  noticeTitle: string;
  noticeNumber: string;
  examId: string;
  examTitle: string;
  noticeDocumentId: string | null;
  originalFilename: string | null;
  extractedText: string | null;
  noticeVersion: number;
  provider: string;
  modelName: string;
  status: ExtractionStatus;
  structuredPayload: StructuredNoticeExtraction;
  overallConfidence: number;
  lowConfidenceCount: number;
  errorMessage: string | null;
  createdAt: string;
  reviews: Array<{
    id: string;
    decision: 'approved' | 'corrected' | 'rejected';
    comments: string | null;
    reviewerEmail: string | null;
    reviewedAt: string;
  }>;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  visitor: 'Visitante',
  candidate: 'Candidato',
  reviewer: 'Revisor',
  admin: 'Administrador',
  superadmin: 'Superadministrador',
};

export const SPHERE_LABELS: Record<Sphere, string> = {
  federal: 'Federal',
  estadual: 'Estadual',
  municipal: 'Municipal',
};

export const STATUS_LABELS: Record<ExamStatus, string> = {
  previsto: 'Previsto',
  edital_publicado: 'Edital publicado',
  inscricoes_abertas: 'Inscrições abertas',
  inscricoes_encerradas: 'Inscrições encerradas',
  em_andamento: 'Em andamento',
  aguardando_resultado: 'Aguardando resultado oficial',
  resultado_publicado: 'Resultado oficial publicado',
  homologado: 'Homologado',
  suspenso: 'Suspenso',
  cancelado: 'Cancelado',
};

export const EDUCATION_LABELS: Record<EducationLevel, string> = {
  fundamental: 'Ensino fundamental',
  medio: 'Ensino médio',
  tecnico: 'Ensino técnico',
  superior: 'Ensino superior',
  pos_graduacao: 'Pós-graduação',
};

export const NOTICE_TYPE_LABELS: Record<NoticeType, string> = {
  abertura: 'Edital de abertura',
  retificacao: 'Retificação',
  prorrogacao: 'Prorrogação',
  convocacao: 'Convocação',
  gabarito: 'Gabarito',
  resultado: 'Resultado oficial',
  homologacao: 'Homologação',
  outro: 'Comunicado',
};

export const MODALITY_LABELS: Record<CompetitionModality, string> = {
  ampla_concorrencia: 'Ampla concorrência',
  pcd: 'Pessoa com deficiência (PcD)',
  ppp: 'Pessoas pretas e pardas (PPP)',
  indigena: 'Pessoas indígenas',
  quilombola: 'Comunidades quilombolas',
  hipossuficiente: 'Hipossuficiência econômica',
};

export const TRACKING_STATUS_LABELS: Record<TrackingStatus, string> = {
  interessado: 'Interessado',
  inscrito: 'Inscrito',
  isencao_solicitada: 'Isenção solicitada',
  prova_realizada: 'Prova realizada',
  aguardando_resultado: 'Aguardando resultado oficial',
  aprovado: 'Aprovado (oficial)',
  eliminado: 'Eliminado',
  desistente: 'Desistente',
};

export const EXTRACTION_STATUS_LABELS: Record<ExtractionStatus, string> = {
  pending_review: 'Pendente de revisão',
  approved: 'Aprovada',
  approved_with_corrections: 'Aprovada com correções',
  rejected: 'Rejeitada',
  failed: 'Falha na extração',
};

export const BRAZILIAN_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;

export const formatCurrencyBRL = (cents: number | null | undefined): string => {
  if (cents == null || Number.isNaN(cents)) return 'A definir';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
};

export const formatSalaryRange = (minCents: number, maxCents: number): string => {
  if (!minCents && !maxCents) return 'Conforme edital';
  if (!maxCents || minCents === maxCents) return formatCurrencyBRL(minCents || maxCents);
  return `${formatCurrencyBRL(minCents)} a ${formatCurrencyBRL(maxCents)}`;
};

export const formatDateBR = (value: string | null | undefined): string => {
  if (!value) return 'Não definida';
  const normalized = value.length === 10 ? `${value}T12:00:00-03:00` : value;
  const dateObj = new Date(normalized);
  if (Number.isNaN(dateObj.getTime())) return value;
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dateObj);
};

export const formatDateTimeBR = (value: string | null | undefined): string => {
  if (!value) return '—';
  const dateObj = new Date(value);
  if (Number.isNaN(dateObj.getTime())) return value;
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dateObj);
};

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};
