import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Link, RouterProvider, useRouter } from './context/RouterContext.tsx';
import { canAccessAdminPanel, canManageCatalog } from './domain/rules.ts';
import { PublicLayout } from './components/layouts/PublicLayout.tsx';
import { WorkspaceLayout } from './components/layouts/WorkspaceLayout.tsx';
import { EmptyState, LoadingRows } from './components/ui/Primitives.tsx';
import { HomePage } from './pages/public/HomePage.tsx';
import { ExamsCatalogPage } from './pages/public/ExamsCatalogPage.tsx';
import { ExamDetailPage } from './pages/public/ExamDetailPage.tsx';
import { NoticesPage } from './pages/public/NoticesPage.tsx';
import { MethodologyPage } from './pages/public/MethodologyPage.tsx';
import { AuthPage } from './pages/public/AuthPage.tsx';
import { CandidateDashboardPage } from './pages/candidate/CandidateDashboardPage.tsx';
import { MyExamsPage, MyPositionsPage } from './pages/candidate/CandidateTrackingPages.tsx';
import {
  MyScoresPage,
  MyTestsPage,
  OfficialResultsPage,
} from './pages/candidate/CandidatePerformancePages.tsx';
import { ProfilePage, SettingsPage } from './pages/candidate/CandidateAccountPages.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';
import {
  AdminBoardsPage,
  AdminExamsPage,
  AdminOrganizationsPage,
  AdminPositionsPage,
} from './pages/admin/AdminCatalogPages.tsx';
import {
  AdminAiProcessPage,
  AdminNoticesPage,
  AdminReviewsPage,
} from './pages/admin/AdminNoticesAiPages.tsx';
import {
  AdminAnswerKeysPage,
  AdminAuditLogsPage,
  AdminOfficialResultsPage,
  AdminStagesSubjectsPage,
  AdminUsersPage,
} from './pages/admin/AdminOperationsPages.tsx';

