# Modelo de Banco de Dados — APROVARANK

Banco relacional **PostgreSQL** gerenciado via **Drizzle ORM** (`src/db/schema.ts`). Todas as chaves primárias utilizam `UUID` (`defaultRandom()`), timestamps com fuso horário (`timestamptz`) e chaves estrangeiras explícitas com políticas de integridade (`cascade`, `restrict` e `set null`).

## Entidades Implementadas (24 tabelas)

### Identidade, Perfis e Notificações
1. **`users`**: contas autenticadas vinculadas ao `uid` do Firebase Authentication, papel RBAC (`candidate`, `reviewer`, `admin`, `superadmin`), estado ativo, data de consentimento LGPD (`lgpd_consent_at`) e último acesso.
2. **`user_profiles`**: dados complementares do candidato (telefone, UF, cidade, escolaridade, esfera/área de interesse, modalidade preferencial e preferências de notificação). Relação `1:1` com `users`.
3. **`notifications`**: alertas internos por usuário (vinculados opcionalmente a um concurso), com controle de leitura.

### Catálogo Nacional de Concursos
4. **`organizations`**: órgãos públicos (nome, sigla, esfera `federal`/`estadual`/`municipal`, UF, município, área, site oficial e marcador `is_demo`).
5. **`exam_boards`**: bancas organizadoras (nome, sigla, site oficial, descrição e marcador `is_demo`).
6. **`exams`**: concursos públicos com referência a órgão e banca, situação (`previsto` até `homologado`/`suspenso`/`cancelado`), vagas totais, faixa salarial em centavos (`BRL`), datas de inscrição e prova, URL oficial e marcador `is_demo`.
7. **`positions`**: cargos de cada concurso, escolaridade, remuneração, carga horária, taxa de inscrição, vagas imediatas/cadastro reserva e regras estruturadas (`evaluation_rules`, `elimination_criteria`, `tiebreaker_criteria`).
8. **`position_requirements`**: requisitos individuais obrigatórios ou complementares por cargo.
9. **`vacancies`**: distribuição de vagas por cargo e modalidade de concorrência (`ampla_concorrencia`, `pcd`, `ppp`, `indigena`, `quilombola`, `hipossuficiente`).
10. **`exam_stages`**: etapas do concurso (ordem, tipo, caráter eliminatório/classificatório, data prevista, pontuação máxima e mínima).
11. **`subjects`**: disciplinas, área de conhecimento, número de questões, peso, penalidade por erro e conteúdo programático.

### Editais, Documentos, Extração por IA e Revisão Humana
12. **`source_records`**: registro de proveniência de fontes oficiais (URL, tipo, data de publicação, data de captura e checksum).
13. **`exam_notices`**: editais e retificações versionados (`version`, `parent_notice_id`, `notice_type`).
14. **`notice_documents`**: metadados dos arquivos PDF enviados (`storage_key`, `mime_type`, `file_size_bytes`, `sha256_checksum`, `extracted_text`).
15. **`notice_extractions`**: saídas JSON estruturadas da API Gemini (cada campo contém `value`, `sourcePage`, `evidenceExcerpt`, `confidence` e `noticeVersion`), sempre criadas com status `pending_review`.
16. **`notice_reviews`**: decisões humanas de revisão (`approved`, `corrected`, `rejected`), payload corrigido, observações por campo e revisor responsável.

### Provas, Gabaritos e Acompanhamento do Candidato
17. **`exam_questions`**: cadastro granular de questões por concurso/cargo/disciplina.
18. **`answer_keys`**: gabaritos preliminares e definitivos versionados (JSON número → alternativa) com penalidade por erro.
19. **`candidate_applications`**: cargos acompanhados pelo candidato, modalidade escolhida, status do acompanhamento, número de inscrição e anotações. Índice único `(user_id, position_id)`.
20. **`candidate_answers`**: respostas marcadas pelo candidato por questão. Índice único `(application_id, question_number)`.
21. **`candidate_scores`**: pontuações separadas explicitamente pelo campo `score_origin` (`calculada_candidato` vs. `oficial_publicada`).

### Resultados e Classificação Exclusivamente Oficial
22. **`official_results`**: cabeçalho de importação oficial (concurso, cargo, etapa, tipo `preliminar`/`definitivo`/`homologado`, versão, data de publicação, nome e URL da fonte oficial, critérios de desempate).
23. **`official_rankings`**: posições e notas oficiais publicadas por modalidade de concorrência. Nunca populadas por ranking colaborativo ou estimado.

### Governança e Auditoria
24. **`audit_logs`**: trilha imutável de operações administrativas e de revisão (ator, papel, ação, entidade, resumo, metadados JSON e IP).

## Comandos
- Gerar migrations SQL: `npm run db:generate`
- Aplicar esquema ao banco: `npm run db:push` (ou via ação `cloudsql.UpdateSchema` no AI Studio)
