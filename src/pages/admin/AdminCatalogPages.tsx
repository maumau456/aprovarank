import React, { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Link } from '../../context/RouterContext.tsx';
import { adminApi, publicApi } from '../../services/api.ts';
import {
  BRAZILIAN_STATES,
  EDUCATION_LABELS,
  formatCurrencyBRL,
  formatDateBR,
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
  FeedbackBanner,
  LoadingRows,
  PageHeader,
} from '../../components/ui/Primitives.tsx';

// ==================== ÓRGÃOS ====================
export const AdminOrganizationsPage: React.FC = () => {
  const [rows, setRows] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [acronym, setAcronym] = useState('');
  const [sphere, setSphere] = useState<Sphere>('federal');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [website, setWebsite] = useState('');
  const [isDemo, setIsDemo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.organizations();
      setRows(res.organizations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar órgãos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminApi.createOrganization({
        name,
        acronym,
        sphere,
        state: state || null,
        city: city || null,
        area,
        website: website || null,
        isDemo,
      });
      setName('');
      setAcronym('');
      setCity('');
      setArea('');
      setWebsite('');
      setFeedback('Órgão cadastrado com sucesso.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar órgão.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, label: string) => {
    setError(null);
    try {
      await adminApi.deleteOrganization(id);
      setRows((prev) => prev.filter((r) => r.id !== id));
      setFeedback(`Órgão "${label}" removido.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao remover órgão.');
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gerenciar órgãos"
        description="Cadastre e mantenha os órgãos públicos das esferas federal, estadual e municipal."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">Novo órgão público</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Nome oficial</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Sigla</label>
            <input required value={acronym} onChange={(e) => setAcronym(e.target.value)} placeholder="Ex.: TCU" className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Esfera</label>
            <select value={sphere} onChange={(e) => setSphere(e.target.value as Sphere)} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              {(Object.keys(SPHERE_LABELS) as Sphere[]).map((s) => (
                <option key={s} value={s}>{SPHERE_LABELS[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">UF (opcional)</label>
            <select value={state} onChange={(e) => setState(e.target.value)} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              <option value="">Nacional</option>
              {BRAZILIAN_STATES.map((uf) => (
                <option key={uf} value={uf}>{uf}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Município</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Área de atuação</label>
            <input required value={area} onChange={(e) => setArea(e.target.value)} placeholder="Ex.: Controle" className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Site oficial</label>
            <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={isDemo} onChange={(e) => setIsDemo(e.target.checked)} />
            Identificar como registro de DEMONSTRAÇÃO
          </label>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60">
            {saving ? 'Salvando...' : 'Cadastrar órgão'}
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingRows rows={4} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Sigla</th>
                <th className="px-4 py-3">Órgão</th>
                <th className="px-4 py-3">Esfera / Local</th>
                <th className="px-4 py-3">Área</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-[#0B1F3A]">{o.acronym}</td>
                  <td className="px-4 py-3">
                    <span className="text-slate-900">{o.name}</span>
                    {o.isDemo && <span className="ml-2 text-xs font-mono text-[#B45309]">DEMONSTRAÇÃO</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {SPHERE_LABELS[o.sphere]}
                    {o.state ? ` · ${o.state}` : ''}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{o.area}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(o.id, o.acronym)}
                      className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir
                    </button>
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

// ==================== BANCAS ====================
export const AdminBoardsPage: React.FC = () => {
  const [rows, setRows] = useState<ExamBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [acronym, setAcronym] = useState('');
  const [website, setWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [isDemo, setIsDemo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.examBoards();
      setRows(res.examBoards);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar bancas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminApi.createExamBoard({
        name,
        acronym,
        website: website || null,
        description: description || null,
        isDemo,
      });
      setName('');
      setAcronym('');
      setWebsite('');
      setDescription('');
      setFeedback('Banca cadastrada com sucesso.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar banca.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gerenciar bancas organizadoras"
        description="Mantenha o cadastro centralizado das bancas responsáveis pelos certames."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">Nova banca organizadora</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Nome da banca</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Sigla</label>
            <input required value={acronym} onChange={(e) => setAcronym(e.target.value)} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Site oficial</label>
            <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Observações / perfil de prova</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={isDemo} onChange={(e) => setIsDemo(e.target.checked)} />
            Identificar como registro de DEMONSTRAÇÃO
          </label>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60">
            {saving ? 'Salvando...' : 'Cadastrar banca'}
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingRows rows={3} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {rows.map((b) => (
            <div key={b.id} className="px-5 py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#0B1F3A]">
                  <span className="font-mono">{b.acronym}</span> — {b.name}
                  {b.isDemo && <span className="ml-2 text-xs font-mono font-normal text-[#B45309]">DEMONSTRAÇÃO</span>}
                </p>
                {b.description && <p className="text-xs text-slate-600 mt-0.5">{b.description}</p>}
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminApi.deleteExamBoard(b.id);
                    setRows((prev) => prev.filter((item) => item.id !== b.id));
                    setFeedback(`Banca "${b.acronym}" removida.`);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Erro ao remover banca.');
                  }
                }}
                className="text-xs text-red-700 hover:underline shrink-0"
              >
                Excluir
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== CONCURSOS ====================
export const AdminExamsPage: React.FC = () => {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [boards, setBoards] = useState<ExamBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    organizationId: '',
    examBoardId: '',
    title: '',
    code: '',
    sphere: 'federal' as Sphere,
    state: '',
    city: '',
    area: '',
    educationLevel: 'superior' as EducationLevel,
    status: 'previsto' as ExamStatus,
    totalVacancies: '0',
    minSalary: '0',
    maxSalary: '0',
    registrationStart: '',
    registrationEnd: '',
    examDate: '',
    officialUrl: '',
    summary: '',
    isDemo: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, oRes, bRes] = await Promise.all([
        publicApi.exams(),
        adminApi.organizations(),
        adminApi.examBoards(),
      ]);
      setExams(eRes.exams);
      setOrgs(oRes.organizations);
      setBoards(bRes.examBoards);
      if (oRes.organizations[0]) {
        setForm((prev) => (prev.organizationId ? prev : { ...prev, organizationId: oRes.organizations[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar concursos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminApi.createExam({
        organizationId: form.organizationId,
        examBoardId: form.examBoardId || null,
        title: form.title,
        code: form.code || null,
        sphere: form.sphere,
        state: form.state || null,
        city: form.city || null,
        area: form.area,
        educationLevels: [form.educationLevel],
        status: form.status,
        totalVacancies: Number(form.totalVacancies) || 0,
        minSalaryCents: Math.round((Number(form.minSalary) || 0) * 100),
        maxSalaryCents: Math.round((Number(form.maxSalary) || 0) * 100),
        registrationStart: form.registrationStart || null,
        registrationEnd: form.registrationEnd || null,
        examDate: form.examDate || null,
        officialUrl: form.officialUrl || null,
        summary: form.summary || null,
        isDemo: form.isDemo,
      });
      setForm((prev) => ({ ...prev, title: '', code: '', summary: '', officialUrl: '' }));
      setFeedback('Concurso cadastrado e registrado na auditoria.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar concurso.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gerenciar concursos"
        description="Crie novos certames, atualize situações do ciclo de vida e audite vínculos com órgãos e bancas."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">Cadastrar novo concurso</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Título do concurso</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Órgão</label>
            <select required value={form.organizationId} onChange={(e) => setForm({ ...form, organizationId: e.target.value })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>{o.acronym} — {o.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Banca</label>
            <select value={form.examBoardId} onChange={(e) => setForm({ ...form, examBoardId: e.target.value })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              <option value="">A definir</option>
              {boards.map((b) => (
                <option key={b.id} value={b.id}>{b.acronym}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Esfera</label>
            <select value={form.sphere} onChange={(e) => setForm({ ...form, sphere: e.target.value as Sphere })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              {(Object.keys(SPHERE_LABELS) as Sphere[]).map((s) => (
                <option key={s} value={s}>{SPHERE_LABELS[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">UF</label>
            <select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              <option value="">Nacional</option>
              {BRAZILIAN_STATES.map((uf) => (
                <option key={uf} value={uf}>{uf}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Área</label>
            <input required value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="Ex.: Fiscal" className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Situação</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ExamStatus })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              {(Object.keys(STATUS_LABELS) as ExamStatus[]).map((st) => (
                <option key={st} value={st}>{STATUS_LABELS[st]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Escolaridade principal</label>
            <select value={form.educationLevel} onChange={(e) => setForm({ ...form, educationLevel: e.target.value as EducationLevel })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              {(Object.keys(EDUCATION_LABELS) as EducationLevel[]).map((l) => (
                <option key={l} value={l}>{EDUCATION_LABELS[l]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Vagas totais</label>
            <input type="number" min={0} value={form.totalVacancies} onChange={(e) => setForm({ ...form, totalVacancies: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Salário mín. (R$)</label>
            <input type="number" min={0} step="0.01" value={form.minSalary} onChange={(e) => setForm({ ...form, minSalary: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Salário máx. (R$)</label>
            <input type="number" min={0} step="0.01" value={form.maxSalary} onChange={(e) => setForm({ ...form, maxSalary: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Início inscrições</label>
            <input type="date" value={form.registrationStart} onChange={(e) => setForm({ ...form, registrationStart: e.target.value })} className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Fim inscrições</label>
            <input type="date" value={form.registrationEnd} onChange={(e) => setForm({ ...form, registrationEnd: e.target.value })} className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Data da prova</label>
            <input type="date" value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">URL do edital oficial</label>
            <input type="url" value={form.officialUrl} onChange={(e) => setForm({ ...form, officialUrl: e.target.value })} placeholder="https://..." className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">Resumo</label>
            <textarea rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full p-2.5 text-sm border border-slate-300 rounded-md" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={form.isDemo} onChange={(e) => setForm({ ...form, isDemo: e.target.checked })} />
            Identificar explicitamente como DEMONSTRAÇÃO
          </label>
          <button type="submit" disabled={saving || orgs.length === 0} className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60">
            {saving ? 'Salvando...' : 'Criar concurso'}
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingRows rows={4} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Concurso</th>
                <th className="px-4 py-3">Órgão / Banca</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3 text-right">Vagas</th>
                <th className="px-4 py-3">Prova</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {exams.map((ex) => (
                <tr key={ex.id}>
                  <td className="px-4 py-3">
                    <Link to={`/concursos/${ex.id}`} className="font-medium text-[#0B1F3A] hover:text-[#1D4ED8]">
                      {ex.title}
                    </Link>
                    {ex.isDemo && <p className="text-[11px] font-mono text-[#B45309]">DEMONSTRAÇÃO</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {ex.organizationAcronym} · {ex.examBoardAcronym ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Situação de ${ex.title}`}
                      value={ex.status}
                      onChange={async (e) => {
                        const status = e.target.value as ExamStatus;
                        try {
                          await adminApi.updateExamStatus(ex.id, status);
                          setExams((prev) => prev.map((item) => (item.id === ex.id ? { ...item, status } : item)));
                          setFeedback('Situação atualizada.');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Erro ao atualizar situação.');
                        }
                      }}
                      className="h-8 px-2 text-xs border border-slate-300 rounded bg-white"
                    >
                      {(Object.keys(STATUS_LABELS) as ExamStatus[]).map((st) => (
                        <option key={st} value={st}>{STATUS_LABELS[st]}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{ex.totalVacancies}</td>
                  <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-600">{formatDateBR(ex.examDate)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminApi.deleteExam(ex.id);
                          setExams((prev) => prev.filter((item) => item.id !== ex.id));
                          setFeedback(`Concurso excluído.`);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Erro ao excluir concurso.');
                        }
                      }}
                      className="text-xs text-red-700 hover:underline"
                    >
                      Excluir
                    </button>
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

// ==================== CARGOS ====================
export const AdminPositionsPage: React.FC = () => {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [rows, setRows] = useState<
    Array<{
      id: string;
      examId: string;
      examTitle: string;
      code: string | null;
      title: string;
      educationLevel: EducationLevel;
      salaryCents: number;
      workloadHours: number;
      totalVacancies: number;
      immediateVacancies: number;
      reserveVacancies: number;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [form, setForm] = useState({
    examId: '',
    code: '',
    title: '',
    educationLevel: 'superior' as EducationLevel,
    salary: '0',
    workloadHours: '40',
    immediateVacancies: '10',
    reserveVacancies: '5',
    workLocation: '',
    requirementText: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, pRes] = await Promise.all([publicApi.exams(), adminApi.positions()]);
      setExams(eRes.exams);
      setRows(pRes.positions);
      if (eRes.exams[0]) {
        setForm((prev) => (prev.examId ? prev : { ...prev, examId: eRes.exams[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar cargos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminApi.createPosition({
        examId: form.examId,
        code: form.code || null,
        title: form.title,
        educationLevel: form.educationLevel,
        salaryCents: Math.round((Number(form.salary) || 0) * 100),
        workloadHours: Number(form.workloadHours) || 40,
        immediateVacancies: Number(form.immediateVacancies) || 0,
        reserveVacancies: Number(form.reserveVacancies) || 0,
        workLocation: form.workLocation || null,
        requirementText: form.requirementText.trim() || undefined,
      });
      setForm((prev) => ({ ...prev, code: '', title: '', requirementText: '' }));
      setFeedback('Cargo cadastrado com sucesso.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar cargo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gerenciar cargos"
        description="Estruture cargos, escolaridade, remuneração, vagas imediatas, cadastro reserva e requisitos principais."
      />
      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">Novo cargo</h2>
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
            <label className="block text-xs font-medium text-slate-600 mb-1">Código</label>
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Ex.: C01" className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Escolaridade</label>
            <select value={form.educationLevel} onChange={(e) => setForm({ ...form, educationLevel: e.target.value as EducationLevel })} className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white">
              {(Object.keys(EDUCATION_LABELS) as EducationLevel[]).map((l) => (
                <option key={l} value={l}>{EDUCATION_LABELS[l]}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Nome do cargo</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Remuneração (R$)</label>
            <input type="number" min={0} step="0.01" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border border-slate-300 rounded-md" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Imediatas</label>
              <input type="number" min={0} value={form.immediateVacancies} onChange={(e) => setForm({ ...form, immediateVacancies: e.target.value })} className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">CR</label>
              <input type="number" min={0} value={form.reserveVacancies} onChange={(e) => setForm({ ...form, reserveVacancies: e.target.value })} className="w-full h-9 px-2.5 text-sm font-mono border border-slate-300 rounded-md" />
            </div>
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">Requisito principal (opcional)</label>
            <input value={form.requirementText} onChange={(e) => setForm({ ...form, requirementText: e.target.value })} placeholder="Ex.: Diploma de nível superior em qualquer área reconhecido pelo MEC." className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving || exams.length === 0} className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60">
            {saving ? 'Salvando...' : 'Cadastrar cargo'}
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingRows rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState title="Nenhum cargo cadastrado" description="Cadastre cargos usando o formulário acima." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Cargo</th>
                <th className="px-4 py-3">Concurso</th>
                <th className="px-4 py-3">Escolaridade</th>
                <th className="px-4 py-3 text-right">Remuneração</th>
                <th className="px-4 py-3 text-right">Vagas</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium text-[#0B1F3A]">
                    {p.code ? <span className="font-mono text-xs text-slate-500 mr-2">{p.code}</span> : null}
                    {p.title}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">{p.examTitle}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{EDUCATION_LABELS[p.educationLevel]}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrencyBRL(p.salaryCents)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {p.immediateVacancies} + {p.reserveVacancies} CR
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminApi.deletePosition(p.id);
                          setRows((prev) => prev.filter((item) => item.id !== p.id));
                          setFeedback('Cargo removido.');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Erro ao remover cargo.');
                        }
                      }}
                      className="text-xs text-red-700 hover:underline"
                    >
                      Excluir
                    </button>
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
