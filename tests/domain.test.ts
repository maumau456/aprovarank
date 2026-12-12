import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCandidateObjectiveScore,
  canAccessAdminPanel,
  canManageCatalog,
  canManageUsers,
  hasRoleAtLeast,
  isSafeHttpUrl,
  summarizeExtractionConfidence,
} from '../src/domain/rules.ts';
import type { StructuredNoticeExtraction } from '../src/types/domain.ts';

test('RBAC hierarchy blocks candidates and visitors from admin actions', () => {
  assert.equal(canAccessAdminPanel('visitor'), false);
  assert.equal(canAccessAdminPanel('candidate'), false);
  assert.equal(canAccessAdminPanel('reviewer'), true);
  assert.equal(canAccessAdminPanel('admin'), true);
  assert.equal(canAccessAdminPanel('superadmin'), true);

  assert.equal(canManageCatalog('reviewer'), false);
  assert.equal(canManageCatalog('admin'), true);
  assert.equal(canManageUsers('admin'), false);
  assert.equal(canManageUsers('superadmin'), true);
  assert.equal(hasRoleAtLeast('candidate', 'candidate'), true);
});

test('isSafeHttpUrl allows http/https and rejects javascript/data schemes', () => {
  assert.equal(isSafeHttpUrl('https://www.gov.br/edital.pdf'), true);
  assert.equal(isSafeHttpUrl('http://prefeitura.exemplo.gov.br'), true);
  assert.equal(isSafeHttpUrl(''), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('calculateCandidateObjectiveScore computes rights, wrongs with penalty, blanks, and annulled questions', () => {
  const result = calculateCandidateObjectiveScore({
    officialAnswers: { '1': 'C', '2': 'E', '3': 'C', '4': 'X', '5': 'E' },
    candidateAnswers: { '1': 'C', '2': 'C', '3': '', '4': 'C', '5': 'E' },
    wrongAnswerPenalty: 0.5,
  });

  assert.equal(result.totalQuestions, 5);
  assert.equal(result.correctCount, 2);
  assert.equal(result.wrongCount, 1);
  assert.equal(result.blankCount, 1);
  assert.equal(result.annulledCount, 1);
  // 2 correct + 1 annulled - 0.5 penalty = 2.5
  assert.equal(result.rawScore, 2.5);
  assert.equal(result.weightedScore, 2.5);
});

test('summarizeExtractionConfidence computes average and counts low-confidence fields', () => {
  const f = <T,>(value: T, confidence: number) => ({
    value,
    sourcePage: 1,
    evidenceExcerpt: 'Trecho teste',
    confidence,
    noticeVersion: 1,
  });

  const sample: StructuredNoticeExtraction = {
    organization: f('Órgão X', 0.9),
    examBoard: f('Banca Y', 0.9),
    examTitle: f('Concurso Z', 0.9),
    noticeNumber: f('01/2027', 0.9),
    sphere: f('federal', 0.9),
    registrationPeriod: f('01/01 a 15/01', 0.5),
    examDate: f('01/03/2027', 0.6),
    positions: [],
    subjects: [],
    evaluationRules: f(['Regra 1'], 0.9),
    eliminationCriteria: f(['Critério 1'], 0.9),
    tiebreakerCriteria: f(['Desempate 1'], 0.9),
    stages: [],
    schedule: [],
  };

  const summary = summarizeExtractionConfidence(sample);
  assert.equal(summary.lowConfidenceCount, 2);
  assert.equal(summary.overallConfidence, 0.83);
});
