import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  CheckSquare,
  ClipboardCheck,
  FileSearch,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import { Link, useRouter } from '../../context/RouterContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { canAccessAdminPanel, canManageCatalog } from '../../domain/rules.ts';
import { ROLE_LABELS } from '../../types/domain.ts';
import { AprovarankLogo } from '../AprovarankLogo.tsx';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const CANDIDATE_NAV: NavItem[] = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/concursos', label: 'Meus concursos', icon: BookOpen },
  { to: '/app/cargos', label: 'Meus cargos', icon: Briefcase },
  { to: '/app/provas', label: 'Minhas provas', icon: ClipboardCheck },
  { to: '/app/notas', label: 'Minhas notas', icon: Calculator },
  { to: '/app/resultados', label: 'Resultados oficiais', icon: Award },
  { to: '/app/perfil', label: 'Meu perfil', icon: User },
  { to: '/app/configuracoes', label: 'Configurações', icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Painel admin', icon: ShieldCheck },
  { to: '/admin/concursos', label: 'Concursos', icon: BookOpen, adminOnly: true },
  { to: '/admin/orgaos', label: 'Órgãos', icon: Landmark, adminOnly: true },
  { to: '/admin/bancas', label: 'Bancas', icon: Building2, adminOnly: true },
  { to: '/admin/cargos', label: 'Cargos', icon: Briefcase, adminOnly: true },
  { to: '/admin/editais', label: 'Editais', icon: FileText, adminOnly: true },
  { to: '/admin/ia', label: 'Processar com IA', icon: FileSearch, adminOnly: true },
  { to: '/admin/revisoes', label: 'Revisar extrações', icon: CheckSquare },
  { to: '/admin/provas', label: 'Provas e etapas', icon: Scale, adminOnly: true },
  { to: '/admin/gabaritos', label: 'Gabaritos', icon: ClipboardCheck, adminOnly: true },
  { to: '/admin/resultados', label: 'Importar resultados', icon: Upload, adminOnly: true },
  { to: '/admin/usuarios', label: 'Usuários', icon: Users, adminOnly: true },
  { to: '/admin/auditoria', label: 'Logs de auditoria', icon: ScrollText },
];

export const WorkspaceLayout: React.FC<{
  areaLabel: 'Área do candidato' | 'Administração';
  sectionLabel: string;
  children: React.ReactNode;
}> = ({ areaLabel, sectionLabel, children }) => {
  const { pathname, navigate } = useRouter();
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const showAdmin = canAccessAdminPanel(user?.role);
  const isAdminLevel = canManageCatalog(user?.role);

  const visibleAdminNav = ADMIN_NAV.filter((item) => !item.adminOnly || isAdminLevel);

  const isActive = (to: string) => pathname === to;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B1F3A] text-slate-200">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link to="/" onClick={() => setDrawerOpen(false)}>
          <AprovarankLogo inverted size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded text-slate-300 hover:bg-white/10"
          aria-label="Fechar menu lateral"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div>
          <p className="px-3 mb-2 text-xs font-medium text-slate-400">Candidato</p>
          <nav className="space-y-0.5" aria-label="Menu do candidato">
            {CANDIDATE_NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setDrawerOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-[13.5px] transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white/14 text-white font-semibold'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 opacity-85" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {showAdmin && (
          <div className="pt-4 border-t border-white/10">
            <p className="px-3 mb-2 text-xs font-medium text-slate-400">Administração</p>
            <nav className="space-y-0.5" aria-label="Menu administrativo">
              {visibleAdminNav.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-[13.5px] transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white/14 text-white font-semibold'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 opacity-85" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-white/10 shrink-0">
        <div className="mb-3 min-w-0">
          <p className="text-sm font-medium text-white truncate">
            {user?.fullName || user?.email}
          </p>
          <p className="text-xs text-slate-400 truncate">
            {user ? ROLE_LABELS[user.role] : 'Visitante'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 rounded-md border border-white/15 hover:bg-white/10 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sair da conta
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[82vw] h-full shadow-xl">{renderSidebarContent()}</div>
          <button
            type="button"
            className="flex-1 bg-slate-900/50"
            onClick={() => setDrawerOpen(false)}
            aria-label="Fechar navegação"
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-md text-slate-700 hover:bg-slate-100 shrink-0"
              aria-label="Abrir menu lateral"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline">
                {areaLabel}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#0B1F3A] truncate">{sectionLabel}</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/concursos"
              className="px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0B1F3A] border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Explorar concursos
            </Link>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {children}
        </main>
      </div>
    </div>
  );
};
