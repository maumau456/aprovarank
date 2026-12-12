import React, { useCallback, useEffect, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useRouter } from '../../context/RouterContext.tsx';
import { adminApi, publicApi } from '../../services/api.ts';
import { LOW_CONFIDENCE_THRESHOLD } from '../../domain/rules.ts';
import {
  formatDateBR,
  formatDateTimeBR,
  formatFileSize,
  NOTICE_TYPE_LABELS,
  type ExamNoticeItem,
  type ExamSummary,
  type ExtractedField,
  type NoticeExtractionItem,
  type NoticeType,
} from '../../types/domain.ts';
import {
  EmptyState,
  ErrorBanner,
  ExtractionStatusText,
  FeedbackBanner,
  LoadingRows,
  PageHeader,
} from '../../components/ui/Primitives.tsx';

// ==================== GERENCIAR EDITAIS ====================
export const AdminNoticesPage: React.FC = () => {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [notices, setNotices] = useState<ExamNoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    examId: '',
    title: '',
    noticeNumber: '',
    noticeType: 'abertura' as NoticeType,
    publishedAt: '',
    officialUrl: '',
    summary: '',
    isDemo: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, nRes] = await Promise.all([publicApi.exams(), adminApi.notices()]);
      setExams(eRes.exams);
      setNotices(nRes.notices);
      if (eRes.exams[0]) {
        setForm((prev) => (prev.examId ? prev : { ...prev, examId: eRes.exams[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar editais.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await adminApi.createNotice({
        ...form,
        publishedAt: form.publishedAt || null,
        officialUrl: form.officialUrl || null,
        summary: form.summary || null,
      });
      setForm((prev) => ({ ...prev, title: '', noticeNumber: '', summary: '', officialUrl: '' }));
      setFeedback(`Edital v${res.notice.version} cadastrado com sucesso.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar edital.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (noticeId: string, file: File | null) => {
    if (!file) return;
    setUploadingId(noticeId);
    setError(null);
    setFeedback(null);
    try {
      const res = await adminApi.uploadNoticePdf(noticeId, file);
      setFeedback(
        `PDF "${res.document.originalFilename}" armazenado com SHA-256 ${res.document.sha256Checksum.slice(0, 14)}...`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro no envio do PDF.');
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gerenciar editais e documentos"
        description="Cadastre editais de abertura e retificações (versionados automaticamente por concurso) e anexe o arquivo PDF oficial com validação de integridade SHA-256."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">Novo edital ou retificação</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Concurso</label>
            <select required value={form.examId} onChange={(e) => setForm({ ...form, examId: e.target.value })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tipo documental</label>
            <select value={form.noticeType} onChange={(e) => setForm({ ...form, noticeType: e.target.value as NoticeType })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              {(Object.keys(NOTICE_TYPE_LABELS) as NoticeType[]).map((t) => (
                <option key={t} value={t}>{NOTICE_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Número do edital</label>
            <input required value={form.noticeNumber} onChange={(e) => setForm({ ...form, noticeNumber: e.target.value })} placeholder="Ex.: 01/2027" className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Título</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Data de publicação</label>
            <input type="date" value={form.publishedAt} onChange={(e) => setForm({ ...form, publishedAt: e.target.value })} className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">URL oficial</label>
            <input type="url" value={form.officialUrl} onChange={(e) => setForm({ ...form, officialUrl: e.target.value })} placeholder="https://..." className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">Ementa / resumo das alterações</label>
            <input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={form.isDemo} onChange={(e) => setForm({ ...form, isDemo: e.target.checked })} />
            Marcar como DEMONSTRAÇÃO
          </label>
          <button type="submit" disabled={saving || exams.length === 0} className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60">
            {saving ? 'Salvando...' : 'Registrar nova versão'}
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingRows rows={4} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {notices.map((n) => (
            <div key={n.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">
                    {NOTICE_TYPE_LABELS[n.noticeType]} ·{' '}
                    <span className="font-mono font-semibold text-slate-700">v{n.version}</span> ·{' '}
                    <span className="font-mono">{n.noticeNumber}</span> ·{' '}
                    <span className="font-mono tabular-nums">{formatDateBR(n.publishedAt)}</span>
                  </p>
                  <h3 className="font-display text-base font-semibold text-[#0B1F3A] mt-0.5">
                    {n.title}
                  </h3>
                  <p className="text-xs text-slate-500">{n.examTitle}</p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B1F3A] border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingId === n.id ? 'Enviando PDF...' : 'Anexar PDF (máx. 15 MB)'}
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    disabled={uploadingId === n.id}
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      void handleUpload(n.id, f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {n.documents && n.documents.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  {n.documents.map((doc) => (
                    <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span className="font-mono">
                        {doc.originalFilename} · {formatFileSize(doc.fileSizeBytes)} · SHA-256{' '}
                        {doc.sha256Checksum.slice(0, 12)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void adminApi.downloadDocument(doc.id, doc.originalFilename)}
                        className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                      >
                        <Download className="h-3 w-3" />
                        Baixar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== PROCESSAR EDITAIS COM IA ====================
export const AdminAiProcessPage: React.FC = () => {
  const { navigate } = useRouter();
  const [notices, setNotices] = useState<ExamNoticeItem[]>([]);
  const [noticeId, setNoticeId] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .notices()
      .then((res) => {
        setNotices(res.notices);
        if (res.notices[0]) {
          setNoticeId(res.notices[0].id);
          setDocumentId(res.notices[0].documents?.[0]?.id ?? '');
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao carregar editais.'))
      .finally(() => setLoading(false));
  }, []);

  const selectedNotice = notices.find((n) => n.id === noticeId) ?? null;

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeId) return;
    setRunning(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await adminApi.extractNotice(noticeId, {
        documentId: documentId || undefined,
        rawText: !documentId ? rawText : undefined,
      });
      setFeedback(
        `Extração concluída e enviada para a fila de revisão humana (confiança média: ${Math.round(res.extraction.overallConfidence * 100)}%, campos com baixa confiança: ${res.extraction.lowConfidenceCount}). Nenhum dado foi publicado automaticamente.`,
      );
      setRawText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na extração por IA.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader
        title="Processar editais com IA"
        description="Envie um PDF anexado ou o texto literal do edital para extração estruturada via Gemini API no servidor. Todo resultado é salvo obrigatoriamente como Pendente de revisão."
        action={
          <button
            type="button"
            onClick={() => navigate('/admin/revisoes')}
            className="px-4 py-2 text-sm font-medium text-[#0B1F3A] border border-slate-300 bg-white rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            Ir para fila de revisões
          </button>
        }
      />

      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingRows rows={3} />
      ) : (
        <form onSubmit={handleRun} className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div>
            <label htmlFor="ai-notice" className="block text-xs font-medium text-slate-700 mb-1">
              Edital versionado de destino
            </label>
            <select
              id="ai-notice"
              required
              value={noticeId}
              onChange={(e) => {
                const id = e.target.value;
                setNoticeId(id);
                const found = notices.find((n) => n.id === id);
                setDocumentId(found?.documents?.[0]?.id ?? '');
              }}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md bg-white"
            >
              {notices.map((n) => (
                <option key={n.id} value={n.id}>
                  v{n.version} — {n.title} ({n.noticeNumber})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ai-doc" className="block text-xs font-medium text-slate-700 mb-1">
              Fonte do conteúdo
            </label>
            <select
              id="ai-doc"
              value={documentId}
              onChange={(e) => setDocumentId(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Colar texto literal do edital abaixo</option>
              {(selectedNotice?.documents ?? []).map((doc) => (
                <option key={doc.id} value={doc.id}>
                  Arquivo anexado: {doc.originalFilename} ({formatFileSize(doc.fileSizeBytes)})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">
              Para enviar um novo PDF, anexe-o primeiro na tela Gerenciar editais.
            </p>
          </div>

          {!documentId && (
            <div>
              <label htmlFor="ai-text" className="block text-xs font-medium text-slate-700 mb-1">
                Texto extraído do edital
              </label>
              <textarea
                id="ai-text"
                rows={10}
                required
                minLength={30}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Cole aqui o texto do edital (órgão, banca, cargos, vagas, remuneração, requisitos, disciplinas, pesos, critérios de eliminação, desempate e cronograma)..."
                className="w-full p-3 text-sm font-mono border border-slate-300 rounded-md leading-relaxed"
              />
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              Saída validada via Zod contendo valor, página de origem, trecho de evidência, grau de
              confiança e versão do edital.
            </p>
            <button
              type="submit"
              disabled={running}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {running ? 'Processando edital...' : 'Executar extração estruturada'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

// ==================== REVISAR EXTRAÇÕES (HUMAN-IN-THE-LOOP) ====================
const FieldEvidenceRow: React.FC<{ label: string; field: ExtractedField<unknown> }> = ({
  label,
  field,
}) => {
  const isLow = field.confidence < LOW_CONFIDENCE_THRESHOLD;
  const displayValue = Array.isArray(field.value)
    ? field.value.join('; ') || '—'
    : String(field.value ?? '—');

  return (
    <div className={`py-3.5 px-4 ${isLow ? 'bg-amber-50/70' : 'bg-white'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#0B1F3A]">{label}</span>
        <span className="font-mono tabular-nums text-slate-500">
          {field.sourcePage ? `Pág. ${field.sourcePage}` : 'Pág. n/i'} · v{field.noticeVersion} ·{' '}
          <span className={isLow ? 'text-[#B45309] font-semibold' : 'text-[#15803D] font-medium'}>
            Confiança {Math.round(field.confidence * 100)}%
            {isLow ? ' (revisar)' : ''}
          </span>
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-900">{displayValue}</p>
      {field.evidenceExcerpt && (
        <p className="mt-1 text-xs text-slate-500 italic">
          Evidência: &ldquo;{field.evidenceExcerpt}&rdquo;
        </p>
      )}
    </div>
  );
};

export const AdminReviewsPage: React.FC = () => {
  const [items, setItems] = useState<NoticeExtractionItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [comments, setComments] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [draftJson, setDraftJson] = useState('');
  const [onlyLowConfidence, setOnlyLowConfidence] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.extractions();
      setItems(res.extractions);
      if (res.extractions[0]) {
        setSelectedId((prev) => prev || res.extractions[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar fila de revisões.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const active = items.find((i) => i.id === selectedId) ?? null;

  useEffect(() => {
    if (active) {
      setDraftJson(JSON.stringify(active.structuredPayload, null, 2));
      setEditMode(false);
      setComments('');
    }
  }, [active]);

  const handleDecision = async (decision: 'approved' | 'corrected' | 'rejected') => {
    if (!active) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      let correctedPayload: unknown;
      if (decision === 'corrected') {
        try {
          correctedPayload = JSON.parse(draftJson);
        } catch {
          setError('O JSON editado possui erro de sintaxe. Corrija antes de salvar.');
          setSubmitting(false);
          return;
        }
      }
      await adminApi.reviewExtraction(active.id, {
        decision,
        comments: comments.trim() || undefined,
        correctedPayload,
      });
      setFeedback(
        decision === 'approved'
          ? 'Extração aprovada e registrada na auditoria.'
          : decision === 'corrected'
            ? 'Correções validadas e extração aprovada com correções.'
            : 'Extração rejeitada e mantida fora de publicação.',
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar decisão.');
    } finally {
      setSubmitting(false);
    }
  };

  const payload = active?.structuredPayload;
  const scalarFields: Array<{ label: string; field: ExtractedField<unknown> }> = payload
    ? [
        { label: 'Órgão público', field: payload.organization },
        { label: 'Banca organizadora', field: payload.examBoard },
        { label: 'Título do concurso', field: payload.examTitle },
        { label: 'Número do edital', field: payload.noticeNumber },
        { label: 'Esfera federativa', field: payload.sphere },
        { label: 'Período de inscrições', field: payload.registrationPeriod },
        { label: 'Data da prova', field: payload.examDate },
        { label: 'Regras de avaliação', field: payload.evaluationRules },
        { label: 'Critérios de eliminação', field: payload.eliminationCriteria },
        { label: 'Critérios de desempate', field: payload.tiebreakerCriteria },
      ]
    : [];

  const visibleFields = onlyLowConfidence
    ? scalarFields.filter((f) => f.field.confidence < LOW_CONFIDENCE_THRESHOLD)
    : scalarFields;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Revisar extrações de editais"
        description="Confronte o documento original com os dados estruturados, evidências literais e grau de confiança. Nenhuma extração é publicada sem decisão humana."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingRows rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Fila de revisão vazia"
          description="Execute uma extração estruturada em Processar com IA para revisar novos editais."
        />
      ) : (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            {items.map((item) => {
              const selected = item.id === active?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                    selected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0B1F3A] truncate">
                      {item.noticeTitle} (v{item.noticeVersion})
                    </p>
                    <p className="text-xs text-slate-500">
                      <ExtractionStatusText status={item.status} /> · Confiança média{' '}
                      <span className="font-mono tabular-nums">
                        {Math.round(item.overallConfidence * 100)}%
                      </span>{' '}
                      ·{' '}
                      <span className={item.lowConfidenceCount > 0 ? 'text-[#B45309] font-medium' : ''}>
                        {item.lowConfidenceCount} campo(s) de baixa confiança
                      </span>
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                    {formatDateTimeBR(item.createdAt)}
                  </span>
                </button>
              );
            })}
          </div>

          {active && payload && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Documento original */}
              <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
                      Documento original
                    </h2>
                    <p className="text-xs text-slate-500 font-mono truncate">
                      {active.originalFilename || 'Sem arquivo vinculado'}
                    </p>
                  </div>
                  {active.noticeDocumentId && active.originalFilename && (
                    <button
                      type="button"
                      onClick={() =>
                        void adminApi.downloadDocument(
                          active.noticeDocumentId!,
                          active.originalFilename!,
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Abrir arquivo
                    </button>
                  )}
                </div>
                <div className="p-4 max-h-[540px] overflow-y-auto bg-slate-50/70">
                  {active.extractedText ? (
                    <pre className="whitespace-pre-wrap font-mono text-xs text-slate-700 leading-relaxed">
                      {active.extractedText}
                    </pre>
                  ) : (
                    <p className="text-sm text-slate-600">
                      Documento enviado em formato PDF binário. Utilize o botão{' '}
                      <strong>Abrir arquivo</strong> acima para conferir as páginas originais.
                    </p>
                  )}
                </div>
              </section>

              {/* Campos extraídos + evidências + ações */}
              <section className="xl:col-span-7 space-y-5">
                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
                        Informações extraídas
                      </h2>
                      <p className="text-xs text-slate-500">
                        <ExtractionStatusText status={active.status} /> · Modelo {active.modelName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setOnlyLowConfidence((prev) => !prev)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                          onlyLowConfidence
                            ? 'bg-amber-100 border-amber-300 text-amber-950'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Apenas baixa confiança ({active.lowConfidenceCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditMode((prev) => !prev)}
                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 text-[#0B1F3A] hover:bg-slate-50"
                      >
                        {editMode ? 'Visualizar evidências' : 'Corrigir JSON'}
                      </button>
                    </div>
                  </div>

                  {editMode ? (
                    <div className="p-4">
                      <textarea
                        rows={18}
                        value={draftJson}
                        onChange={(e) => setDraftJson(e.target.value)}
                        aria-label="JSON estruturado para correção"
                        className="w-full p-3 font-mono text-xs border border-slate-300 rounded-md leading-relaxed"
                      />
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 max-h-[440px] overflow-y-auto">
                      {visibleFields.map((row) => (
                        <FieldEvidenceRow key={row.label} label={row.label} field={row.field} />
                      ))}
                      {!onlyLowConfidence &&
                        payload.positions.map((pos, idx) => (
                          <div key={`pos-${idx}`} className="py-3.5 px-4 bg-white space-y-1">
                            <p className="text-xs font-semibold text-[#0B1F3A]">
                              Cargo extraído #{idx + 1} · Pág. {pos.title.sourcePage ?? 'n/i'} ·{' '}
                              Confiança {Math.round(pos.title.confidence * 100)}%
                            </p>
                            <p className="text-sm text-slate-900">
                              {pos.title.value} — {pos.vacancies.value} vaga(s) — {pos.salaryBrl.value} (
                              {pos.educationLevel.value})
                            </p>
                            <p className="text-xs text-slate-500">
                              Requisitos: {pos.requirements.value.join('; ') || 'Não informados'}
                            </p>
                          </div>
                        ))}
                      {!onlyLowConfidence &&
                        payload.subjects.map((sub, idx) => (
                          <div key={`sub-${idx}`} className="py-3 px-4 bg-white flex items-center justify-between text-xs">
                            <span className="text-slate-900 font-medium">{sub.name.value}</span>
                            <span className="font-mono tabular-nums text-slate-600">
                              {sub.questionCount.value} questões · peso {sub.weight.value} ·{' '}
                              {Math.round(sub.name.confidence * 100)}%
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Painel de decisão */}
                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                  <div>
                    <label htmlFor="rev-notes" className="block text-xs font-medium text-slate-700 mb-1">
                      Parecer do revisor (registrado no histórico)
                    </label>
                    <textarea
                      id="rev-notes"
                      rows={2}
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      placeholder="Descreva validações realizadas, divergências de página ou motivo da rejeição..."
                      className="w-full p-2.5 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('approved')}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#15803D] rounded-md hover:bg-[#166534] disabled:opacity-60"
                    >
                      Aprovar extração
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        if (!editMode) {
                          setEditMode(true);
                          return;
                        }
                        void handleDecision('corrected');
                      }}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-md hover:bg-[#1E40AF] disabled:opacity-60"
                    >
                      {editMode ? 'Salvar correção e aprovar' : 'Corrigir dados'}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('rejected')}
                      className="px-4 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-60"
                    >
                      Rejeitar
                    </button>
                  </div>

                  {active.reviews.length > 0 && (
                    <div className="pt-4 border-t border-slate-200 space-y-2">
                      <p className="text-xs font-semibold text-slate-700">Histórico de revisões</p>
                      {active.reviews.map((rv) => (
                        <p key={rv.id} className="text-xs text-slate-600">
                          <span className="font-mono">{formatDateTimeBR(rv.reviewedAt)}</span> ·{' '}
                          <strong>{rv.decision}</strong> por {rv.reviewerEmail || 'revisor'}
                          {rv.comments ? ` — "${rv.comments}"` : ''}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
