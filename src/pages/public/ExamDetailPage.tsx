import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, ExternalLink } from 'lucide-react';
import { Link, useRouter } from '../../context/RouterContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { candidateApi, publicApi } from '../../services/api.ts';
import {
  EDUCATION_LABELS,
  formatCurrencyBRL,
  formatDateBR,
  formatSalaryRange,
  MODALITY_LABELS,
  NOTICE_TYPE_LABELS,
  SPHERE_LABELS,
  TRACKING_STATUS_LABELS,
  type CompetitionModality,
  type ExamDetail,
  type TrackingStatus,
} from '../../types/domain.ts';
import {
  EmptyState,
  ErrorBanner,
  FeedbackBanner,
  LoadingRows,
  MetricStrip,
  StatusText,
} from '../../components/ui/Primitives.tsx';

type TabKey =
  | 'visao-geral'
  | 'cargos'
  | 'vagas'
  | 'requisitos'
  | 'etapas'
  | 'disciplinas'
  | 'editais'
  | 'provas'
  | 'resultados';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'visao-geral', label: 'Visão geral' },
  { key: 'cargos', label: 'Cargos' },
  { key: 'vagas', label: 'Vagas' },
  { key: 'requisitos', label: 'Requisitos' },
  { key: 'etapas', label: 'Etapas' },
  { key: 'disciplinas', label: 'Disciplinas' },
  { key: 'editais', label: 'Editais e retificações' },
  { key: 'provas', label: 'Provas e gabaritos' },
  { key: 'resultados', label: 'Resultados oficiais' },
];

const STAGE_CHARACTER_LABELS: Record<string, string> = {
  eliminatoria: 'Eliminatória',
  classificatoria: 'Classificatória',
  eliminatoria_e_classificatoria: 'Eliminatória e classificatória',
};

