import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RotateCcw, Search } from 'lucide-react';
import { Link, useRouter } from '../../context/RouterContext.tsx';
import { publicApi, type ExamSearchFilters } from '../../services/api.ts';
import {
  BRAZILIAN_STATES,
  EDUCATION_LABELS,
  formatDateBR,
  formatSalaryRange,
  SPHERE_LABELS,
  STATUS_LABELS,
  type EducationLevel,
  type ExamBoard,
  type ExamStatus,
  type ExamSummary,
  type Organization,
  type Sphere,
} from '../../types/domain.ts';
import {
  EmptyState,
  ErrorBanner,
  LoadingRows,
  PageHeader,
  StatusText,
} from '../../components/ui/Primitives.tsx';

const INITIAL_FILTERS: ExamSearchFilters = {
  q: '',
  sphere: '',
  state: '',
  organizationId: '',
  examBoardId: '',
  educationLevel: '',
  minSalary: '',
  maxSalary: '',
  status: '',
  area: '',
};

export const ExamsCatalogPage: React.FC = () => {
  const { searchParams } = useRouter();
  const [filters, setFilters] = useState<ExamSearchFilters>(() => ({
    ...INITIAL_FILTERS,
    q: searchParams.get('q') ?? '',
    sphere: searchParams.get('sphere') ?? '',
    status: searchParams.get('status') ?? '',
  }));
  const [options, setOptions] = useState<{
    organizations: Organization[];
    examBoards: ExamBoard[];
    areas: string[];
  }>({ organizations: [], examBoards: [], areas: [] });
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    publicApi
      .filters()
      .then(setOptions)
      .catch((err) => console.error(err));
  }, []);

  const fetchExams = useCallback(async (activeFilters: ExamSearchFilters) => {
    setLoading(true);
    setError(null);
    try {
      const res = await publicApi.exams(activeFilters);
      setExams(res.exams);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao consultar concursos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchExams(filters);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [filters, fetchExams]);

  const updateField = (key: keyof ExamSearchFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  const hasActiveFilters = Object.values(filters).some((v) => Boolean(v?.trim()));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <PageHeader
        title="Catálogo de concursos públicos"
        description="Pesquise por nome do concurso, órgão, banca ou cargo e combine filtros por esfera, estado, escolaridade, faixa salarial, área de atuação e situação."
        action={
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {loading ? 'Consultando...' : `${exams.length} resultado(s)`}
          </span>
        }
      />

      {/* Search & Filter Panel */}
      <section
        aria-label="Filtros de busca"
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filters.q ?? ''}
              onChange={(e) => updateField('q', e.target.value)}
              placeholder="Pesquisar por concurso, órgão, sigla, banca ou cargo..."
              aria-label="Pesquisar concurso, órgão ou cargo"
              className="w-full h-10 pl-10 pr-4 text-sm border border-slate-300 rounded-md bg-[#F8FAFC] focus:bg-white focus:border-[#0B1F3A] focus:outline-none"
            />
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpar filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="f-sphere" className="block text-xs font-medium text-slate-600 mb-1">
              Esfera
            </label>
            <select
              id="f-sphere"
              value={filters.sphere ?? ''}
              onChange={(e) => updateField('sphere', e.target.value)}
              className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Todas as esferas</option>
              {(Object.keys(SPHERE_LABELS) as Sphere[]).map((s) => (
                <option key={s} value={s}>
                  {SPHERE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-state" className="block text-xs font-medium text-slate-600 mb-1">
              Estado (UF)
            </label>
            <select
              id="f-state"
              value={filters.state ?? ''}
              onChange={(e) => updateField('state', e.target.value)}
              className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Todos os estados</option>
              {BRAZILIAN_STATES.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-org" className="block text-xs font-medium text-slate-600 mb-1">
              Órgão
            </label>
            <select
              id="f-org"
              value={filters.organizationId ?? ''}
              onChange={(e) => updateField('organizationId', e.target.value)}
              className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Todos os órgãos</option>
              {options.organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.acronym} — {o.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-board" className="block text-xs font-medium text-slate-600 mb-1">
              Banca organizadora
            </label>
            <select
              id="f-board"
              value={filters.examBoardId ?? ''}
              onChange={(e) => updateField('examBoardId', e.target.value)}
              className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Todas as bancas</option>
              {options.examBoards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.acronym} — {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-edu" className="block text-xs font-medium text-slate-600 mb-1">
              Escolaridade
            </label>
            <select
              id="f-edu"
              value={filters.educationLevel ?? ''}
              onChange={(e) => updateField('educationLevel', e.target.value)}
              className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Todas as escolaridades</option>
              {(Object.keys(EDUCATION_LABELS) as EducationLevel[]).map((level) => (
                <option key={level} value={level}>
                  {EDUCATION_LABELS[level]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-status" className="block text-xs font-medium text-slate-600 mb-1">
              Situação
            </label>
            <select
              id="f-status"
              value={filters.status ?? ''}
              onChange={(e) => updateField('status', e.target.value)}
              className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Todas as situações</option>
              {(Object.keys(STATUS_LABELS) as ExamStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-area" className="block text-xs font-medium text-slate-600 mb-1">
              Área de atuação
            </label>
            <select
              id="f-area"
              value={filters.area ?? ''}
              onChange={(e) => updateField('area', e.target.value)}
              className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Todas as áreas</option>
              {options.areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="f-min" className="block text-xs font-medium text-slate-600 mb-1">
                Salário mín. (R$)
              </label>
              <input
                id="f-min"
                type="number"
                min={0}
                step={500}
                value={filters.minSalary ?? ''}
                onChange={(e) => updateField('minSalary', e.target.value)}
                placeholder="0"
                className="w-full h-9 px-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md bg-white"
              />
            </div>
            <div>
              <label htmlFor="f-max" className="block text-xs font-medium text-slate-600 mb-1">
                Salário máx. (R$)
              </label>
              <input
                id="f-max"
                type="number"
                min={0}
                step={500}
                value={filters.maxSalary ?? ''}
                onChange={(e) => updateField('maxSalary', e.target.value)}
                placeholder="30000"
                className="w-full h-9 px-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md bg-white"
              />
            </div>
          </div>
        </div>
      </section>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingRows rows={5} />
      ) : exams.length === 0 ? (
        <EmptyState
          title="Nenhum concurso encontrado"
          description="Ajuste ou limpe os filtros selecionados para visualizar todos os concursos cadastrados na plataforma."
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
              >
                Limpar filtros
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {exams.map((exam) => (
            <article key={exam.id} className="p-5 sm:p-6 hover:bg-slate-50/60 transition-colors">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    {exam.isDemo && (
                      <>
                        <span className="font-mono font-semibold text-[#B45309]">DEMONSTRAÇÃO</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-medium text-slate-800">{exam.organizationName}</span>
                    <span aria-hidden="true">·</span>
                    <span>Banca: {exam.examBoardAcronym ?? 'A definir'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {SPHERE_LABELS[exam.sphere]}
                      {exam.city || exam.state
                        ? ` (${[exam.city, exam.state].filter(Boolean).join(' / ')})`
                        : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <StatusText status={exam.status} />
                  </div>

                  <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
                    <Link to={`/concursos/${exam.id}`} className="hover:text-[#1D4ED8] transition-colors">
                      {exam.title}
                    </Link>
                  </h2>

                  {exam.summary && (
                    <p className="text-sm text-slate-600 line-clamp-2 max-w-3xl">{exam.summary}</p>
                  )}

                  <dl className="pt-2 grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2 text-xs">
                    <div>
                      <dt className="text-slate-500">Vagas / Cargos</dt>
                      <dd className="mt-0.5 font-mono tabular-nums font-medium text-slate-900">
                        {exam.totalVacancies} vagas · {exam.positionsCount ?? 0} cargo(s)
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Remuneração</dt>
                      <dd className="mt-0.5 font-mono tabular-nums font-medium text-slate-900">
                        {formatSalaryRange(exam.minSalaryCents, exam.maxSalaryCents)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Prazo de inscrição</dt>
                      <dd className="mt-0.5 font-mono tabular-nums font-medium text-slate-900">
                        {formatDateBR(exam.registrationEnd)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Data da prova</dt>
                      <dd className="mt-0.5 font-mono tabular-nums font-medium text-slate-900">
                        {formatDateBR(exam.examDate)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <Link
                    to={`/concursos/${exam.id}`}
                    className="inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] transition-colors whitespace-nowrap"
                  >
                    Ver detalhes e cargos
                  </Link>
                  {exam.officialUrl && (
                    <a
                      href={exam.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0B1F3A] whitespace-nowrap"
                    >
                      Edital oficial
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
