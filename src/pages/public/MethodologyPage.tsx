import React from 'react';
import { Link } from '../../context/RouterContext.tsx';
import { PageHeader } from '../../components/ui/Primitives.tsx';

export const MethodologyPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
    <PageHeader
      title="Metodologia, governança e classificação oficial"
      description="Princípios adotados pela APROVARANK para garantir integridade documental, separação estrita de notas e conformidade com a LGPD."
    />

    <section className="space-y-4">
      <h2 className="font-display text-xl font-semibold text-[#0B1F3A]">
        01. Três níveis distintos de pontuação
      </h2>
      <p className="text-sm text-slate-600 leading-relaxed">
        A plataforma jamais mistura conferências pessoais de candidatos com resultados publicados
        pelas bancas organizadoras. Não existem rankings colaborativos ou estimativas de posição.
      </p>
      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-mono text-slate-500">Nível 1</p>
          <h3 className="font-display text-base font-semibold text-[#0B1F3A] mt-0.5">
            Nota calculada pelo candidato
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Gerada privativamente a partir das alternativas informadas pelo próprio usuário frente
            ao gabarito preliminar ou definitivo cadastrado. Serve apenas para acompanhamento individual.
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-mono text-slate-500">Nível 2</p>
          <h3 className="font-display text-base font-semibold text-[#0B1F3A] mt-0.5">
            Nota publicada oficialmente
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Pontuação registrada a partir de publicação oficial (Diário Oficial ou portal da banca),
            com indicação obrigatória da fonte, data de divulgação e versão do resultado.
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-mono text-[#15803D]">Nível 3</p>
          <h3 className="font-display text-base font-semibold text-[#0B1F3A] mt-0.5">
            Classificação oficial publicada
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Posição nominal por cargo e modalidade de concorrência, refletindo exatamente a ordem e
            os critérios de desempate oficiais. Enquanto não houver publicação, o sistema exibe
            &ldquo;Aguardando resultado oficial&rdquo;.
          </p>
        </div>
      </div>
    </section>

    <section className="space-y-3 pt-4 border-t border-slate-200">
      <h2 className="font-display text-xl font-semibold text-[#0B1F3A]">
        02. Extração de editais com inteligência artificial sob revisão humana
      </h2>
      <p className="text-sm text-slate-600 leading-relaxed">
        Editais em PDF são armazenados com verificação de assinatura binária e hash SHA-256. O
        processamento via Gemini API ocorre exclusivamente no servidor, obedecendo a um esquema JSON
        validado no qual cada campo traz valor, página de origem, trecho literal de evidência, grau
        de confiança e versão do edital. Campos com confiança inferior a 75% são destacados na fila
        administrativa. Nenhuma extração é publicada sem aprovação explícita de um revisor.
      </p>
    </section>

    <section className="space-y-3 pt-4 border-t border-slate-200">
      <h2 className="font-display text-xl font-semibold text-[#0B1F3A]">
        03. Controle de acesso, auditoria e LGPD
      </h2>
      <p className="text-sm text-slate-600 leading-relaxed">
        A plataforma implementa cinco níveis de perfil (Visitante, Candidato, Revisor, Administrador
        e Superadministrador), validando sessões criptograficamente no servidor. Operações
        administrativas são gravadas em logs imutáveis de auditoria. Na área de Configurações, todo
        candidato pode registrar consentimento e exportar seus dados pessoais em formato JSON, em
        conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
      </p>
    </section>

    <div className="pt-4">
      <Link
        to="/concursos"
        className="inline-flex items-center px-5 py-2.5 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#122E54]"
      >
        Explorar catálogo de concursos
      </Link>
    </div>
  </div>
);
