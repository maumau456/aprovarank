import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { candidateApi } from '../../services/api.ts';
import {
  BRAZILIAN_STATES,
  EDUCATION_LABELS,
  formatDateTimeBR,
  MODALITY_LABELS,
  ROLE_LABELS,
  SPHERE_LABELS,
  type CompetitionModality,
  type EducationLevel,
  type Sphere,
} from '../../types/domain.ts';
import { ErrorBanner, FeedbackBanner, PageHeader } from '../../components/ui/Primitives.tsx';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.profile?.phone ?? '');
  const [state, setState] = useState(user?.profile?.state ?? '');
  const [city, setCity] = useState(user?.profile?.city ?? '');
  const [educationLevel, setEducationLevel] = useState<string>(user?.profile?.educationLevel ?? '');
  const [targetSphere, setTargetSphere] = useState<string>(user?.profile?.targetSphere ?? '');
  const [targetArea, setTargetArea] = useState(user?.profile?.targetArea ?? '');
  const [preferredModality, setPreferredModality] = useState<string>(
    user?.profile?.preferredModality ?? 'ampla_concorrencia',
  );
  const [bio, setBio] = useState(user?.profile?.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await candidateApi.updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        state: state || null,
        city: city.trim() || null,
        educationLevel: (educationLevel || null) as EducationLevel | null,
        targetSphere: (targetSphere || null) as Sphere | null,
        targetArea: targetArea.trim() || null,
        preferredModality: preferredModality as CompetitionModality,
        bio: bio.trim() || null,
      });
      await refreshUser();
      setFeedback('Perfil salvo com sucesso.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader
        title="Meu perfil"
        description={`Conta: ${user?.email} · Nível de acesso: ${user ? ROLE_LABELS[user.role] : 'Candidato'}`}
      />

      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="p-name" className="block text-xs font-medium text-slate-700 mb-1">
              Nome completo
            </label>
            <input
              id="p-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label htmlFor="p-phone" className="block text-xs font-medium text-slate-700 mb-1">
              Telefone (opcional)
            </label>
            <input
              id="p-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(11) 99999-9999"
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label htmlFor="p-edu" className="block text-xs font-medium text-slate-700 mb-1">
              Escolaridade
            </label>
            <select
              id="p-edu"
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Selecionar</option>
              {(Object.keys(EDUCATION_LABELS) as EducationLevel[]).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {EDUCATION_LABELS[lvl]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="p-uf" className="block text-xs font-medium text-slate-700 mb-1">
              Estado (UF)
            </label>
            <select
              id="p-uf"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Selecionar</option>
              {BRAZILIAN_STATES.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="p-city" className="block text-xs font-medium text-slate-700 mb-1">
              Município
            </label>
            <input
              id="p-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label htmlFor="p-sphere" className="block text-xs font-medium text-slate-700 mb-1">
              Esfera de interesse principal
            </label>
            <select
              id="p-sphere"
              value={targetSphere}
              onChange={(e) => setTargetSphere(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Todas</option>
              {(Object.keys(SPHERE_LABELS) as Sphere[]).map((s) => (
                <option key={s} value={s}>
                  {SPHERE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="p-mod" className="block text-xs font-medium text-slate-700 mb-1">
              Modalidade preferencial
            </label>
            <select
              id="p-mod"
              value={preferredModality}
              onChange={(e) => setPreferredModality(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md bg-white"
            >
              {(Object.keys(MODALITY_LABELS) as CompetitionModality[]).map((m) => (
                <option key={m} value={m}>
                  {MODALITY_LABELS[m]}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="p-area" className="block text-xs font-medium text-slate-700 mb-1">
              Área de foco
            </label>
            <input
              id="p-area"
              type="text"
              value={targetArea}
              onChange={(e) => setTargetArea(e.target.value)}
              placeholder="Ex.: Judiciária, Fiscal, Controle, Tecnologia da Informação"
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="p-bio" className="block text-xs font-medium text-slate-700 mb-1">
              Observações de planejamento (privado)
            </label>
            <textarea
              id="p-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60"
          >
            {saving ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [notifyNewNotices, setNotifyNewNotices] = useState(
    user?.profile?.notifyNewNotices ?? true,
  );
  const [notifyExamDates, setNotifyExamDates] = useState(user?.profile?.notifyExamDates ?? true);
  const [notifyOfficialResults, setNotifyOfficialResults] = useState(
    user?.profile?.notifyOfficialResults ?? true,
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const savePrefs = async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await candidateApi.updateProfile({
        notifyNewNotices,
        notifyExamDates,
        notifyOfficialResults,
      });
      await refreshUser();
      setFeedback('Preferências de notificação atualizadas.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar preferências.');
    } finally {
      setBusy(false);
    }
  };

  const handleConsent = async () => {
    setBusy(true);
    setError(null);
    try {
      await candidateApi.acceptLgpd();
      await refreshUser();
      setFeedback('Consentimento LGPD registrado com carimbo de data e hora.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar consentimento.');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    setBusy(true);
    setError(null);
    try {
      const blob = await candidateApi.exportLgpdData();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aprovarank-meus-dados-lgpd.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setFeedback('Arquivo JSON com seus dados exportado com sucesso.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao exportar dados.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader
        title="Configurações e privacidade (LGPD)"
        description="Gerencie alertas internos e exerça seus direitos de transparência e portabilidade previstos na Lei nº 13.709/2018."
      />

      {feedback && <FeedbackBanner message={feedback} onDismiss={() => setFeedback(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
          Preferências de notificação
        </h2>
        <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={notifyNewNotices}
            onChange={(e) => setNotifyNewNotices(e.target.checked)}
            className="mt-1 rounded border-slate-300"
          />
          <span>Novos editais e retificações vinculados aos meus concursos acompanhados.</span>
        </label>
        <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={notifyExamDates}
            onChange={(e) => setNotifyExamDates(e.target.checked)}
            className="mt-1 rounded border-slate-300"
          />
          <span>Lembretes de encerramento de inscrição e data provável de prova.</span>
        </label>
        <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={notifyOfficialResults}
            onChange={(e) => setNotifyOfficialResults(e.target.checked)}
            className="mt-1 rounded border-slate-300"
          />
          <span>Aviso quando um resultado oficial for importado para um cargo acompanhado.</span>
        </label>
        <div className="pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={savePrefs}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60"
          >
            Salvar preferências
          </button>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
          Proteção de dados pessoais (LGPD)
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Seus dados cadastrais, cargos acompanhados e respostas pessoais de gabarito são utilizados
          exclusivamente para operar a plataforma e nunca são compartilhados em rankings públicos.
        </p>
        <p className="text-xs text-slate-500">
          Consentimento registrado:{' '}
          <span className="font-mono text-slate-800">
            {user?.lgpdConsentAt ? formatDateTimeBR(user.lgpdConsentAt) : 'Ainda não registrado'}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {!user?.lgpdConsentAt && (
            <button
              type="button"
              disabled={busy}
              onClick={handleConsent}
              className="px-4 py-2 text-sm font-medium text-white bg-[#15803D] rounded-md hover:bg-[#166534] disabled:opacity-60"
            >
              Registrar ciência e consentimento
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0B1F3A] border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            Exportar meus dados (JSON)
          </button>
        </div>
      </section>
    </div>
  );
};
