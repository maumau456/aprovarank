import { relations } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

// Enums
export const userRoleEnum = pgEnum('user_role', [
  'candidate',
  'reviewer',
  'admin',
  'superadmin',
]);

export const sphereEnum = pgEnum('sphere', [
  'federal',
  'estadual',
  'municipal',
]);

export const examStatusEnum = pgEnum('exam_status', [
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
]);

export const educationLevelEnum = pgEnum('education_level', [
  'fundamental',
  'medio',
  'tecnico',
  'superior',
  'pos_graduacao',
]);

export const noticeTypeEnum = pgEnum('notice_type', [
  'abertura',
  'retificacao',
  'prorrogacao',
  'convocacao',
  'gabarito',
  'resultado',
  'homologacao',
  'outro',
]);

export const extractionStatusEnum = pgEnum('extraction_status', [
  'pending_review',
  'approved',
  'approved_with_corrections',
  'rejected',
  'failed',
]);

export const reviewDecisionEnum = pgEnum('review_decision', [
  'approved',
  'corrected',
  'rejected',
]);

export const modalityEnum = pgEnum('competition_modality', [
  'ampla_concorrencia',
  'pcd',
  'ppp',
  'indigena',
  'quilombola',
  'hipossuficiente',
]);

export const stageCharacterEnum = pgEnum('stage_character', [
  'eliminatoria',
  'classificatoria',
  'eliminatoria_e_classificatoria',
]);

export const questionTypeEnum = pgEnum('question_type', [
  'multipla_escolha',
  'certo_errado',
  'discursiva',
]);

export const answerKeyTypeEnum = pgEnum('answer_key_type', [
  'preliminar',
  'definitivo',
]);

export const trackingStatusEnum = pgEnum('tracking_status', [
  'interessado',
  'inscrito',
  'isencao_solicitada',
  'prova_realizada',
  'aguardando_resultado',
  'aprovado',
  'eliminado',
  'desistente',
]);

export const scoreOriginEnum = pgEnum('score_origin', [
  'calculada_candidato',
  'oficial_publicada',
]);

export const officialResultTypeEnum = pgEnum('official_result_type', [
  'preliminar',
  'definitivo',
  'homologado',
]);

// 1. users
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull().default(''),
    avatarUrl: text('avatar_url'),
    role: userRoleEnum('role').notNull().default('candidate'),
    isActive: boolean('is_active').notNull().default(true),
    lgpdConsentAt: timestamp('lgpd_consent_at', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }).defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_users_role').on(table.role),
    index('idx_users_email').on(table.email),
  ],
);

// 2. user_profiles
export const userProfiles = pgTable('user_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  phone: varchar('phone', { length: 30 }),
  state: varchar('state', { length: 2 }),
  city: varchar('city', { length: 120 }),
  educationLevel: educationLevelEnum('education_level'),
  targetSphere: sphereEnum('target_sphere'),
  targetArea: varchar('target_area', { length: 120 }),
  preferredModality: modalityEnum('preferred_modality').default('ampla_concorrencia'),
  bio: text('bio'),
  notifyNewNotices: boolean('notify_new_notices').notNull().default(true),
  notifyExamDates: boolean('notify_exam_dates').notNull().default(true),
  notifyOfficialResults: boolean('notify_official_results').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 3. organizations
export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    acronym: varchar('acronym', { length: 40 }).notNull(),
    sphere: sphereEnum('sphere').notNull(),
    state: varchar('state', { length: 2 }),
    city: varchar('city', { length: 120 }),
    area: varchar('area', { length: 120 }).notNull(),
    website: text('website'),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_organizations_sphere_state').on(table.sphere, table.state),
    index('idx_organizations_acronym').on(table.acronym),
  ],
);

// 4. exam_boards
export const examBoards = pgTable(
  'exam_boards',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    acronym: varchar('acronym', { length: 40 }).notNull(),
    website: text('website'),
    description: text('description'),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_exam_boards_acronym').on(table.acronym)],
);