export const ExamDetailPage: React.FC<{ examId: string }> = ({ examId }) => {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('visao-geral');
  const [trackedIds, setTrackedIds] = useState<Set<string>>(new Set());
  const [selectingPosId, setSelectingPosId] = useState<string | null>(null);
  const [modality, setModality] = useState<CompetitionModality>('ampla_concorrencia');
  const [trackingStatus, setTrackingStatus] = useState<TrackingStatus>('interessado');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [examCity, setExamCity] = useState('');
  const [savingTrack, setSavingTrack] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    publicApi
      .examDetail(examId)
      .then((res) => {
        if (active) setExam(res.exam);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Concurso não encontrado.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [examId]);

  useEffect(() => {
    if (!user) {
      setTrackedIds(new Set());
      return;
    }
    candidateApi
      .applications()
      .then((res) => {
        setTrackedIds(new Set(res.applications.map((a) => a.positionId)));
      })
      .catch(() => {});
  }, [user]);

  const handleTrackSubmit = async (e: React.FormEvent, positionId: string, positionTitle: string) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setSavingTrack(true);
    setError(null);
    try {
      await candidateApi.trackPosition({
        examId: exam!.id,
        positionId,
        modality,
        trackingStatus,
        registrationNumber: registrationNumber.trim() || null,
        examCity: examCity.trim() || null,
      });
      setTrackedIds((prev) => new Set(prev).add(positionId));
      setSelectingPosId(null);
      setRegistrationNumber('');
      setExamCity('');
      setFeedback(`Cargo "${positionTitle}" salvo em Meus cargos.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o cargo.');
    } finally {
      setSavingTrack(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <LoadingRows rows={6} />
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <ErrorBanner message={error || 'Concurso não encontrado.'} />
        <Link to="/concursos" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B1F3A] hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Voltar para o catálogo
        </Link>
      </div>
    );
  }

  const allVacancies = exam.positions.flatMap((p) =>
    p.vacancies.map((v) => ({ ...v, positionTitle: p.title, positionCode: p.code })),
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <Link
          to="/concursos"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0B1F3A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar ao catálogo
        </Link>

        <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
          {exam.isDemo && (
            <>
              <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="font-medium text-slate-800">
            {exam.organizationName} ({exam.organizationAcronym})
          </span>
          <span aria-hidden="true">·</span>
          <span>Banca: {exam.examBoardName ?? 'A definir'}</span>
          <span aria-hidden="true">·</span>
          <span>
            {SPHERE_LABELS[exam.sphere]}
            {exam.city || exam.state ? ` · ${[exam.city, exam.state].filter(Boolean).join(' / ')}` : ''}
          </span>
          <span aria-hidden="true">·</span>
          <StatusText status={exam.status} />
        </div>

        <div className="mt-2 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A] text-balance">
            {exam.title}
          </h1>
          <div className="flex items-center gap-3 shrink-0">
            {exam.officialUrl && (
              <a
                href={exam.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#0B1F3A] border border-slate-300 bg-white rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                Acessar edital oficial
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
            <button
              type="button"
              onClick={() => setTab('cargos')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] whitespace-nowrap"
            >
              Acompanhar cargo
            </button>
          </div>
        </div>
      </div>

      {exam.isDemo && (
        <FeedbackBanner
          kind="info"
          message="Este registro é fictício e destina-se exclusivamente à DEMONSTRAÇÃO da plataforma APROVARANK. Ele não representa um concurso público oficial em andamento."
        />
      )}
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <MetricStrip
        items={[
          { label: 'Vagas totais', value: exam.totalVacancies, hint: `${exam.positions.length} cargo(s) cadastrado(s)` },
          {
            label: 'Remuneração',
            value: formatSalaryRange(exam.minSalaryCents, exam.maxSalaryCents),
            hint: 'Valores em reais (BRL)',
            tone: 'cobalt',
          },
          {
            label: 'Término das inscrições',
            value: formatDateBR(exam.registrationEnd),
            hint: `Início: ${formatDateBR(exam.registrationStart)}`,
          },
          {
            label: 'Data prevista da prova',
            value: formatDateBR(exam.examDate),
            hint: exam.officialResults.length > 0 ? 'Resultado oficial disponível' : 'Aguardando resultado oficial',
            tone: exam.officialResults.length > 0 ? 'positive' : 'default',
          },
        ]}
      />

      {/* 9-tab navigation */}
      <div className="border-b border-slate-200 overflow-x-auto">
        <nav className="flex items-center gap-1 min-w-max" aria-label="Seções do concurso">
          {TABS.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`px-3.5 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0B1F3A] text-[#0B1F3A] font-semibold'
                    : 'border-transparent text-slate-600 hover:text-[#0B1F3A] hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab panels */}
      {tab === 'visao-geral' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">Resumo do concurso</h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {exam.summary || 'Sem resumo descritivo cadastrado para este concurso.'}
            </p>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Código / Edital de referência</dt>
                <dd className="mt-1 font-mono text-slate-900">{exam.code || 'Não informado'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Área de atuação</dt>
                <dd className="mt-1 text-slate-900">{exam.area}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Escolaridades contempladas</dt>
                <dd className="mt-1 text-slate-900">
                  {(exam.educationLevels ?? []).length > 0
                    ? exam.educationLevels
                        .map((lvl) => EDUCATION_LABELS[lvl as keyof typeof EDUCATION_LABELS] ?? lvl)
                        .join(' · ')
                    : 'Conforme cargo'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Localidade</dt>
                <dd className="mt-1 text-slate-900">
                  {[exam.city, exam.state].filter(Boolean).join(' / ') || 'Abrangência nacional'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
              Situação da classificação oficial
            </h2>
            {exam.officialResults.length === 0 ? (
              <p className="text-sm text-slate-600 leading-relaxed">
                <strong className="font-semibold text-[#B45309]">Aguardando resultado oficial.</strong>{' '}
                Assim que o órgão ou a banca publicar a lista oficial e a equipe realizar a
                importação auditada, as posições serão disponibilizadas na aba Resultados oficiais.
              </p>
            ) : (
              <p className="text-sm text-[#15803D] font-medium">
                {exam.officialResults.length} publicação(ões) oficial(is) disponível(is) para consulta.
              </p>
            )}
            <div className="pt-4 border-t border-slate-200 space-y-2 text-xs text-slate-500">
              <p>Editais e retificações: {exam.notices.length}</p>
              <p>Etapas estruturadas: {exam.stages.length}</p>
              <p>Disciplinas mapeadas: {exam.subjects.length}</p>
              <p>Gabaritos cadastrados: {exam.answerKeys.length}</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'cargos' && (
        <div className="space-y-4">
          {exam.positions.length === 0 ? (
            <EmptyState
              title="Nenhum cargo cadastrado"
              description="Os cargos deste concurso ainda serão incluídos após a revisão administrativa do edital."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {exam.positions.map((pos) => {
                const isTracked = trackedIds.has(pos.id);
                const isOpen = selectingPosId === pos.id;
                return (
                  <div key={pos.id} className="p-6 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <p className="text-xs text-slate-500">
                          {pos.code && (
                            <>
                              <span className="font-mono font-medium text-slate-700">{pos.code}</span>
                              <span className="mx-2" aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{EDUCATION_LABELS[pos.educationLevel]}</span>
                          <span className="mx-2" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{pos.workloadHours}h/semana</span>
                          {pos.workLocation && (
                            <>
                              <span className="mx-2" aria-hidden="true">·</span>
                              <span>{pos.workLocation}</span>
                            </>
                          )}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                          {pos.title}
                        </h3>
                        {pos.description && (
                          <p className="text-sm text-slate-600 max-w-3xl">{pos.description}</p>
                        )}
                        <p className="text-xs text-slate-600 pt-1">
                          Remuneração:{' '}
                          <span className="font-mono tabular-nums font-semibold text-[#0B1F3A]">
                            {formatCurrencyBRL(pos.salaryCents)}
                          </span>
                          <span className="mx-2" aria-hidden="true">·</span>
                          Vagas:{' '}
                          <span className="font-mono tabular-nums font-semibold text-[#0B1F3A]">
                            {pos.totalVacancies} ({pos.immediateVacancies} imediatas + {pos.reserveVacancies} CR)
                          </span>
                          {pos.registrationFeeCents > 0 && (
                            <>
                              <span className="mx-2" aria-hidden="true">·</span>
                              Taxa:{' '}
                              <span className="font-mono tabular-nums">
                                {formatCurrencyBRL(pos.registrationFeeCents)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (!user) {
                              navigate('/login');
                              return;
                            }
                            setSelectingPosId(isOpen ? null : pos.id);
                          }}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            isTracked
                              ? 'border border-[#15803D] text-[#15803D] bg-white hover:bg-emerald-50'
                              : 'bg-[#0B1F3A] text-white hover:bg-[#122E54]'
                          }`}
                        >
                          {isTracked && <Check className="h-3.5 w-3.5" />}
                          {isTracked ? 'Acompanhando (editar)' : 'Selecionar cargo'}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <form
                        onSubmit={(e) => handleTrackSubmit(e, pos.id, pos.title)}
                        className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
                      >
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Modalidade de concorrência
                          </label>
                          <select
                            value={modality}
                            onChange={(e) => setModality(e.target.value as CompetitionModality)}
                            className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
                          >
                            {(Object.keys(MODALITY_LABELS) as CompetitionModality[]).map((m) => (
                              <option key={m} value={m}>
                                {MODALITY_LABELS[m]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Situação do acompanhamento
                          </label>
                          <select
                            value={trackingStatus}
                            onChange={(e) => setTrackingStatus(e.target.value as TrackingStatus)}
                            className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
                          >
                            {(Object.keys(TRACKING_STATUS_LABELS) as TrackingStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {TRACKING_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Nº de inscrição (opcional)
                          </label>
                          <input
                            type="text"
                            value={registrationNumber}
                            onChange={(e) => setRegistrationNumber(e.target.value)}
                            placeholder="Para vincular resultado oficial"
                            className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={savingTrack}
                            className="flex-1 h-9 px-4 text-xs font-medium text-white bg-[#15803D] rounded-md hover:bg-[#166534] disabled:opacity-60"
                          >
                            {savingTrack ? 'Salvando...' : 'Confirmar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectingPosId(null)}
                            className="h-9 px-3 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50"
                          >
                            Cancelar
                          </button>
                        </div>
                      </form>
                    )}

                    {((pos.evaluationRules && pos.evaluationRules.length > 0) ||
                      (pos.eliminationCriteria && pos.eliminationCriteria.length > 0) ||
                      (pos.tiebreakerCriteria && pos.tiebreakerCriteria.length > 0)) && (
                      <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-600">
                        <div>
                          <p className="font-semibold text-slate-800 mb-1.5">Regras de avaliação</p>
                          <ul className="space-y-1 list-disc pl-4">
                            {(pos.evaluationRules ?? []).map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800 mb-1.5">Critérios de eliminação</p>
                          <ul className="space-y-1 list-disc pl-4">
                            {(pos.eliminationCriteria ?? []).map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800 mb-1.5">Critérios de desempate</p>
                          <ol className="space-y-1 list-decimal pl-4">
                            {(pos.tiebreakerCriteria ?? []).map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'vagas' && (
        allVacancies.length === 0 ? (
          <EmptyState
            title="Quadro detalhado de vagas indisponível"
            description="A distribuição por modalidade de concorrência será publicada após revisão do edital."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Cargo</th>
                  <th className="px-4 py-3">Modalidade</th>
                  <th className="px-4 py-3">Lotação</th>
                  <th className="px-4 py-3 text-right">Imediatas</th>
                  <th className="px-4 py-3 text-right">Cadastro reserva</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {allVacancies.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-[#0B1F3A]">{v.positionTitle}</td>
                    <td className="px-4 py-3 text-slate-700">{v.modalityLabel}</td>
                    <td className="px-4 py-3 text-slate-600">{v.location || 'Conforme edital'}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{v.immediateCount}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{v.reserveCount}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#0B1F3A]">
                      {v.immediateCount + v.reserveCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'requisitos' && (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {exam.positions.map((pos) => (
            <div key={pos.id} className="p-6">
              <h3 className="font-display text-base font-semibold text-[#0B1F3A]">{pos.title}</h3>
              {pos.requirements.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">
                  Sem requisitos detalhados cadastrados para este cargo.
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  {pos.requirements.map((req) => (
                    <li key={req.id} className="flex flex-col sm:flex-row sm:gap-2">
                      <span className="font-medium text-slate-900 shrink-0">{req.category}:</span>
                      <span>
                        {req.description}{' '}
                        <span className="text-xs text-slate-500">
                          ({req.isMandatory ? 'Obrigatório' : 'Complementar'})
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'etapas' && (
        exam.stages.length === 0 ? (
          <EmptyState
            title="Nenhuma etapa cadastrada"
            description="As fases e datas do cronograma oficial aparecerão aqui assim que cadastradas."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Ordem</th>
                  <th className="px-4 py-3">Etapa</th>
                  <th className="px-4 py-3">Caráter</th>
                  <th className="px-4 py-3">Data prevista</th>
                  <th className="px-4 py-3 text-right">Pontuação máx.</th>
                  <th className="px-4 py-3 text-right">Mínimo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {exam.stages.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-500">{st.stageOrder}ª</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#0B1F3A]">{st.name}</p>
                      {st.description && <p className="text-xs text-slate-500 mt-0.5">{st.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {STAGE_CHARACTER_LABELS[st.character] ?? st.character}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                      {formatDateBR(st.scheduledDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {st.maxScore ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {st.minPassingScore ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'disciplinas' && (
        exam.subjects.length === 0 ? (
          <EmptyState
            title="Nenhuma disciplina cadastrada"
            description="A grade de disciplinas, pesos e conteúdo programático será listada nesta aba."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Disciplina</th>
                  <th className="px-4 py-3">Bloco / Área</th>
                  <th className="px-4 py-3 text-right">Questões</th>
                  <th className="px-4 py-3 text-right">Peso</th>
                  <th className="px-4 py-3 text-right">Penalidade por erro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {exam.subjects.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#0B1F3A]">{sub.name}</p>
                      {sub.syllabus && <p className="text-xs text-slate-500 mt-0.5 max-w-xl">{sub.syllabus}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{sub.knowledgeArea}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{sub.questionCount}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{sub.weight}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {sub.wrongAnswerPenalty > 0 ? `-${sub.wrongAnswerPenalty}` : 'Sem desconto'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'editais' && (
        exam.notices.length === 0 ? (
          <EmptyState
            title="Nenhum edital publicado"
            description="Editais de abertura e retificações versionadas aparecerão nesta seção."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            {exam.notices.map((n) => (
              <div key={n.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {n.isDemo && (
                      <>
                        <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
                        <span className="mx-2" aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-medium text-slate-700">{NOTICE_TYPE_LABELS[n.noticeType]}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Versão {n.version}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="font-mono">{n.noticeNumber}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatDateBR(n.publishedAt)}</span>
                  </p>
                  <h3 className="mt-1 font-display text-base font-semibold text-[#0B1F3A]">{n.title}</h3>
                  {n.summary && <p className="mt-1 text-sm text-slate-600">{n.summary}</p>}
                </div>
                {n.officialUrl && (
                  <a
                    href={n.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1F3A] border border-slate-300 px-3 py-2 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    Abrir link oficial
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'provas' && (
        exam.answerKeys.length === 0 ? (
          <EmptyState
            title="Nenhum gabarito cadastrado"
            description="Quando a banca divulgar o gabarito preliminar ou definitivo, ele ficará disponível aqui para conferência pessoal na área do candidato."
          />
        ) : (
          <div className="space-y-4">
            {exam.answerKeys.map((key) => (
              <div key={key.id} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      Gabarito {key.keyType} · Versão {key.version} · Publicado em{' '}
                      <span className="font-mono tabular-nums">{formatDateBR(key.publishedAt)}</span>
                      {key.wrongAnswerPenalty > 0 && ` · Penalidade por erro: -${key.wrongAnswerPenalty}`}
                    </p>
                    <h3 className="mt-1 font-display text-base font-semibold text-[#0B1F3A]">
                      {key.bookletCode || 'Caderno Único'}
                    </h3>
                  </div>
                  <Link
                    to={user ? '/app/provas' : '/login'}
                    className="px-3.5 py-2 text-xs font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] whitespace-nowrap shrink-0"
                  >
                    Conferir minhas respostas
                  </Link>
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                  {Object.entries(key.answers)
                    .sort((a, b) => Number(a[0]) - Number(b[0]))
                    .map(([num, ans]) => (
                      <div
                        key={num}
                        className="border border-slate-200 rounded px-2 py-1.5 text-center bg-slate-50/70"
                      >
                        <div className="text-[11px] font-mono text-slate-500">{num}</div>
                        <div className="text-xs font-mono font-semibold text-[#0B1F3A]">
                          {ans === 'X' ? 'ANUL' : ans}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'resultados' && (
        exam.officialResults.length === 0 ? (
          <EmptyState
            title="Aguardando resultado oficial"
            description="A APROVARANK publica exclusivamente classificações baseadas em listas oficiais divulgadas pelo órgão ou banca organizadora. Não exibimos rankings estimados ou colaborativos."
          />
        ) : (
          <div className="space-y-6">
            {exam.officialResults.map((res) => (
              <div key={res.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {res.isDemo && (
                        <>
                          <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
                          <span className="mx-2" aria-hidden="true">·</span>
                        </>
                      )}
                      Resultado oficial ({res.resultType}) · Versão {res.version} · Publicado em{' '}
                      <span className="font-mono tabular-nums">{formatDateBR(res.publishedAt)}</span>
                    </p>
                    <h3 className="mt-1 font-display text-base font-semibold text-[#0B1F3A]">
                      {res.positionTitle} — {res.resultStage}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">Fonte: {res.sourceName}</p>
                  </div>
                  <a
                    href={res.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1F3A] border border-slate-300 px-3 py-2 rounded-md hover:bg-slate-50 whitespace-nowrap"
                  >
                    Verificar fonte oficial
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Posição</th>
                        <th className="px-4 py-2.5">Inscrição</th>
                        <th className="px-4 py-2.5">Candidato</th>
                        <th className="px-4 py-2.5">Modalidade</th>
                        <th className="px-4 py-2.5 text-right">Objetiva</th>
                        <th className="px-4 py-2.5 text-right">Final oficial</th>
                        <th className="px-4 py-2.5">Situação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(res.rankings ?? []).map((rk) => (
                        <tr key={rk.id}>
                          <td className="px-4 py-2.5 font-mono tabular-nums font-semibold text-[#0B1F3A]">
                            {rk.officialPosition}º
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                            {rk.registrationNumber}
                          </td>
                          <td className="px-4 py-2.5 text-slate-900">{rk.candidateDisplayName}</td>
                          <td className="px-4 py-2.5 text-slate-600">{MODALITY_LABELS[rk.modality]}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {rk.objectiveScore.toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[#15803D]">
                            {rk.finalOfficialScore.toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700">{rk.situation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
};
