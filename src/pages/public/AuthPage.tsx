import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../../context/RouterContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { AprovarankLogo } from '../../components/AprovarankLogo.tsx';
import { ErrorBanner, FeedbackBanner } from '../../components/ui/Primitives.tsx';

export const AuthPage: React.FC<{ mode: 'login' | 'signup' }> = ({ mode }) => {
  const { navigate } = useRouter();
  const { user, loginWithGoogle, loginWithEmail, signupWithEmail, sendResetEmail, clearError } =
    useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localMessage, setLocalMessage] = useState<string | null>(null);

  useEffect(() => {
    clearError();
    setLocalError(null);
    setLocalMessage(null);
    setResetMode(false);
  }, [mode, clearError]);

  useEffect(() => {
    if (user) {
      navigate('/app', { replace: true });
    }
  }, [user, navigate]);

  const handleGoogle = async () => {
    setSubmitting(true);
    setLocalError(null);
    try {
      const synced = await loginWithGoogle();
      if (synced) navigate('/app', { replace: true });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Falha ao entrar com Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalMessage(null);

    if (!email.trim()) {
      setLocalError('Informe seu endereço de e-mail.');
      return;
    }

    setSubmitting(true);
    try {
      if (resetMode) {
        await sendResetEmail(email.trim());
        setLocalMessage(
          'Se existir uma conta vinculada a este e-mail com senha configurada, enviamos as instruções de recuperação.',
        );
        return;
      }

      if (password.length < 6) {
        setLocalError('A senha deve conter pelo menos 6 caracteres.');
        return;
      }

      if (mode === 'signup') {
        if (fullName.trim().length < 2) {
          setLocalError('Informe seu nome completo.');
          return;
        }
        const synced = await signupWithEmail(fullName.trim(), email.trim(), password);
        if (synced) navigate('/app', { replace: true });
      } else {
        const synced = await loginWithEmail(email.trim(), password);
        if (synced) navigate('/app', { replace: true });
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Não foi possível concluir o acesso.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14 sm:py-20">
      <div className="bg-white border border-slate-200 rounded-lg p-7 sm:p-8 space-y-6">
        <div className="space-y-2">
          <AprovarankLogo size="sm" />
          <h1 className="pt-2 font-display text-2xl font-bold tracking-tight text-[#0B1F3A]">
            {resetMode
              ? 'Recuperar acesso'
              : mode === 'signup'
                ? 'Criar conta na APROVARANK'
                : 'Entrar na sua conta'}
          </h1>
          <p className="text-sm text-slate-600">
            {resetMode
              ? 'Informe o e-mail da sua conta para solicitar a redefinição de senha.'
              : mode === 'signup'
                ? 'Acompanhe concursos, selecione cargos por modalidade e organize suas provas.'
                : 'Acesse seu painel de concursos acompanhados, notas e resultados oficiais.'}
          </p>
        </div>

        {localError && <ErrorBanner message={localError} onDismiss={() => setLocalError(null)} />}
        {localMessage && (
          <FeedbackBanner message={localMessage} onDismiss={() => setLocalMessage(null)} />
        )}

        {!resetMode && (
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogle}
              className="w-full h-11 px-4 inline-flex items-center justify-center gap-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] transition-colors disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#FFFFFF"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.73 4.34-5.27 4.34-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.16 14.69 3.25 12.17 3.25 7.21 3.25 3.2 7.27 3.2 12.25s4.01 9 8.97 9c5.18 0 8.61-3.64 8.61-8.77 0-.59-.07-1.04-.15-1.38z"
                />
              </svg>
              {submitting ? 'Conectando...' : 'Continuar com Google'}
            </button>

            <div className="relative flex items-center">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-3 text-xs text-slate-400">ou com e-mail e senha</span>
              <div className="flex-1 border-t border-slate-200" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && !resetMode && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 mb-1">
                Nome completo
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Seu nome"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:border-[#0B1F3A] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1">
              E-mail
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.com.br"
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:border-[#0B1F3A] focus:outline-none"
            />
          </div>

          {!resetMode && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                  Senha
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => setResetMode(true)}
                    className="text-xs text-[#1D4ED8] hover:underline"
                  >
                    Esqueci a senha
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo de 6 caracteres"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:border-[#0B1F3A] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 px-4 text-sm font-medium text-[#0B1F3A] border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Processando...'
              : resetMode
                ? 'Enviar link de recuperação'
                : mode === 'signup'
                  ? 'Cadastrar com e-mail'
                  : 'Entrar com e-mail'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 text-xs text-slate-600 text-center space-y-2">
          {resetMode ? (
            <button
              type="button"
              onClick={() => setResetMode(false)}
              className="font-medium text-[#0B1F3A] hover:underline"
            >
              Voltar para o login
            </button>
          ) : mode === 'login' ? (
            <p>
              Ainda não tem conta?{' '}
              <Link to="/cadastro" className="font-medium text-[#0B1F3A] hover:underline">
                Criar cadastro
              </Link>
            </p>
          ) : (
            <p>
              Já possui conta?{' '}
              <Link to="/login" className="font-medium text-[#0B1F3A] hover:underline">
                Fazer login
              </Link>
            </p>
          )}
          <p className="text-[11px] text-slate-400">
            Autenticação segura gerenciada via Firebase Authentication. Nenhuma senha é armazenada
            em texto puro.
          </p>
        </div>
      </div>
    </div>
  );
};