// 5. source_records (defined before exams/notices/official_results references)
export const sourceRecords = pgTable(
  'source_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceName: text('source_name').notNull(),
    sourceType: varchar('source_type', { length: 60 }).notNull(),
    officialUrl: text('official_url').notNull(),
    publishedAt: date('published_at'),
    capturedAt: timestamp('captured_at', { withTimezone: true }).defaultNow().notNull(),
    checksum: varchar('checksum', { length: 128 }),
    notes: text('notes'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (table) => [index('idx_source_records_type').on(table.sourceType)],
);

// 6. exams
export const exams = pgTable(
  'exams',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    examBoardId: uuid('exam_board_id').references(() => examBoards.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    slug: varchar('slug', { length: 180 }).notNull().unique(),
    code: varchar('code', { length: 60 }),
    sphere: sphereEnum('sphere').notNull(),
    state: varchar('state', { length: 2 }),
    city: varchar('city', { length: 120 }),
    area: varchar('area', { length: 120 }).notNull(),
    educationLevels: jsonb('education_levels').$type<string[]>().notNull().default([]),
    status: examStatusEnum('status').notNull().default('previsto'),
    totalVacancies: integer('total_vacancies').notNull().default(0),
    minSalaryCents: integer('min_salary_cents').notNull().default(0),
    maxSalaryCents: integer('max_salary_cents').notNull().default(0),
    registrationStart: date('registration_start'),
    registrationEnd: date('registration_end'),
    examDate: date('exam_date'),
    officialUrl: text('official_url'),
    summary: text('summary'),
    isDemo: boolean('is_demo').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_exams_status').on(table.status),
    index('idx_exams_sphere_state').on(table.sphere, table.state),
    index('idx_exams_org').on(table.organizationId),
    index('idx_exams_board').on(table.examBoardId),
    index('idx_exams_exam_date').on(table.examDate),
  ],
);

// 7. exam_notices
export const examNotices = pgTable(
  'exam_notices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    noticeNumber: varchar('notice_number', { length: 80 }).notNull(),
    noticeType: noticeTypeEnum('notice_type').notNull().default('abertura'),
    version: integer('version').notNull().default(1),
    parentNoticeId: uuid('parent_notice_id'),
    publishedAt: date('published_at'),
    officialUrl: text('official_url'),
    sourceRecordId: uuid('source_record_id').references(() => sourceRecords.id, {
      onDelete: 'set null',
    }),
    summary: text('summary'),
    isPublished: boolean('is_published').notNull().default(true),
    isDemo: boolean('is_demo').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_exam_notices_exam_version').on(table.examId, table.version),
    index('idx_exam_notices_type').on(table.noticeType),
  ],
);

// 8. notice_documents
export const noticeDocuments = pgTable(
  'notice_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    examNoticeId: uuid('exam_notice_id')
      .notNull()
      .references(() => examNotices.id, { onDelete: 'cascade' }),
    originalFilename: text('original_filename').notNull(),
    storageKey: text('storage_key').notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    sha256Checksum: varchar('sha256_checksum', { length: 128 }).notNull(),
    pageCount: integer('page_count'),
    extractedText: text('extracted_text'),
    uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_notice_documents_notice').on(table.examNoticeId)],
);

// 9. notice_extractions
export const noticeExtractions = pgTable(
  'notice_extractions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    examNoticeId: uuid('exam_notice_id')
      .notNull()
      .references(() => examNotices.id, { onDelete: 'cascade' }),
    noticeDocumentId: uuid('notice_document_id').references(() => noticeDocuments.id, {
      onDelete: 'set null',
    }),
    noticeVersion: integer('notice_version').notNull().default(1),
    provider: varchar('provider', { length: 60 }).notNull().default('gemini'),
    modelName: varchar('model_name', { length: 100 }).notNull().default('gemini-4-hydrogen'),
    status: extractionStatusEnum('status').notNull().default('pending_review'),
    rawPayload: jsonb('raw_payload'),
    structuredPayload: jsonb('structured_payload').notNull(),
    overallConfidence: real('overall_confidence').notNull().default(0),
    lowConfidenceCount: integer('low_confidence_count').notNull().default(0),
    errorMessage: text('error_message'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_notice_extractions_status').on(table.status),
    index('idx_notice_extractions_notice').on(table.examNoticeId),
  ],
);

