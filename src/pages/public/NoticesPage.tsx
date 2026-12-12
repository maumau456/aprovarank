import React, { useEffect, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { Link } from '../../context/RouterContext.tsx';
import { publicApi } from '../../services/api.ts';
import {
  formatDateBR,
  NOTICE_TYPE_LABELS,
  type ExamNoticeItem,
  type NoticeType,
} from '../../types/domain.ts';
import { EmptyState, ErrorBanner, LoadingRows, PageHeader } from '../../components/ui/Primitives.tsx';

export const NoticesPage: React.FC = () => {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [notices, setNotices] = useState<Array<ExamNoticeItem & { organizationAcronym: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoading(true);
      publicApi
        .notices(q, type)
        .then((res) => {
          setNotices(res.notices);
          setError(null);
        })
        .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao listar editais.'))
        .finally(() => setLoading(false));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [q, type]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <PageHeader
        title="Consulta de editais e retificações"
        description="Acompanhe editais de abertura, retificações, prorrogações, gabaritos e homologações organizados por versão e data oficial."
      />

      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por número do edital, título ou órgão..."
            className="w-full h-10 pl-10 pr-4 text-sm border border-slate-300 rounded-md bg-[#F8FAFC] focus:bg-white focus:border-[#0B1F3A] focus:outline-none"
          />
        </div>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          aria-label="Filtrar por tipo de documento"
          className="h-10 px-3 text-sm border border-slate-300 rounded-md bg-white sm:w-56"
        >
          <option value="">Todos os tipos</option>
          {(Object.keys(NOTICE_TYPE_LABELS) as NoticeType[]).map((t) => (
            <option key={t} value={t}>
              {NOTICE_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} />}
      {loading ? (
        <LoadingRows rows={5} />
      ) : notices.length === 0 ? (
        <EmptyState
          title="Nenhum edital encontrado"
          description="Tente alterar o termo pesquisado ou selecionar outro tipo documental."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {notices.map((n) => (
            <div key={n.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <p className="text-xs text-slate-500">
                  {n.isDemo && (
                    <>
                      <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
                      <span className="mx-2" aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="font-medium text-slate-800">{n.organizationAcronym}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{NOTICE_TYPE_LABELS[n.noticeType]}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Versão {n.version}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatDateBR(n.publishedAt)}</span>
                </p>
                <h2 className="font-display text-base font-semibold text-[#0B1F3A]">{n.title}</h2>
                {n.summary && <p className="text-sm text-slate-600">{n.summary}</p>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  to={`/concursos/${n.examId}`}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1F3A] border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                >
                  Abrir concurso
                </Link>
                {n.officialUrl && (
                  <a
                    href={n.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0B1F3A] whitespace-nowrap"
                  >
                    Fonte
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
