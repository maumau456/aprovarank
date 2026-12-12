import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  logOut,
  registerWithEmail,
  requestPasswordReset,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase.ts';
import { candidateApi } from '../services/api.ts';
import type { AuthUser } from '../types/domain.ts';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  refreshUser: () => Promise<void>;
  loginWithGoogle: () => Promise<AuthUser | null>;
  loginWithEmail: (email: string, password: string) => Promise<AuthUser | null>;
  signupWithEmail: (fullName: string, email: string, password: string) => Promise<AuthUser | null>;
  sendResetEmail: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'A janela de autenticação do Google foi fechada antes da conclusão.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela de login. Permita pop-ups para continuar.';
    case 'auth/operation-not-allowed':
      return 'Login por e-mail e senha ainda não está habilitado no projeto Firebase. Utilize "Entrar com Google" ou ative o provedor no console Firebase.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha inválidos.';
    case 'auth/email-already-in-use':
      return 'Já existe uma conta cadastrada com este e-mail.';
    case 'auth/weak-password':
      return 'A senha deve conter pelo menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'Informe um endereço de e-mail válido.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas recentes. Aguarde alguns instantes e tente novamente.';
    default:
      return error instanceof Error ? error.message : 'Não foi possível concluir a autenticação.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const syncWithBackend = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const data = await candidateApi.me();
      setUser(data.user);
      setError(null);
      return data.user;
    } catch (err) {
      console.error('Failed to sync authenticated user with backend:', err);
      setError(err instanceof Error ? err.message : 'Erro ao sincronizar perfil do usuário.');
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      await syncWithBackend();
      setLoading(false);
    });
    return () => unsubscribe();
  }, [syncWithBackend]);

  const loginWithGoogle = async () => {
    setError(null);
    try {
      await signInWithGoogle();
      return await syncWithBackend();
    } catch (err) {
      const msg = mapFirebaseError(err);
      setError(msg);
      throw new Error(msg);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    setError(null);
    try {
      await signInWithEmail(email, password);
      return await syncWithBackend();
    } catch (err) {
      const msg = mapFirebaseError(err);
      setError(msg);
      throw new Error(msg);
    }
  };

  const signupWithEmail = async (fullName: string, email: string, password: string) => {
    setError(null);
    try {
      await registerWithEmail(fullName, email, password);
      const synced = await syncWithBackend();
      if (synced && fullName.trim()) {
        const updated = await candidateApi.updateProfile({ fullName: fullName.trim() });
        setUser(updated.user);
        return updated.user;
      }
      return synced;
    } catch (err) {
      const msg = mapFirebaseError(err);
      setError(msg);
      throw new Error(msg);
    }
  };

  const sendResetEmail = async (email: string) => {
    setError(null);
    try {
      await requestPasswordReset(email);
    } catch (err) {
      const msg = mapFirebaseError(err);
      setError(msg);
      throw new Error(msg);
    }
  };

  const logout = async () => {
    await logOut();
    setUser(null);
    setError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        clearError: () => setError(null),
        refreshUser: async () => {
          if (auth.currentUser) await syncWithBackend();
        },
        loginWithGoogle,
        loginWithEmail,
        signupWithEmail,
        sendResetEmail,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return ctx;
}