// 10. notice_reviews
export const noticeReviews = pgTable(
  'notice_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    extractionId: uuid('extraction_id')
      .notNull()
      .references(() => noticeExtractions.id, { onDelete: 'cascade' }),
    reviewerId: uuid('reviewer_id').references(() => users.id, { onDelete: 'set null' }),
    decision: reviewDecisionEnum('decision').notNull(),
    correctedPayload: jsonb('corrected_payload'),
    fieldNotes: jsonb('field_notes'),
    comments: text('comments'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_notice_reviews_extraction').on(table.extractionId)],
);

// 11. positions
export const positions = pgTable(
  'positions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    code: varchar('code', { length: 40 }),
    title: text('title').notNull(),
    area: varchar('area', { length: 120 }),
    educationLevel: educationLevelEnum('education_level').notNull(),
    salaryCents: integer('salary_cents').notNull().default(0),
    workloadHours: integer('workload_hours').notNull().default(40),
    registrationFeeCents: integer('registration_fee_cents').notNull().default(0),
    totalVacancies: integer('total_vacancies').notNull().default(0),
    immediateVacancies: integer('immediate_vacancies').notNull().default(0),
    reserveVacancies: integer('reserve_vacancies').notNull().default(0),
    workLocation: text('work_location'),
    description: text('description'),
    evaluationRules: jsonb('evaluation_rules').$type<string[]>().default([]),
    eliminationCriteria: jsonb('elimination_criteria').$type<string[]>().default([]),
    tiebreakerCriteria: jsonb('tiebreaker_criteria').$type<string[]>().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_positions_exam').on(table.examId),
    index('idx_positions_education').on(table.educationLevel),
  ],
);

// 12. position_requirements
export const positionRequirements = pgTable(
  'position_requirements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    positionId: uuid('position_id')
      .notNull()
      .references(() => positions.id, { onDelete: 'cascade' }),
    category: varchar('category', { length: 80 }).notNull(),
    description: text('description').notNull(),
    isMandatory: boolean('is_mandatory').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_position_requirements_pos').on(table.positionId)],
);

