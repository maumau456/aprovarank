import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Link } from '../../context/RouterContext.tsx';
import { candidateApi } from '../../services/api.ts';
import {
  formatDateBR,
  formatDateTimeBR,
  MODALITY_LABELS,
  type CandidateApplicationItem,
} from '../../types/domain.ts';
import {
  EmptyState,
  ErrorBanner,
  FeedbackBanner,
  LoadingRows,
  PageHeader,
} from '../../components/ui/Primitives.tsx';

export const MyTestsPage: React.FC = () => {
  const [applications, setApplications] = useState<CandidateApplicationItem[]>([]);
  const [keys, setKeys] = useState<
    Array<{
      id: string;
      examId: string;
      positionId: string | null;
      keyType: 'preliminar' | 'definitivo';
      version: number;
      bookletCode: string | null;
      publishedAt: string | null;
      answers: Record<string, string>;
      wrongAnswerPenalty: number;
    }>
  >([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [selectedKeyId, setSelectedKeyId] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([candidateApi.applications(), candidateApi.answerKeys()])
      .then(([appRes, keyRes]) => {
        setApplications(appRes.applications);
        setKeys(keyRes.answerKeys);
        const firstWithKey = appRes.applications.find((a) =>
          keyRes.answerKeys.some((k) => k.examId === a.examId),
        );
        if (firstWithKey) {
          setSelectedAppId(firstWithKey.id);
          const matchingKey = keyRes.answerKeys.find((k) => k.examId === firstWithKey.examId);
          if (matchingKey) setSelectedKeyId(matchingKey.id);
        } else if (appRes.applications[0]) {
          setSelectedAppId(appRes.applications[0].id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao carregar provas.'))
      .finally(() => setLoading(false));
  }, []);

  const selectedApp = applications.find((a) => a.id === selectedAppId) ?? null;
  const availableKeys = useMemo(
    () => (selectedApp ? keys.filter((k) => k.examId === selectedApp.examId) : []),
    [keys, selectedApp],
  );
  const activeKey = availableKeys.find((k) => k.id === selectedKeyId) ?? availableKeys[0] ?? null;

  const questionNumbers = useMemo(() => {
    if (!activeKey) return [];
    return Object.keys(activeKey.answers).sort((a, b) => Number(a) - Number(b));
  }, [activeKey]);

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !activeKey) return;
    setSubmitting(true);
    setError(null);
    setResultMsg(null);
    try {
      const res = await candidateApi.calculateScore(selectedApp.id, {
        answerKeyId: activeKey.id,
        answers,
      });
      setResultMsg(
        `Nota calculada pelo candidato salva: ${res.summary.weightedScore.toFixed(2)} pts (${res.summary.correctCount} acertos, ${res.summary.wrongCount} erros, ${res.summary.blankCount} em branco, ${res.summary.annulledCount} anuladas). Esta pontuação não substitui a nota oficial.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao calcular pontuação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Minhas provas"
        description="Registre suas marcações e confira sua pontuação com base no gabarito preliminar ou definitivo cadastrado. O cálculo é sempre identificado como Nota calculada pelo candidato."
      />

      {resultMsg && <FeedbackBanner message={resultMsg} onDismiss={() => setResultMsg(null)} />}
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingRows rows={4} />
      ) : applications.length === 0 ? (
        <EmptyState
          title="Nenhum cargo acompanhado"
          description="Para conferir uma prova, primeiro selecione o cargo desejado no catálogo de concursos. O exemplo ANID (DEMONSTRAÇÃO) já possui gabarito preliminar disponível para teste."
          action={
            <Link
              to="/concursos"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
            >
              Explorar concursos
            </Link>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sel-app" className="block text-xs font-medium text-slate-700 mb-1">
                Cargo acompanhado
              </label>
              <select
                id="sel-app"
                value={selectedAppId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedAppId(id);
                  setAnswers({});
                  const app = applications.find((a) => a.id === id);
                  const firstKey = app ? keys.find((k) => k.examId === app.examId) : undefined;
                  setSelectedKeyId(firstKey?.id ?? '');
                }}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md bg-white"
              >
                {applications.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.organizationAcronym} — {a.positionTitle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sel-key" className="block text-xs font-medium text-slate-700 mb-1">
                Gabarito de referência
              </label>
              <select
                id="sel-key"
                value={activeKey?.id ?? ''}
                disabled={availableKeys.length === 0}
                onChange={(e) => {
                  setSelectedKeyId(e.target.value);
                  setAnswers({});
                }}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
              >
                {availableKeys.length === 0 ? (
                  <option value="">Nenhum gabarito cadastrado para este concurso</option>
                ) : (
                  availableKeys.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.bookletCode || 'Caderno Único'} ({k.keyType} v{k.version})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {!activeKey ? (
            <p className="text-sm text-slate-600 pt-2 border-t border-slate-200">
              Ainda não há gabarito cadastrado para o concurso selecionado. Acompanhe o concurso{' '}
              <strong>ANID (DEMONSTRAÇÃO)</strong> caso queira experimentar a conferência com um
              gabarito preliminar de exemplo.
            </p>
          ) : (
            <form onSubmit={handleCalculate} className="space-y-5 pt-4 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {questionNumbers.length} questão(ões) · Penalidade por erro:{' '}
                  <span className="font-mono tabular-nums text-slate-800">
                    {activeKey.wrongAnswerPenalty > 0 ? `-${activeKey.wrongAnswerPenalty}` : '0'}
                  </span>
                </span>
                <span>Deixe em branco para não pontuar nem descontar.</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {questionNumbers.map((num) => (
                  <div key={num} className="border border-slate-200 rounded-md p-2.5 bg-slate-50/50">
                    <label
                      htmlFor={`q-${num}`}
                      className="block text-xs font-mono text-slate-600 mb-1"
                    >
                      Questão {num}{' '}
                      <span className="text-slate-400">
                        (gab: {activeKey.answers[num] === 'X' ? 'ANUL' : activeKey.answers[num]})
                      </span>
                    </label>
                    <select
                      id={`q-${num}`}
                      value={answers[num] ?? ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [num]: e.target.value }))}
                      className="w-full h-8 px-2 text-xs font-mono border border-slate-300 rounded bg-white"
                    >
                      <option value="">Em branco</option>
                      {['A', 'B', 'C', 'D', 'E', 'C (Certo)', 'E (Errado)'].slice(0, 5).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-4 pt-2">
                <p className="text-xs text-slate-500">
                  Classificação interna: <strong>calculada_candidato</strong> (uso exclusivamente pessoal).
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] disabled:opacity-60 whitespace-nowrap"
                >
                  {submitting ? 'Calculando...' : 'Calcular e salvar pontuação'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};

export const MyScoresPage: React.FC = () => {
  const [scores, setScores] = useState<
    Array<{
      id: string;
      examId: string;
      examTitle: string;
      examIsDemo: boolean;
      positionTitle: string;
      scoreOrigin: 'calculada_candidato' | 'oficial_publicada';
      answerKeyType: string | null;
      rawScore: number;
      weightedScore: number;
      correctCount: number;
      wrongCount: number;
      blankCount: number;
      annulledCount: number;
      calculatedAt: string;
    }>
  >([]);
  const [applications, setApplications] = useState<CandidateApplicationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([candidateApi.scores(), candidateApi.applications()])
      .then(([sRes, aRes]) => {
        setScores(sRes.scores);
        setApplications(aRes.applications);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao carregar notas.'))
      .finally(() => setLoading(false));
  }, []);

  const officialMatches = applications.filter((a) => a.officialMatch !== null);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Minhas notas"
        description="Separação transparente entre nota calculada pelo candidato, nota publicada oficialmente e classificação oficial publicada."
        action={
          <Link
            to="/app/provas"
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] whitespace-nowrap"
          >
            Nova conferência
          </Link>
        }
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingRows rows={4} />
      ) : (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
              1. Nota calculada pelo candidato
            </h2>
            {scores.length === 0 ? (
              <EmptyState
                title="Nenhuma nota calculada"
                description="Use a tela Minhas provas para comparar seu caderno de respostas com o gabarito cadastrado."
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Concurso / Cargo</th>
                      <th className="px-4 py-3">Gabarito</th>
                      <th className="px-4 py-3 text-right">Acertos</th>
                      <th className="px-4 py-3 text-right">Erros</th>
                      <th className="px-4 py-3 text-right">Branco</th>
                      <th className="px-4 py-3 text-right">Pontuação</th>
                      <th className="px-4 py-3">Registrado em</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {scores.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#0B1F3A]">{s.positionTitle}</p>
                          <p className="text-xs text-slate-500">
                            {s.examIsDemo ? 'DEMONSTRAÇÃO · ' : ''}
                            {s.examTitle}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{s.answerKeyType || '—'}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#15803D]">
                          {s.correctCount}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-red-700">
                          {s.wrongCount}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">
                          {s.blankCount}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#0B1F3A]">
                          {s.weightedScore.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-500">
                          {formatDateTimeBR(s.calculatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
              2 e 3. Nota publicada oficialmente e classificação oficial
            </h2>
            {officialMatches.length === 0 ? (
              <EmptyState
                title="Aguardando resultado oficial"
                description="Quando um resultado oficial for importado e corresponder ao número de inscrição informado em Meus cargos, sua nota final oficial e posição aparecerão aqui com link para a fonte."
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                {officialMatches.map((app) => (
                  <div key={app.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500">
                        {app.officialMatch!.resultType} v{app.officialMatch!.version} ·{' '}
                        {formatDateBR(app.officialMatch!.publishedAt)} · {app.officialMatch!.sourceName}
                      </p>
                      <p className="font-display text-base font-semibold text-[#0B1F3A] mt-0.5">
                        {app.positionTitle} ({MODALITY_LABELS[app.modality]})
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Inscrição <span className="font-mono">{app.registrationNumber}</span> ·{' '}
                        {app.officialMatch!.situation}
                      </p>
                    </div>
                    <div className="flex items-center gap-6 shrink-0">
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Nota oficial</p>
                        <p className="font-mono text-base font-semibold tabular-nums text-[#0B1F3A]">
                          {app.officialMatch!.finalOfficialScore.toFixed(2)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Posição oficial</p>
                        <p className="font-mono text-base font-semibold tabular-nums text-[#15803D]">
                          {app.officialMatch!.officialPosition}º
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export const OfficialResultsPage: React.FC = () => {
  const [applications, setApplications] = useState<CandidateApplicationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    candidateApi
      .applications()
      .then((res) => setApplications(res.applications))
      .catch((err) => setError(err instanceof Error ? err.message : 'Erro ao consultar resultados.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Resultados oficiais"
        description="A APROVARANK exibe exclusivamente classificações baseadas em listas oficiais publicadas pelo órgão ou banca organizadora."
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingRows rows={3} />
      ) : applications.length === 0 ? (
        <EmptyState
          title="Nenhum cargo em acompanhamento"
          description="Selecione seus cargos no catálogo e cadastre seu número de inscrição para conferir automaticamente a publicação de resultados oficiais."
          action={
            <Link
              to="/concursos"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
            >
              Ver concursos
            </Link>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {applications.map((app) => (
            <div key={app.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  {app.examIsDemo ? 'DEMONSTRAÇÃO · ' : ''}
                  {app.organizationAcronym} · {MODALITY_LABELS[app.modality]}
                </p>
                <h2 className="font-display text-base font-semibold text-[#0B1F3A] mt-0.5">
                  {app.positionTitle}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {app.officialMatch ? (
                    <span className="text-[#15803D] font-medium">
                      Classificação oficial: {app.officialMatch.officialPosition}º lugar · Nota:{' '}
                      {app.officialMatch.finalOfficialScore.toFixed(2)} ({app.officialMatch.resultType}{' '}
                      v{app.officialMatch.version}, {formatDateBR(app.officialMatch.publishedAt)})
                    </span>
                  ) : app.officialResultAvailable ? (
                    <span className="text-[#1D4ED8] font-medium">
                      Lista oficial disponível. Informe seu número de inscrição em Meus cargos para localizar sua posição.
                    </span>
                  ) : (
                    <span className="text-[#B45309] font-medium">Aguardando resultado oficial</span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  to={`/concursos/${app.examId}`}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1F3A] border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                >
                  Abrir concurso
                </Link>
                {app.officialMatch?.sourceUrl && (
                  <a
                    href={app.officialMatch.sourceUrl}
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