const AuthGuard: React.FC<{
  requireReviewer?: boolean;
  requireAdmin?: boolean;
  areaLabel: 'Área do candidato' | 'Administração';
  sectionLabel: string;
  children: React.ReactNode;
}> = ({ requireReviewer, requireAdmin, areaLabel, sectionLabel, children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <PublicLayout>
        <div className="max-w-4xl mx-auto px-4 py-16">
          <LoadingRows rows={4} />
        </div>
      </PublicLayout>
    );
  }

  if (!user) {
    return (
      <PublicLayout>
        <div className="max-w-lg mx-auto px-4 py-20">
          <EmptyState
            title="Acesso restrito a usuários autenticados"
            description="Entre na sua conta para acompanhar concursos, salvar cargos por modalidade e consultar seu painel."
            action={
              <Link
                to="/login"
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
              >
                Ir para login
              </Link>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  const denied =
    (requireAdmin && !canManageCatalog(user.role)) ||
    (requireReviewer && !canAccessAdminPanel(user.role));

  if (denied) {
    return (
      <WorkspaceLayout areaLabel="Área do candidato" sectionLabel="Acesso negado">
        <EmptyState
          title="Permissão insuficiente"
          description="Seu perfil de acesso não possui autorização para abrir esta área administrativa."
          action={
            <Link
              to="/app"
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
            >
              Voltar ao meu painel
            </Link>
          }
        />
      </WorkspaceLayout>
    );
  }

  return (
    <WorkspaceLayout areaLabel={areaLabel} sectionLabel={sectionLabel}>
      {children}
    </WorkspaceLayout>
  );
};

const AppRoutes: React.FC = () => {
  const { pathname } = useRouter();
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';

  // Rotas públicas
  if (clean === '/') return <PublicLayout><HomePage /></PublicLayout>;
  if (clean === '/concursos') return <PublicLayout><ExamsCatalogPage /></PublicLayout>;
  if (clean.startsWith('/concursos/')) {
    const id = decodeURIComponent(clean.slice('/concursos/'.length));
    return <PublicLayout><ExamDetailPage examId={id} /></PublicLayout>;
  }
  if (clean === '/editais') return <PublicLayout><NoticesPage /></PublicLayout>;
  if (clean === '/metodologia') return <PublicLayout><MethodologyPage /></PublicLayout>;
  if (clean === '/login') return <PublicLayout><AuthPage mode="login" /></PublicLayout>;
  if (clean === '/cadastro') return <PublicLayout><AuthPage mode="signup" /></PublicLayout>;

  // Área do candidato
  if (clean === '/app') {
    return (
      <AuthGuard areaLabel="Área do candidato" sectionLabel="Dashboard">
        <CandidateDashboardPage />
      </AuthGuard>
    );
  }
  if (clean === '/app/concursos') {
    return (
      <AuthGuard areaLabel="Área do candidato" sectionLabel="Meus concursos">
        <MyExamsPage />
      </AuthGuard>
    );
  }
  if (clean === '/app/cargos') {
    return (
      <AuthGuard areaLabel="Área do candidato" sectionLabel="Meus cargos">
        <MyPositionsPage />
      </AuthGuard>
    );
  }
  if (clean === '/app/provas') {
    return (
      <AuthGuard areaLabel="Área do candidato" sectionLabel="Minhas provas">
        <MyTestsPage />
      </AuthGuard>
    );
  }
  if (clean === '/app/notas') {
    return (
      <AuthGuard areaLabel="Área do candidato" sectionLabel="Minhas notas">
        <MyScoresPage />
      </AuthGuard>
    );
  }
  if (clean === '/app/resultados') {
    return (
      <AuthGuard areaLabel="Área do candidato" sectionLabel="Resultados oficiais">
        <OfficialResultsPage />
      </AuthGuard>
    );
  }
  if (clean === '/app/perfil') {
    return (
      <AuthGuard areaLabel="Área do candidato" sectionLabel="Meu perfil">
        <ProfilePage />
      </AuthGuard>
    );
  }
  if (clean === '/app/configuracoes') {
    return (
      <AuthGuard areaLabel="Área do candidato" sectionLabel="Configurações">
        <SettingsPage />
      </AuthGuard>
    );
  }

  // Área administrativa (protegida por RBAC)
  if (clean === '/admin') {
    return (
      <AuthGuard requireReviewer areaLabel="Administração" sectionLabel="Painel administrativo">
        <AdminDashboardPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/concursos') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Gerenciar concursos">
        <AdminExamsPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/orgaos') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Gerenciar órgãos">
        <AdminOrganizationsPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/bancas') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Gerenciar bancas">
        <AdminBoardsPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/cargos') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Gerenciar cargos">
        <AdminPositionsPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/editais') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Gerenciar editais">
        <AdminNoticesPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/ia') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Processar editais com IA">
        <AdminAiProcessPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/revisoes') {
    return (
      <AuthGuard requireReviewer areaLabel="Administração" sectionLabel="Revisar extrações">
        <AdminReviewsPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/provas') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Provas e etapas">
        <AdminStagesSubjectsPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/gabaritos') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Gabaritos">
        <AdminAnswerKeysPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/resultados') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Importar resultados oficiais">
        <AdminOfficialResultsPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/usuarios') {
    return (
      <AuthGuard requireAdmin areaLabel="Administração" sectionLabel="Gerenciar usuários">
        <AdminUsersPage />
      </AuthGuard>
    );
  }
  if (clean === '/admin/auditoria') {
    return (
      <AuthGuard requireReviewer areaLabel="Administração" sectionLabel="Logs de auditoria">
        <AdminAuditLogsPage />
      </AuthGuard>
    );
  }

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-4 py-20">
        <EmptyState
          title="Página não encontrada"
          description="O endereço solicitado não corresponde a nenhuma seção da APROVARANK."
          action={
            <Link
              to="/"
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
            >
              Voltar à página inicial
            </Link>
          }
        />
      </div>
    </PublicLayout>
  );
};

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </RouterProvider>
  );
}