// 13. vacancies
export const vacancies = pgTable(
  'vacancies',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    positionId: uuid('position_id')
      .notNull()
      .references(() => positions.id, { onDelete: 'cascade' }),
    modality: modalityEnum('modality').notNull(),
    modalityLabel: varchar('modality_label', { length: 80 }).notNull(),
    immediateCount: integer('immediate_count').notNull().default(0),
    reserveCount: integer('reserve_count').notNull().default(0),
    location: varchar('location', { length: 120 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_vacancies_position').on(table.positionId)],
);

// 14. exam_stages
export const examStages = pgTable(
  'exam_stages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    positionId: uuid('position_id').references(() => positions.id, { onDelete: 'cascade' }),
    stageOrder: integer('stage_order').notNull().default(1),
    name: text('name').notNull(),
    stageType: varchar('stage_type', { length: 80 }).notNull(),
    character: stageCharacterEnum('character').notNull(),
    scheduledDate: date('scheduled_date'),
    maxScore: real('max_score'),
    minPassingScore: real('min_passing_score'),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_exam_stages_exam').on(table.examId, table.stageOrder)],
);

// 15. subjects
export const subjects = pgTable(
  'subjects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    positionId: uuid('position_id').references(() => positions.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    knowledgeArea: varchar('knowledge_area', { length: 100 }).notNull(),
    questionCount: integer('question_count').notNull().default(0),
    weight: real('weight').notNull().default(1),
    maxScore: real('max_score'),
    minScore: real('min_score'),
    wrongAnswerPenalty: real('wrong_answer_penalty').notNull().default(0),
    syllabus: text('syllabus'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_subjects_exam').on(table.examId),
    index('idx_subjects_position').on(table.positionId),
  ],
);

// 16. exam_questions
export const examQuestions = pgTable(
  'exam_questions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    positionId: uuid('position_id').references(() => positions.id, { onDelete: 'cascade' }),
    subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
    questionNumber: integer('question_number').notNull(),
    questionType: questionTypeEnum('question_type').notNull().default('multipla_escolha'),
    weight: real('weight').notNull().default(1),
    isAnnulled: boolean('is_annulled').notNull().default(false),
    statementSummary: text('statement_summary'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_exam_questions_exam').on(table.examId, table.questionNumber)],
);

// 17. answer_keys
export const answerKeys = pgTable(
  'answer_keys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    positionId: uuid('position_id').references(() => positions.id, { onDelete: 'cascade' }),
    examNoticeId: uuid('exam_notice_id').references(() => examNotices.id, {
      onDelete: 'set null',
    }),
    keyType: answerKeyTypeEnum('key_type').notNull().default('preliminar'),
    version: integer('version').notNull().default(1),
    bookletCode: varchar('booklet_code', { length: 40 }).default('Caderno Único'),
    publishedAt: date('published_at'),
    answers: jsonb('answers').$type<Record<string, string>>().notNull().default({}),
    sourceUrl: text('source_url'),
    wrongAnswerPenalty: real('wrong_answer_penalty').notNull().default(0),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_answer_keys_exam').on(table.examId)],
);

// 18. candidate_applications
export const candidateApplications = pgTable(
  'candidate_applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    positionId: uuid('position_id')
      .notNull()
      .references(() => positions.id, { onDelete: 'cascade' }),
    modality: modalityEnum('modality').notNull().default('ampla_concorrencia'),
    trackingStatus: trackingStatusEnum('tracking_status').notNull().default('interessado'),
    registrationNumber: varchar('registration_number', { length: 80 }),
    examCity: varchar('exam_city', { length: 120 }),
    notes: text('notes'),
    trackedAt: timestamp('tracked_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_candidate_app_user_position').on(table.userId, table.positionId),
    index('idx_candidate_apps_user').on(table.userId),
    index('idx_candidate_apps_exam').on(table.examId),
  ],
);

// 19. candidate_answers
export const candidateAnswers = pgTable(
  'candidate_answers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => candidateApplications.id, { onDelete: 'cascade' }),
    answerKeyId: uuid('answer_key_id').references(() => answerKeys.id, {
      onDelete: 'set null',
    }),
    questionNumber: integer('question_number').notNull(),
    selectedOption: varchar('selected_option', { length: 10 }),
    isCorrect: boolean('is_correct'),
    isBlank: boolean('is_blank').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_candidate_answer_app_q').on(table.applicationId, table.questionNumber),
  ],
);

// 20. candidate_scores
export const candidateScores = pgTable(
  'candidate_scores',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => candidateApplications.id, { onDelete: 'cascade' }),
    scoreOrigin: scoreOriginEnum('score_origin').notNull().default('calculada_candidato'),
    answerKeyType: varchar('answer_key_type', { length: 40 }),
    rawScore: real('raw_score').notNull().default(0),
    weightedScore: real('weighted_score').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    wrongCount: integer('wrong_count').notNull().default(0),
    blankCount: integer('blank_count').notNull().default(0),
    annulledCount: integer('annulled_count').notNull().default(0),
    subjectBreakdown: jsonb('subject_breakdown'),
    calculatedAt: timestamp('calculated_at', { withTimezone: true }).defaultNow().notNull(),
    notes: text('notes'),
  },
  (table) => [index('idx_candidate_scores_app').on(table.applicationId)],
);

// 21. official_results
export const officialResults = pgTable(
  'official_results',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    examId: uuid('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    positionId: uuid('position_id')
      .notNull()
      .references(() => positions.id, { onDelete: 'cascade' }),
    resultStage: varchar('result_stage', { length: 120 }).notNull(),
    resultType: officialResultTypeEnum('result_type').notNull(),
    version: integer('version').notNull().default(1),
    publishedAt: date('published_at').notNull(),
    sourceName: text('source_name').notNull(),
    sourceUrl: text('source_url').notNull(),
    sourceRecordId: uuid('source_record_id').references(() => sourceRecords.id, {
      onDelete: 'set null',
    }),
    tiebreakerRules: jsonb('tiebreaker_rules').$type<string[]>().default([]),
    totalListed: integer('total_listed').notNull().default(0),
    notes: text('notes'),
    isDemo: boolean('is_demo').notNull().default(false),
    importedBy: uuid('imported_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_official_results_exam').on(table.examId),
    index('idx_official_results_position').on(table.positionId),
  ],
);

