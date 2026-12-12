import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Link } from '../../context/RouterContext.tsx';
import { candidateApi } from '../../services/api.ts';
import {
  EDUCATION_LABELS,
  formatCurrencyBRL,
  formatDateBR,
  MODALITY_LABELS,
  TRACKING_STATUS_LABELS,
  type CandidateApplicationItem,
  type CompetitionModality,
  type TrackingStatus,
} from '../../types/domain.ts';
import {
  EmptyState,
  ErrorBanner,
  FeedbackBanner,
  LoadingRows,
  PageHeader,
  StatusText,
} from '../../components/ui/Primitives.tsx';

export const MyExamsPage: React.FC = () => {
  const [applications, setApplications] = useState<CandidateApplicationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    candidateApi
      .applications()
      .then((res) => setApplications(res.applications))
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao carregar concursos.'))
      .finally(() => setLoading(false));
  }, []);

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      {
        examId: string;
        examTitle: string;
        examStatus: CandidateApplicationItem['examStatus'];
        organizationName: string;
        organizationAcronym: string;
        examBoardAcronym: string | null;
        registrationEnd: string | null;
        examDate: string | null;
        isDemo: boolean;
        positions: CandidateApplicationItem[];
      }
    >();

    for (const app of applications) {
      const existing = map.get(app.examId);
      if (existing) {
        existing.positions.push(app);
      } else {
        map.set(app.examId, {
          examId: app.examId,
          examTitle: app.examTitle,
          examStatus: app.examStatus,
          organizationName: app.organizationName,
          organizationAcronym: app.organizationAcronym,
          examBoardAcronym: app.examBoardAcronym,
          registrationEnd: app.registrationEnd,
          examDate: app.examDate,
          isDemo: app.examIsDemo,
          positions: [app],
        });
      }
    }
    return Array.from(map.values());
  }, [applications]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Meus concursos"
        description="Visão consolidada dos concursos em que você acompanha um ou mais cargos."
        action={
          <Link
            to="/concursos"
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] whitespace-nowrap"
          >
            Adicionar concurso
          </Link>
        }
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingRows rows={3} />
      ) : grouped.length === 0 ? (
        <EmptyState
          title="Nenhum concurso acompanhado"
          description="Navegue pelo catálogo de concursos e selecione ao menos um cargo de interesse para acompanhá-lo aqui."
          action={
            <Link
              to="/concursos"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
            >
              Explorar catálogo
            </Link>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {grouped.map((g) => (
            <div key={g.examId} className="p-6 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">
                    {g.isDemo && (
                      <>
                        <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
                        <span className="mx-2" aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-medium text-slate-800">{g.organizationName}</span>
                    {g.examBoardAcronym && ` · Banca ${g.examBoardAcronym}`}
                    <span className="mx-2" aria-hidden="true">·</span>
                    <StatusText status={g.examStatus} />
                  </p>
                  <Link
                    to={`/concursos/${g.examId}`}
                    className="mt-1 block font-display text-lg font-semibold text-[#0B1F3A] hover:text-[#1D4ED8]"
                  >
                    {g.examTitle}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">
                    Inscrições até{' '}
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatDateBR(g.registrationEnd)}
                    </span>{' '}
                    · Prova:{' '}
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatDateBR(g.examDate)}
                    </span>
                  </p>
                </div>
                <Link
                  to={`/concursos/${g.examId}`}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1F3A] border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Abrir detalhes
                </Link>
              </div>
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-600">
                <span className="font-medium text-slate-800">Cargos acompanhados: </span>
                {g.positions.map((p) => `${p.positionTitle} (${MODALITY_LABELS[p.modality]})`).join(' · ')}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const MyPositionsPage: React.FC = () => {
  const [applications, setApplications] = useState<CandidateApplicationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await candidateApi.applications();
      setApplications(res.applications);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar cargos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePatch = async (
    id: string,
    patch: Partial<{
      modality: CompetitionModality;
      trackingStatus: TrackingStatus;
      registrationNumber: string | null;
      examCity: string | null;
    }>,
  ) => {
    setSavingId(id);
    setError(null);
    try {
      await candidateApi.updateApplication(id, patch);
      setApplications((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
      setFeedback('Acompanhamento atualizado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar cargo.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    setSavingId(id);
    setError(null);
    try {
      await candidateApi.removeApplication(id);
      setApplications((prev) => prev.filter((item) => item.id !== id));
      setFeedback(`Cargo "${title}" removido do seu acompanhamento.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao remover cargo.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Meus cargos"
        description="Gerencie a modalidade de concorrência, situação do acompanhamento e número de inscrição de cada cargo selecionado."
        action={
          <Link
            to="/concursos"
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] whitespace-nowrap"
          >
            Selecionar cargo
          </Link>
        }
      />

      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingRows rows={4} />
      ) : applications.length === 0 ? (
        <EmptyState
          title="Nenhum cargo selecionado"
          description="Abra um concurso no catálogo público, acesse a aba Cargos e clique em Selecionar cargo para iniciar o acompanhamento."
          action={
            <Link
              to="/concursos"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
            >
              Buscar concursos
            </Link>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {applications.map((app) => (
            <div key={app.id} className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">
                    {app.examIsDemo && (
                      <>
                        <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
                        <span className="mx-2" aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-medium text-slate-700">{app.organizationAcronym}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>{EDUCATION_LABELS[app.educationLevel]}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatCurrencyBRL(app.salaryCents)}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>Acompanhado desde {formatDateBR(app.trackedAt)}</span>
                  </p>
                  <h2 className="mt-1 font-display text-base font-semibold text-[#0B1F3A]">
                    <Link to={`/concursos/${app.examId}`} className="hover:text-[#1D4ED8]">
                      {app.positionTitle}
                    </Link>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{app.examTitle}</p>
                </div>
                <button
                  type="button"
                  disabled={savingId === app.id}
                  onClick={() => handleDelete(app.id, app.positionTitle)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remover
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Modalidade</label>
                  <select
                    value={app.modality}
                    disabled={savingId === app.id}
                    onChange={(e) =>
                      handlePatch(app.id, { modality: e.target.value as CompetitionModality })
                    }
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
                    value={app.trackingStatus}
                    disabled={savingId === app.id}
                    onChange={(e) =>
                      handlePatch(app.id, { trackingStatus: e.target.value as TrackingStatus })
                    }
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
                    Número de inscrição
                  </label>
                  <input
                    type="text"
                    defaultValue={app.registrationNumber ?? ''}
                    placeholder="Salvar ao sair do campo"
                    onBlur={(e) => {
                      const val = e.target.value.trim() || null;
                      if (val !== (app.registrationNumber ?? null)) {
                        void handlePatch(app.id, { registrationNumber: val });
                      }
                    }}
                    className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
