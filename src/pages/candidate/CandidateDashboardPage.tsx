import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from '../../context/RouterContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { candidateApi, type CandidateDashboardData } from '../../services/api.ts';
import {
  formatDateBR,
  formatDateTimeBR,
  NOTICE_TYPE_LABELS,
  ROLE_LABELS,
  TRACKING_STATUS_LABELS,
} from '../../types/domain.ts';
import {
  EmptyState,
  ErrorBanner,
  LoadingRows,
  MetricStrip,
  PageHeader,
} from '../../components/ui/Primitives.tsx';

export const CandidateDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<CandidateDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    candidateApi
      .dashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Erro ao carregar dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const firstName = (user?.fullName || user?.email || 'Candidato').split(' ')[0];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Olá, ${firstName}`}
        description={`Perfil ${user ? ROLE_LABELS[user.role] : 'Candidato'} · Acompanhe seus concursos, próximas datas, conferências pessoais de gabarito e publicações oficiais.`}
        action={
          <Link
            to="/concursos"
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] whitespace-nowrap"
          >
            Selecionar novos cargos
          </Link>
        }
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingRows rows={5} />
      ) : !data ? null : (
        <>
          <MetricStrip
            items={[
              {
                label: 'Concursos acompanhados',
                value: data.metrics.trackedExamsCount,
                hint: 'Editais com ao menos 1 cargo salvo',
              },
              {
                label: 'Cargos selecionados',
                value: data.metrics.selectedPositionsCount,
                hint: 'Com modalidade de concorrência',
                tone: 'cobalt',
              },
              {
                label: 'Aguardando resultado oficial',
                value: data.metrics.waitingResultsCount,
                hint: `${data.metrics.correctedExamsCount} conferência(s) pessoal(is)`,
              },
              {
                label: 'Resultados oficiais disponíveis',
                value: data.metrics.officialResultsAvailableCount,
                hint: `${data.metrics.openRegistrationsCount} edital(is) com inscrição aberta`,
                tone: data.metrics.officialResultsAvailableCount > 0 ? 'positive' : 'default',
              },
            ]}
          />

          {data.metrics.selectedPositionsCount === 0 && (
            <EmptyState
              title="Comece acompanhando seu primeiro cargo"
              description="Você ainda não selecionou nenhum cargo no catálogo. Explore os concursos disponíveis, abra a aba Cargos e escolha sua modalidade de concorrência para ativar o acompanhamento de datas, provas e resultados oficiais."
              action={
                <Link
                  to="/concursos"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
                >
                  Ir para o catálogo de concursos
                </Link>
              }
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Próximas datas importantes */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
                  Próximas datas importantes
                </h2>
                <Link to="/app/concursos" className="text-xs font-medium text-[#1D4ED8] hover:underline">
                  Meus concursos
                </Link>
              </div>
              {data.upcomingDates.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">
                  Nenhuma data vinculada. Selecione um cargo para exibir prazos de inscrição e datas de prova.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {data.upcomingDates.map((d, idx) => (
                    <li key={`${d.examId}-${d.kind}-${idx}`} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <Link
                          to={`/concursos/${d.examId}`}
                          className="text-sm font-medium text-[#0B1F3A] hover:text-[#1D4ED8] block truncate"
                        >
                          {d.label}
                        </Link>
                        <p className="text-xs text-slate-500 truncate">{d.examTitle}</p>
                      </div>
                      <span className="font-mono text-xs tabular-nums font-medium text-slate-800 shrink-0">
                        {formatDateBR(d.date)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Concursos com inscrições abertas */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
                  Concursos com inscrições abertas
                </h2>
                <Link
                  to="/concursos?status=inscricoes_abertas"
                  className="text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  Ver todos
                </Link>
              </div>
              {data.openExams.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">
                  Nenhum concurso com inscrições abertas cadastrado no momento.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {data.openExams.map((ex) => (
                    <li key={ex.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {ex.isDemo && (
                            <>
                              <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{ex.organizationAcronym}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{ex.totalVacancies} vagas</span>
                        </p>
                        <Link
                          to={`/concursos/${ex.id}`}
                          className="text-sm font-medium text-[#0B1F3A] hover:text-[#1D4ED8] block truncate mt-0.5"
                        >
                          {ex.title}
                        </Link>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-[#15803D] shrink-0">
                        até {formatDateBR(ex.registrationEnd)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Histórico de provas corrigidas (nota calculada pelo candidato) */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
                  Histórico de conferências pessoais
                </h2>
                <Link to="/app/provas" className="text-xs font-medium text-[#1D4ED8] hover:underline">
                  Corrigir prova
                </Link>
              </div>
              {data.correctedScores.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">
                  Nenhuma prova conferida ainda. Quando houver gabarito cadastrado para um cargo acompanhado, você poderá registrar suas respostas em Minhas provas.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {data.correctedScores.map((item) => (
                    <li key={item.score.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B1F3A] truncate">{item.positionTitle}</p>
                        <p className="text-xs text-slate-500 truncate">
                          Nota calculada pelo candidato · {item.score.correctCount} acerto(s),{' '}
                          {item.score.wrongCount} erro(s), {item.score.blankCount} em branco
                        </p>
                      </div>
                      <span className="font-mono text-sm font-semibold tabular-nums text-[#0B1F3A] shrink-0">
                        {item.score.weightedScore.toFixed(2)} pts
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Resultados oficiais disponíveis / aguardando */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
                  Resultados oficiais e atividades recentes
                </h2>
                <Link to="/app/resultados" className="text-xs font-medium text-[#1D4ED8] hover:underline">
                  Ver resultados
                </Link>
              </div>
              {data.availableOfficialResults.length === 0 && data.waitingResults.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">
                  Aguardando resultado oficial. Nenhuma classificação oficial foi publicada para os cargos selecionados.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {data.availableOfficialResults.map((app) => (
                    <li key={app.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B1F3A] truncate">{app.positionTitle}</p>
                        <p className="text-xs text-[#15803D]">
                          Resultado oficial disponível
                          {app.officialMatch ? ` · Posição: ${app.officialMatch.officialPosition}º` : ''}
                        </p>
                      </div>
                      <Link
                        to={`/concursos/${app.examId}`}
                        className="text-xs font-medium text-[#0B1F3A] hover:underline shrink-0"
                      >
                        Consultar
                      </Link>
                    </li>
                  ))}
                  {data.waitingResults.map((app) => (
                    <li key={app.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B1F3A] truncate">{app.positionTitle}</p>
                        <p className="text-xs text-[#B45309]">Aguardando resultado oficial</p>
                      </div>
                      <span className="text-xs text-slate-500 shrink-0">
                        {TRACKING_STATUS_LABELS[app.trackingStatus]}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Últimas atualizações dos editais */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
                Últimas atualizações de editais
              </h2>
              <Link
                to="/editais"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Ver todos
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <ul className="divide-y divide-slate-200">
              {data.recentNotices.map((n) => (
                <li key={n.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/concursos/${n.examId}`}
                      className="text-sm font-medium text-[#0B1F3A] hover:text-[#1D4ED8] block truncate"
                    >
                      {n.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {n.isDemo && 'DEMONSTRAÇÃO · '}
                      {NOTICE_TYPE_LABELS[n.noticeType]} · Versão {n.version}
                    </p>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                    {formatDateBR(n.publishedAt)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {data.recentApplications.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
                  Atividade recente nos seus cargos
                </h2>
              </div>
              <ul className="divide-y divide-slate-200">
                {data.recentApplications.map((app) => (
                  <li key={app.id} className="px-5 py-3 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-slate-700 truncate">
                      <strong className="font-medium text-[#0B1F3A]">{app.positionTitle}</strong> ({app.organizationAcronym}) — {TRACKING_STATUS_LABELS[app.trackingStatus]}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {formatDateTimeBR(app.updatedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
};