// 22. official_rankings
export const officialRankings = pgTable(
  'official_rankings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    officialResultId: uuid('official_result_id')
      .notNull()
      .references(() => officialResults.id, { onDelete: 'cascade' }),
    positionId: uuid('position_id')
      .notNull()
      .references(() => positions.id, { onDelete: 'cascade' }),
    modality: modalityEnum('modality').notNull(),
    officialPosition: integer('official_position').notNull(),
    registrationNumber: varchar('registration_number', { length: 80 }).notNull(),
    candidateDisplayName: text('candidate_display_name').notNull(),
    objectiveScore: real('objective_score').notNull(),
    discursiveScore: real('discursive_score'),
    titlesScore: real('titles_score'),
    finalOfficialScore: real('final_official_score').notNull(),
    tiebreakerDetails: jsonb('tiebreaker_details'),
    situation: varchar('situation', { length: 80 }).notNull().default('Classificado'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_official_rankings_result_mod').on(
      table.officialResultId,
      table.modality,
      table.officialPosition,
    ),
    index('idx_official_rankings_reg').on(table.registrationNumber),
  ],
);

// 23. audit_logs
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email'),
    actorRole: varchar('actor_role', { length: 40 }),
    action: varchar('action', { length: 100 }).notNull(),
    entityType: varchar('entity_type', { length: 80 }).notNull(),
    entityId: text('entity_id'),
    summary: text('summary').notNull(),
    metadata: jsonb('metadata'),
    ipAddress: varchar('ip_address', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_audit_logs_created').on(table.createdAt),
    index('idx_audit_logs_entity').on(table.entityType, table.entityId),
  ],
);

// 24. notifications
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    examId: uuid('exam_id').references(() => exams.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    category: varchar('category', { length: 60 }).notNull().default('sistema'),
    isRead: boolean('is_read').notNull().default(false),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_notifications_user_read').on(table.userId, table.isRead)],
);

// Drizzle Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(userProfiles, { fields: [users.id], references: [userProfiles.userId] }),
  applications: many(candidateApplications),
  notifications: many(notifications),
}));

export const organizationsRelations = relations(organizations, ({ many }) => ({
  exams: many(exams),
}));

export const examBoardsRelations = relations(examBoards, ({ many }) => ({
  exams: many(exams),
}));

export const examsRelations = relations(exams, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [exams.organizationId],
    references: [organizations.id],
  }),
  examBoard: one(examBoards, {
    fields: [exams.examBoardId],
    references: [examBoards.id],
  }),
  positions: many(positions),
  notices: many(examNotices),
  stages: many(examStages),
  subjects: many(subjects),
  answerKeys: many(answerKeys),
  officialResults: many(officialResults),
}));

export const positionsRelations = relations(positions, ({ one, many }) => ({
  exam: one(exams, { fields: [positions.examId], references: [exams.id] }),
  requirements: many(positionRequirements),
  vacancies: many(vacancies),
  applications: many(candidateApplications),
}));

export const examNoticesRelations = relations(examNotices, ({ one, many }) => ({
  exam: one(exams, { fields: [examNotices.examId], references: [exams.id] }),
  documents: many(noticeDocuments),
  extractions: many(noticeExtractions),
}));

export const noticeExtractionsRelations = relations(noticeExtractions, ({ one, many }) => ({
  notice: one(examNotices, {
    fields: [noticeExtractions.examNoticeId],
    references: [examNotices.id],
  }),
  document: one(noticeDocuments, {
    fields: [noticeExtractions.noticeDocumentId],
    references: [noticeDocuments.id],
  }),
  reviews: many(noticeReviews),
}));

export const officialResultsRelations = relations(officialResults, ({ one, many }) => ({
  exam: one(exams, { fields: [officialResults.examId], references: [exams.id] }),
  position: one(positions, { fields: [officialResults.positionId], references: [positions.id] }),
  rankings: many(officialRankings),
}));
