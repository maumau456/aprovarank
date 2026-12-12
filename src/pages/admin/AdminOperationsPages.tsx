import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { canManageUsers } from '../../domain/rules.ts';
import { adminApi, publicApi } from '../../services/api.ts';
import {
  formatDateBR,
  formatDateTimeBR,
  ROLE_LABELS,
  type CompetitionModality,
  type ExamSummary,
  type OfficialResultType,
  type UserRole,
} from '../../types/domain.ts';
import {
  EmptyState,
  ErrorBanner,
  FeedbackBanner,
  LoadingRows,
  PageHeader,
} from '../../components/ui/Primitives.tsx';

// ==================== PROVAS, ETAPAS E DISCIPLINAS ====================
export const AdminStagesSubjectsPage: React.FC = () => {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [stages, setStages] = useState<
    Array<{
      id: string;
      examTitle: string;
      stageOrder: number;
      name: string;
      stageType: string;
      character: string;
      scheduledDate: string | null;
    }>
  >([]);
  const [subjects, setSubjects] = useState<
    Array<{
      id: string;
      examTitle: string;
      name: string;
      knowledgeArea: string;
      questionCount: number;
      weight: number;
      wrongAnswerPenalty: number;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [stageForm, setStageForm] = useState({
    examId: '',
    stageOrder: '1',
    name: '',
    stageType: 'Objetiva',
    character: 'eliminatoria_e_classificatoria',
    scheduledDate: '',
  });
  const [subForm, setSubForm] = useState({
    examId: '',
    name: '',
    knowledgeArea: 'Conhecimentos Básicos',
    questionCount: '10',
    weight: '1',
    wrongAnswerPenalty: '0',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, sRes] = await Promise.all([publicApi.exams(), adminApi.examsStructure()]);
      setExams(eRes.exams);
      setStages(sRes.stages);
      setSubjects(sRes.subjects);
      if (eRes.exams[0]) {
        const firstId = eRes.exams[0].id;
        setStageForm((p) => (p.examId ? p : { ...p, examId: firstId }));
        setSubForm((p) => (p.examId ? p : { ...p, examId: firstId }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar provas e disciplinas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gerenciar provas, etapas e disciplinas"
        description="Configure a estrutura avaliativa de cada concurso, pesos e penalidades por erro."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            try {
              await adminApi.createStage({
                ...stageForm,
                stageOrder: Number(stageForm.stageOrder) || 1,
                scheduledDate: stageForm.scheduledDate || null,
              });
              setStageForm((p) => ({ ...p, name: '' }));
              setFeedback('Etapa cadastrada.');
              await load();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Erro ao criar etapa.');
            }
          }}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
        >
          <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">Adicionar etapa</h2>
          <select required value={stageForm.examId} onChange={(e) => setStageForm({ ...stageForm, examId: e.target.value })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
            {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
          </select>
          <input required placeholder="Nome da etapa (ex.: Prova Objetiva)" value={stageForm.name} onChange={(e) => setStageForm({ ...stageForm, name: e.target.value })} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          <div className="grid grid-cols-3 gap-2">
            <input type="number" min={1} value={stageForm.stageOrder} onChange={(e) => setStageForm({ ...stageForm, stageOrder: e.target.value })} placeholder="Ordem" className="h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
            <select value={stageForm.character} onChange={(e) => setStageForm({ ...stageForm, character: e.target.value })} className="h-9 px-2 text-xs border border-slate-300 rounded-md bg-white">
              <option value="eliminatoria_e_classificatoria">Elim. e Class.</option>
              <option value="eliminatoria">Eliminatória</option>
              <option value="classificatoria">Classificatória</option>
            </select>
            <input type="date" value={stageForm.scheduledDate} onChange={(e) => setStageForm({ ...stageForm, scheduledDate: e.target.value })} className="h-9 px-2 text-xs font-mono border border-slate-300 rounded-md" />
          </div>
          <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]">
            Salvar etapa
          </button>
        </form>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            try {
              await adminApi.createSubject({
                ...subForm,
                questionCount: Number(subForm.questionCount) || 0,
                weight: Number(subForm.weight) || 1,
                wrongAnswerPenalty: Number(subForm.wrongAnswerPenalty) || 0,
              });
              setSubForm((p) => ({ ...p, name: '' }));
              setFeedback('Disciplina cadastrada.');
              await load();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Erro ao criar disciplina.');
            }
          }}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
        >
          <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">Adicionar disciplina</h2>
          <select required value={subForm.examId} onChange={(e) => setSubForm({ ...subForm, examId: e.target.value })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
            {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
          </select>
          <input required placeholder="Nome da disciplina" value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          <div className="grid grid-cols-3 gap-2">
            <input type="number" min={0} value={subForm.questionCount} onChange={(e) => setSubForm({ ...subForm, questionCount: e.target.value })} placeholder="Questões" className="h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
            <input type="number" min={0} step="0.5" value={subForm.weight} onChange={(e) => setSubForm({ ...subForm, weight: e.target.value })} placeholder="Peso" className="h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
            <input type="number" min={0} step="0.25" value={subForm.wrongAnswerPenalty} onChange={(e) => setSubForm({ ...subForm, wrongAnswerPenalty: e.target.value })} placeholder="Penalidade" className="h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]">
            Salvar disciplina
          </button>
        </form>
      </div>

      {loading ? (
        <LoadingRows rows={4} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            <div className="px-4 py-3 bg-slate-50 text-xs font-semibold text-slate-600">
              Etapas ({stages.length})
            </div>
            {stages.map((s) => (
              <div key={s.id} className="px-4 py-3 text-xs flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0B1F3A]">{s.stageOrder}ª — {s.name}</p>
                  <p className="text-slate-500 truncate">{s.examTitle}</p>
                </div>
                <span className="font-mono tabular-nums text-slate-600 shrink-0">{formatDateBR(s.scheduledDate)}</span>
              </div>
            ))}
          </div>
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            <div className="px-4 py-3 bg-slate-50 text-xs font-semibold text-slate-600">
              Disciplinas ({subjects.length})
            </div>
            {subjects.map((sub) => (
              <div key={sub.id} className="px-4 py-3 text-xs flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0B1F3A]">{sub.name}</p>
                  <p className="text-slate-500 truncate">{sub.examTitle}</p>
                </div>
                <span className="font-mono tabular-nums text-slate-600 shrink-0">
                  {sub.questionCount}q · peso {sub.weight}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== GABARITOS ====================
export const AdminAnswerKeysPage: React.FC = () => {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [keys, setKeys] = useState<
    Array<{
      id: string;
      examTitle: string;
      keyType: 'preliminar' | 'definitivo';
      version: number;
      bookletCode: string | null;
      publishedAt: string | null;
      answers: Record<string, string>;
      wrongAnswerPenalty: number;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [examId, setExamId] = useState('');
  const [keyType, setKeyType] = useState<'preliminar' | 'definitivo'>('preliminar');
  const [bookletCode, setBookletCode] = useState('Caderno Único');
  const [publishedAt, setPublishedAt] = useState('');
  const [penalty, setPenalty] = useState('0');
  const [rawAnswers, setRawAnswers] = useState('1:A, 2:B, 3:C, 4:D, 5:E');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, sRes] = await Promise.all([publicApi.exams(), adminApi.examsStructure()]);
      setExams(eRes.exams);
      setKeys(sRes.answerKeys);
      if (eRes.exams[0]) setExamId((p) => p || eRes.exams[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar gabaritos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const parsed: Record<string, string> = {};
    for (const pair of rawAnswers.split(/[,\n;]+/)) {
      const [k, v] = pair.split(/[:=]/).map((s) => s.trim());
      if (k && v) parsed[k] = v.toUpperCase();
    }
    if (Object.keys(parsed).length === 0) {
      setError('Use o formato "1:A, 2:B, 3:X" (use X para questão anulada).');
      return;
    }

    try {
      await adminApi.createAnswerKey({
        examId,
        keyType,
        bookletCode,
        publishedAt: publishedAt || null,
        wrongAnswerPenalty: Number(penalty) || 0,
        answers: parsed,
      });
      setFeedback('Gabarito versionado cadastrado.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar gabarito.');
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gerenciar gabaritos"
        description="Cadastre gabaritos preliminares e definitivos versionados para conferência privada na área do candidato. Use X para questões anuladas."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Concurso</label>
            <select required value={examId} onChange={(e) => setExamId(e.target.value)} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tipo</label>
            <select value={keyType} onChange={(e) => setKeyType(e.target.value as 'preliminar' | 'definitivo')} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              <option value="preliminar">Preliminar</option>
              <option value="definitivo">Definitivo</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Penalidade por erro</label>
            <input type="number" min={0} step="0.25" value={penalty} onChange={(e) => setPenalty(e.target.value)} className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Caderno / tipo de prova</label>
            <input required value={bookletCode} onChange={(e) => setBookletCode(e.target.value)} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Data de publicação</label>
            <input type="date" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Gabarito (formato questão:alternativa separado por vírgula)
          </label>
          <textarea rows={3} required value={rawAnswers} onChange={(e) => setRawAnswers(e.target.value)} className="w-full p-2.5 text-sm font-mono border border-slate-300 rounded-md" />
        </div>
        <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]">
          Salvar gabarito
        </button>
      </form>

      {loading ? (
        <LoadingRows rows={3} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {keys.map((k) => (
            <div key={k.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold text-[#0B1F3A]">
                  {k.bookletCode} — {k.keyType} v{k.version}
                </p>
                <p className="text-xs text-slate-500">{k.examTitle}</p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {Object.keys(k.answers).length} itens · penalidade {k.wrongAnswerPenalty} · {formatDateBR(k.publishedAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== IMPORTAR RESULTADOS OFICIAIS ====================
export const AdminOfficialResultsPage: React.FC = () => {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [positions, setPositions] = useState<Array<{ id: string; examId: string; title: string }>>([]);
  const [history, setHistory] = useState<
    Array<{
      id: string;
      examTitle: string;
      positionTitle: string;
      resultStage: string;
      resultType: OfficialResultType;
      version: number;
      publishedAt: string;
      sourceName: string;
      totalListed: number;
      isDemo: boolean;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    examId: '',
    positionId: '',
    resultStage: 'Resultado Final',
    resultType: 'preliminar' as OfficialResultType,
    publishedAt: '',
    sourceName: '',
    sourceUrl: '',
    tiebreakerRules: '',
    isDemo: false,
    csvLines: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, pRes, rRes] = await Promise.all([
        publicApi.exams(),
        adminApi.positions(),
        adminApi.officialResults(),
      ]);
      setExams(eRes.exams);
      setPositions(pRes.positions);
      setHistory(rRes.officialResults);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar resultados oficiais.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const examPositions = positions.filter((p) => p.examId === form.examId);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const lines = form.csvLines
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const entries = lines.map((line, index) => {
      const cols = line.split(';').map((c) => c.trim());
      if (cols.length < 6) {
        throw new Error(`Linha ${index + 1} incompleta. Informe pelo menos 6 colunas separadas por ";".`);
      }
      return {
        officialPosition: Number(cols[0]),
        registrationNumber: cols[1],
        candidateDisplayName: cols[2],
        modality: (cols[3] || 'ampla_concorrencia') as CompetitionModality,
        objectiveScore: Number(cols[4]),
        finalOfficialScore: Number(cols[5]),
        situation: cols[6] || 'Classificado',
      };
    });

    if (entries.length === 0) {
      setError('Cole ao menos uma linha oficial para importar.');
      return;
    }

    setSaving(true);
    try {
      await adminApi.importOfficialResult({
        examId: form.examId,
        positionId: form.positionId,
        resultStage: form.resultStage,
        resultType: form.resultType,
        publishedAt: form.publishedAt,
        sourceName: form.sourceName,
        sourceUrl: form.sourceUrl,
        tiebreakerRules: form.tiebreakerRules
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        isDemo: form.isDemo,
        entries,
      });
      setForm((p) => ({ ...p, csvLines: '' }));
      setFeedback(`Resultado oficial importado com ${entries.length} registro(s) e registrado na auditoria.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar resultado oficial.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Importar resultados oficiais"
        description="Registre exclusivamente listas publicadas oficialmente por órgãos ou bancas, com fonte verificável, data de publicação, versão e modalidade."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form
        onSubmit={(e) => {
          try {
            void handleImport(e);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Formato inválido.');
          }
        }}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Concurso</label>
            <select
              required
              value={form.examId}
              onChange={(e) => setForm({ ...form, examId: e.target.value, positionId: '' })}
              className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Selecionar concurso</option>
              {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Cargo</label>
            <select
              required
              value={form.positionId}
              onChange={(e) => setForm({ ...form, positionId: e.target.value })}
              className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Selecionar cargo</option>
              {examPositions.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tipo oficial</label>
            <select value={form.resultType} onChange={(e) => setForm({ ...form, resultType: e.target.value as OfficialResultType })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              <option value="preliminar">Preliminar</option>
              <option value="definitivo">Definitivo</option>
              <option value="homologado">Homologado</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Etapa</label>
            <input required value={form.resultStage} onChange={(e) => setForm({ ...form, resultStage: e.target.value })} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Data de publicação</label>
            <input required type="date" value={form.publishedAt} onChange={(e) => setForm({ ...form, publishedAt: e.target.value })} className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nome da fonte oficial</label>
            <input required value={form.sourceName} onChange={(e) => setForm({ ...form, sourceName: e.target.value })} placeholder="Ex.: Diário Oficial da União — Seção 3" className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1">URL da publicação oficial</label>
            <input required type="url" value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} placeholder="https://www.in.gov.br/..." className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Linhas oficiais (posição;inscrição;nome;modalidade;nota_objetiva;nota_final;situação)
          </label>
          <textarea
            rows={5}
            required
            value={form.csvLines}
            onChange={(e) => setForm({ ...form, csvLines: e.target.value })}
            placeholder="1;00012345;Nome conforme publicação;ampla_concorrencia;84.5;118.2;Aprovado"
            className="w-full p-2.5 text-xs font-mono border border-slate-300 rounded-md"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={form.isDemo} onChange={(e) => setForm({ ...form, isDemo: e.target.checked })} />
            Marcar importação como DEMONSTRAÇÃO
          </label>
          <button type="submit" disabled={saving} className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60">
            {saving ? 'Importando...' : 'Importar resultado oficial'}
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingRows rows={3} />
      ) : history.length === 0 ? (
        <EmptyState
          title="Aguardando primeira importação oficial"
          description="Nenhum resultado oficial foi importado ainda. Mantemos a base limpa, sem classificações fictícias."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {history.map((h) => (
            <div key={h.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold text-[#0B1F3A]">
                  {h.positionTitle} — {h.resultStage} ({h.resultType} v{h.version})
                  {h.isDemo && <span className="ml-2 text-xs font-mono text-[#B45309]">DEMONSTRAÇÃO</span>}
                </p>
                <p className="text-xs text-slate-500">{h.examTitle} · Fonte: {h.sourceName}</p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {h.totalListed} classificado(s) · {formatDateBR(h.publishedAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== USUÁRIOS & RBAC ====================
export const AdminUsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const isSuper = canManageUsers(currentUser?.role);
  const [rows, setRows] = useState<
    Array<{
      id: string;
      email: string;
      fullName: string;
      role: Exclude<UserRole, 'visitor'>;
      isActive: boolean;
      lgpdConsentAt: string | null;
      lastLoginAt: string | null;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .users()
      .then((res) => setRows(res.users))
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao listar usuários.'))
      .finally(() => setLoading(false));
  }, []);

  const updateAccess = async (
    id: string,
    patch: { role?: Exclude<UserRole, 'visitor'>; isActive?: boolean },
  ) => {
    setError(null);
    try {
      await adminApi.updateUser(id, patch);
      setRows((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
      setFeedback('Permissões do usuário atualizadas e auditadas.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar usuário.');
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gerenciar usuários e permissões"
        description="Controle de acesso por função (RBAC). Apenas Superadministradores podem alterar papéis ou desativar contas."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingRows rows={4} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Usuário</th>
                <th className="px-4 py-3">Perfil (RBAC)</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Último acesso</th>
                {isSuper && <th className="px-4 py-3 text-right">Ação</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#0B1F3A]">{u.fullName || '—'}</p>
                    <p className="text-xs font-mono text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {isSuper && u.id !== currentUser?.id ? (
                      <select
                        value={u.role}
                        onChange={(e) =>
                          void updateAccess(u.id, {
                            role: e.target.value as Exclude<UserRole, 'visitor'>,
                          })
                        }
                        className="h-8 px-2 text-xs border border-slate-300 rounded bg-white"
                      >
                        {(['candidate', 'reviewer', 'admin', 'superadmin'] as const).map((r) => (
                          <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs font-medium text-slate-700">{ROLE_LABELS[u.role]}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className={u.isActive ? 'text-[#15803D] font-medium' : 'text-red-700 font-medium'}>
                      {u.isActive ? 'Ativo' : 'Desativado'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-500">
                    {formatDateTimeBR(u.lastLoginAt)}
                  </td>
                  {isSuper && (
                    <td className="px-4 py-3 text-right">
                      {u.id !== currentUser?.id && (
                        <button
                          type="button"
                          onClick={() => void updateAccess(u.id, { isActive: !u.isActive })}
                          className="text-xs font-medium text-[#0B1F3A] hover:underline"
                        >
                          {u.isActive ? 'Desativar' : 'Reativar'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ==================== LOGS DE AUDITORIA ====================
export const AdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<
    Array<{
      id: string;
      actorEmail: string | null;
      actorRole: string | null;
      action: string;
      entityType: string;
      summary: string;
      ipAddress: string | null;
      createdAt: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .auditLogs()
      .then((res) => setLogs(res.logs))
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao carregar auditoria.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Logs de auditoria"
        description="Registro cronológico das operações administrativas, uploads de editais, revisões de IA, importações oficiais e alterações de permissão."
      />
      {error && <ErrorBanner message={error} />}
      {loading ? (
        <LoadingRows rows={6} />
      ) : logs.length === 0 ? (
        <EmptyState
          title="Nenhum evento registrado"
          description="As ações administrativas realizadas a partir de agora serão registradas automaticamente aqui."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Data / hora</th>
                <th className="px-4 py-3">Ação</th>
                <th className="px-4 py-3">Resumo</th>
                <th className="px-4 py-3">Responsável</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatDateTimeBR(log.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-[#0B1F3A] whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="px-4 py-3 text-slate-800">{log.summary}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    {log.actorEmail || 'sistema'}
                    {log.actorRole ? ` (${log.actorRole})` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
