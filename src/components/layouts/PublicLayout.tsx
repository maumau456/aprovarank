import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, useRouter } from '../../context/RouterContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { AprovarankLogo } from '../AprovarankLogo.tsx';

const PUBLIC_NAV = [
  { to: '/', label: 'Início' },
  { to: '/concursos', label: 'Concursos' },
  { to: '/editais', label: 'Editais' },
  { to: '/metodologia', label: 'Metodologia' },
];

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useRouter();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (to: string) =>
    to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="whitespace-nowrap shrink-0" aria-label="APROVARANK início">
            <AprovarankLogo />
          </Link>

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  isActive(item.to)
                    ? 'text-[#0B1F3A] border-[#0B1F3A] font-semibold'
                    : 'border-transparent hover:text-[#0B1F3A] hover:border-slate-300'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={user ? '/app' : '/login'}
              className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54] transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Meu painel' : 'Entrar'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center h-10 w-10 rounded-md text-slate-700 hover:bg-slate-100"
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1">
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`block px-3 py-2.5 rounded-md text-sm font-medium ${
                  isActive(item.to)
                    ? 'bg-slate-100 text-[#0B1F3A] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3 mt-2 border-t border-slate-200">
              <Link
                to={user ? '/app' : '/login'}
                onClick={() => setMobileOpen(false)}
                className="block w-full text-center px-4 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
              >
                {user ? 'Acessar meu painel' : 'Entrar ou criar conta'}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-slate-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2">
              <AprovarankLogo size="sm" />
              <p className="mt-3 text-sm text-slate-600 max-w-md leading-relaxed">
                Seu desempenho. Sua posição. Seu próximo cargo. Plataforma nacional dedicada à
                consulta estruturada de concursos públicos brasileiros, interpretação revisada de
                editais e classificação exclusivamente oficial.
              </p>
              <p className="mt-3 text-xs text-slate-500">
                Moeda padrão: BRL · Fuso horário: America/Sao_Paulo · Conformidade LGPD (Lei nº 13.709/2018)
              </p>
            </div>

            <div>
              <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">Plataforma</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>
                  <Link to="/concursos" className="hover:text-[#0B1F3A] transition-colors">
                    Catálogo de concursos
                  </Link>
                </li>
                <li>
                  <Link to="/editais" className="hover:text-[#0B1F3A] transition-colors">
                    Consulta de editais
                  </Link>
                </li>
                <li>
                  <Link to="/metodologia" className="hover:text-[#0B1F3A] transition-colors">
                    Classificação oficial e IA
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="font-display text-sm font-semibold text-[#0B1F3A]">Acesso</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>
                  <Link to="/login" className="hover:text-[#0B1F3A] transition-colors">
                    Entrar na conta
                  </Link>
                </li>
                <li>
                  <Link to="/cadastro" className="hover:text-[#0B1F3A] transition-colors">
                    Criar cadastro
                  </Link>
                </li>
                <li>
                  <Link to="/app" className="hover:text-[#0B1F3A] transition-colors">
                    Área do candidato
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} APROVARANK. Todos os direitos reservados.</span>
            <span>Registros fictícios iniciais são identificados explicitamente como DEMONSTRAÇÃO.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
