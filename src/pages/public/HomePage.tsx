import React, { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Search } from 'lucide-react';
import { Link, useRouter } from '../../context/RouterContext.tsx';
import { publicApi } from '../../services/api.ts';
import {
  formatDateBR,
  formatSalaryRange,
  NOTICE_TYPE_LABELS,
  SPHERE_LABELS,
  type ExamNoticeItem,
  type ExamSummary,
} from '../../types/domain.ts';
import { ErrorBanner, LoadingRows, MetricStrip, StatusText } from '../../components/ui/Primitives.tsx';

const HERO_IMAGE = '/src/assets/images/hero_civic_architecture_1797037074431.jpg';
const STUDY_IMAGE = '/src/assets/images/study_desk_editorial_1797037075428.jpg';

export const HomePage: React.FC = () => {
  const { navigate } = useRouter();
  const [query, setQuery] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studyImgFailed, setStudyImgFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    stats: {
      totalExams: number;
      openRegistrations: number;
      totalVacancies: number;
      totalOrganizations: number;
      totalNotices: number;
      totalOfficialResults: number;
    };
    featuredExams: ExamSummary[];
    recentNotices: ExamNoticeItem[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    publicApi
      .overview()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Erro ao carregar dados.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/concursos?q=${encodeURIComponent(trimmed)}` : '/concursos');
  };

  return (
    <div>
      {/* Hero section — 2-column balanced architectural split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#1D4ED8]">
                Concursos federais, estaduais e municipais
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.2rem,3.9vw,3.4rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#0B1F3A] text-balance">
                Seu desempenho. Sua posição. Seu próximo cargo.
              </h1>
              <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
                Centralize editais brasileiros em um só ambiente, acompanhe cargos por modalidade de
                concorrência, confira sua pontuação com base no gabarito e consulte classificações
                exclusivamente oficiais.
              </p>

              <form onSubmit={handleSearch} className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-xl">
                <label htmlFor="home-search" className="sr-only">
                  Pesquisar concurso, órgão ou cargo
                </label>
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="home-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por concurso, órgão ou cargo..."
                    className="w-full h-11 pl-10 pr-4 text-sm bg-[#F8FAFC] border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#0B1F3A] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="h-11 px-5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] transition-colors whitespace-nowrap shrink-0"
                >
                  Buscar concursos
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                <span>Classificação exclusivamente oficial</span>
                <span aria-hidden="true">·</span>
                <span>Editais revisados por equipe antes da publicação</span>
                <span aria-hidden="true">·</span>
                <Link to="/concursos" className="text-[#0B1F3A] font-medium hover:underline">
                  Ver catálogo completo
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] w-full rounded-lg overflow-hidden border border-slate-200 bg-[#0B1F3A]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Arquitetura cívica brasileira contemporânea em concreto branco e espelho d'água sob céu azul-marinho"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-end p-8 bg-gradient-to-br from-[#0B1F3A] via-[#122E54] to-[#1B4173] text-white">
                    <p className="font-display text-lg font-semibold">
                      Base nacional estruturada para concursos públicos brasileiros
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width KPI strip below the hero split */}
          <div className="mt-10">
            <MetricStrip
              items={[
                {
                  label: 'Concursos na base',
                  value: loading ? '—' : data?.stats.totalExams ?? 0,
                  hint: 'Inclui registros marcados como demonstração',
                },
                {
                  label: 'Inscrições abertas',
                  value: loading ? '—' : data?.stats.openRegistrations ?? 0,
                  hint: 'Situação atual no catálogo',
                  tone: 'positive',
                },
                {
                  label: 'Vagas mapeadas',
                  value: loading ? '—' : (data?.stats.totalVacancies ?? 0).toLocaleString('pt-BR'),
                  hint: 'Somatório imediato e cadastro reserva',
                  tone: 'cobalt',
                },
                {
                  label: 'Resultados oficiais importados',
                  value: loading ? '—' : data?.stats.totalOfficialResults ?? 0,
                  hint: 'Nunca exibimos rankings estimados',
                },
              ]}
            />
          </div>
        </div>
      </section>

      {/* Featured catalog rows */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1F3A]">
              Concursos cadastrados na plataforma
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Os exemplos iniciais são fictícios e rotulados explicitamente como DEMONSTRAÇÃO para
              exploração dos fluxos do sistema.
            </p>
          </div>
          <Link
            to="/concursos"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B1F3A] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
          >
            Abrir busca avançada
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {error && <ErrorBanner message={error} />}
        {loading ? (
          <LoadingRows rows={4} />
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            {(data?.featuredExams ?? []).map((exam) => (
              <div
                key={exam.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    {exam.isDemo && (
                      <>
                        <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-medium text-slate-700">{exam.organizationAcronym}</span>
                    {exam.examBoardAcronym && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Banca {exam.examBoardAcronym}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      {SPHERE_LABELS[exam.sphere]}
                      {exam.state ? ` / ${exam.state}` : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <StatusText status={exam.status} />
                  </div>

                  <Link
                    to={`/concursos/${exam.id}`}
                    className="block font-display text-base font-semibold text-[#0B1F3A] hover:text-[#1D4ED8] transition-colors"
                  >
                    {exam.title}
                  </Link>

                  <p className="text-xs text-slate-500">
                    Área: {exam.area}
                    <span className="mx-2" aria-hidden="true">·</span>
                    Inscrições até{' '}
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatDateBR(exam.registrationEnd)}
                    </span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    Prova prevista:{' '}
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatDateBR(exam.examDate)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-6 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <div className="text-left lg:text-right">
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#0B1F3A]">
                      {formatSalaryRange(exam.minSalaryCents, exam.maxSalaryCents)}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500">
                      {exam.totalVacancies} vagas
                    </p>
                  </div>
                  <Link
                    to={`/concursos/${exam.id}`}
                    className="px-3.5 py-2 text-xs font-medium text-[#0B1F3A] border border-slate-300 rounded-md hover:bg-[#0B1F3A] hover:text-white hover:border-[#0B1F3A] transition-colors whitespace-nowrap"
                  >
                    Ver detalhes
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Numbered institutional principles + editorial photo */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-5">
              <div className="h-72 lg:h-full min-h-[300px] rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                {!studyImgFailed ? (
                  <img
                    src={STUDY_IMAGE}
                    alt="Mesa de estudos organizada com cadernos de prova impressos, fichário azul-marinho e caneta metálica sob luz natural"
                    referrerPolicy="no-referrer"
                    onError={() => setStudyImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-100 flex items-center justify-center p-6 text-sm text-slate-500">
                    Organização documental e rastreabilidade por edital
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A] text-balance">
                Rigor documental em cada etapa do concurso
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                A arquitetura da APROVARANK separa com precisão o acompanhamento pessoal do candidato
                dos atos publicados oficialmente por órgãos e bancas organizadoras.
              </p>

              <div className="mt-8 divide-y divide-slate-200 border-t border-slate-200">
                <div className="py-5">
                  <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
                    01. Interpretação de editais com evidência e revisão humana
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Os PDFs de editais e retificações são processados em servidor pela API Gemini
                    gerando JSON validado com página de origem, trecho literal e grau de confiança.
                    Nenhum dado é publicado automaticamente sem aprovação de um revisor.
                  </p>
                </div>
                <div className="py-5">
                  <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
                    02. Acompanhamento individual por cargo e modalidade
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Selecione um ou mais cargos de interesse, registre sua modalidade de concorrência
                    (ampla, PcD, PPP, indígena, quilombola ou hipossuficiente) e salve sua conferência
                    de gabarito de forma privada e organizada.
                  </p>
                </div>
                <div className="py-5">
                  <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
                    03. Classificação exclusivamente oficial
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Não operamos rankings colaborativos ou estimados. A plataforma distingue
                    claramente a nota calculada pelo candidato da nota e da classificação publicadas
                    em fonte oficial, com data, versão e critérios de desempate.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recent notices */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-[#0B1F3A]">
              Últimos editais e retificações versionados
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Histórico ordenado por data de publicação e versão documental.
            </p>
          </div>
          <Link
            to="/editais"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B1F3A] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
          >
            Consultar todos os editais
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {(data?.recentNotices ?? []).map((notice) => (
            <div
              key={notice.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  {notice.isDemo && (
                    <>
                      <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="font-medium text-slate-700">
                    {NOTICE_TYPE_LABELS[notice.noticeType]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">v{notice.version}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatDateBR(notice.publishedAt)}</span>
                </div>
                <Link
                  to={`/concursos/${notice.examId}`}
                  className="mt-1 block text-sm font-semibold text-[#0B1F3A] hover:text-[#1D4ED8] truncate"
                >
                  {notice.title}
                </Link>
              </div>
              {notice.officialUrl && (
                <a
                  href={notice.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0B1F3A] whitespace-nowrap shrink-0"
                >
                  Fonte oficial
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
