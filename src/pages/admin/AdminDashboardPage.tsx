import React, { useEffect, useState } from 'react';
import { Link } from '../../context/RouterContext.tsx';
import { adminApi } from '../../services/api.ts';
import {
  formatDateTimeBR,
  SPHERE_LABELS,
  STATUS_LABELS,
  type ExamStatus,
  type Sphere,
} from '../../types/domain.ts';
import {
  ErrorBanner,
  HorizontalBarChart,
  LoadingRows,
  MetricStrip,
  PageHeader,
} from '../../components/ui/Primitives.tsx';

export const AdminDashboardPage: React.FC = () => {
  const [data, setData] = useState<{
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
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .dashboard()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao carregar painel administrativo.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Painel administrativo"
        description="Visão operacional do catálogo, fila de revisão humana de extrações por IA, resultados oficiais importados e trilha de auditoria."
        action={
          <Link
            to="/admin/revisoes"
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] whitespace-nowrap"
          >
            Abrir fila de revisões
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
                label: 'Concursos cadastrados',
                value: data.counts.exams,
                hint: `${data.counts.organizations} órgão(s) · ${data.counts.examBoards} banca(s)`,
              },
              {
                label: 'Cargos estruturados',
                value: data.counts.positions,
                hint: `${data.counts.notices} edital(is) versionado(s)`,
                tone: 'cobalt',
              },
              {
                label: 'Extrações pendentes',
                value: data.counts.pendingExtractions,
                hint: 'Aguardando aprovação humana',
              },
              {
                label: 'Resultados oficiais',
                value: data.counts.officialResults,
                hint: `${data.counts.users} usuário(s) cadastrado(s)`,
                tone: data.counts.officialResults > 0 ? 'positive' : 'default',
              },
            ]}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <HorizontalBarChart
              title="Concursos por esfera federativa"
              subtitle="Distribuição entre federal, estadual e municipal"
              data={data.bySphere.map((row) => ({
                label: SPHERE_LABELS[row.sphere] ?? row.sphere,
                value: row.count,
                secondary: `${row.vacancies} vagas`,
                color:
                  row.sphere === 'federal'
                    ? '#0B1F3A'
                    : row.sphere === 'estadual'
                      ? '#1D4ED8'
                      : '#16A34A',
              }))}
            />
            <HorizontalBarChart
              title="Concursos por situação"
              subtitle="Estado atual do ciclo de vida no catálogo"
              data={data.byStatus.map((row) => ({
                label: STATUS_LABELS[row.status] ?? row.status,
                value: row.count,
                color: row.status === 'inscricoes_abertas' ? '#16A34A' : '#0B1F3A',
              }))}
            />
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">
                Últimos registros de auditoria
              </h2>
              <Link to="/admin/auditoria" className="text-xs font-medium text-[#1D4ED8] hover:underline">
                Ver histórico completo
              </Link>
            </div>
            {data.recentLogs.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">
                Nenhuma operação administrativa registrada ainda.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200">
                {data.recentLogs.map((log) => (
                  <li
                    key={log.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="text-slate-800 truncate">{log.summary}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {log.action} · {log.actorEmail || 'sistema'}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {formatDateTimeBR(log.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
};
