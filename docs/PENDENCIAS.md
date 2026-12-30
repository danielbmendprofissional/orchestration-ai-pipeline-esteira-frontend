# Pendências — esteira-frontend

Formato: `docs/agents/pendencias.md` do workspace (uma linha `- [ ]` por pendência).

## Da revisão de segurança da F0.5 (2026-11-21)

- [x] **Refresh entre abas:** não revoga a sessão. O navegador só tem o cookie; o refresh token fica no servidor, e o `RenovarAsync` da API trava por sessão: dois refresh paralelos chamam o Keycloak uma vez só (teste `Refresh_paralelo_da_mesma_sessao_...`). Nada a fazer no front. (conferido em 2026-12-28)
- [x] **Build `preview` só no ambiente de preview:** `ng build -c preview` traz uma sessão falsa (`perfis: ['mor']`) e dispensa o login. Fechado na P2b: o processo `preview` do template-ci só roda por trigger do bot sobre a branch da MR e publica o nginx estático do review; ele não roda em qa, hml nem produção (`docs/mudancas-template.md`), que usam o build normal do processo `fluxo`. O que sobra é infra fora do mapa (cluster, namespace `preview` e domínio), tratada na pendência de infra da P2b.
- [x] **API revalida o `returnUrl` depois de decodificar** (`%2f%2f`, `%5c`): o front valida o texto, mas `/%2f/` ainda é caminho da mesma origem para o navegador. Conferir na `esteira-api` (B3, `ReturnUrlSeguro`) com teste.
- [x] **Repetição de POST/PUT/DELETE depois do refresh** supõe que a API autentica antes de executar (o 401 `auth.access-token-expired` sai antes de qualquer efeito). Confirmar ao criar o primeiro endpoint de escrita (A1). — a sessão é exigida antes da ação (FallbackPolicy) (conferido em 2026-12-26).

## Da revisão de código da F0.5 (2026-11-21)

- [x] **Boot com o Keycloak fora do ar:** se o `me` volta `auth.access-token-expired` e o refresh volta 422 (`auth.provedor-indisponivel`), o `AuthService.carregar` relança e o app não sobe (tela em branco, sem toast, porque o toaster ainda não existe). Decidir o que mostrar (página de indisponibilidade fora do shell) antes de ir a produção.
- [ ] **Critério 9 só por lint:** o builder do Angular não oferece `import.meta.glob` nem `@types/node` para varrer `src/app` num teste Vitest; a garantia é a regra do ESLint. Se o projeto adotar `@types/node`, acrescentar a varredura da spec.
- [x] **Menu e rotas por papel:** Aplicações, Painel de Fatias, Entregas, Abrir Entrega, Exceções, Auditoria e Aguardando você só aparecem e abrem para quem a API diz `podeVer` (papel em alguma Aplicação, ou MOR), pelo `podeVerGuard`. O `perfilGuard` segue sem rota, porque nenhuma tela depende do perfil do `me`. (2026-12-28)
- [ ] **Julgamentos do review:** `text-white` fora dos tokens (`shell` e menu lateral), `sem-acesso` e `nao-encontrado` repetem o mesmo bloco, `ItemMenu.icone` como `string` em vez de `keyof ICONES_DO_SHELL`, `ehDaApi` e `caminhoDe` moram em `erro-api.ts`. Resolver quando a terceira página de aviso aparecer.

## Da A1 — cadastro de Aplicação (2026-11-21)

- [ ] **Flags da Esteira ligados por padrão (ADR-0026):** `public/features.json` traz `{"A1": true}` e a API traz `Features:A1 = true` no `appsettings.json`. O ConfigMap/variável do Ambiente ainda pode desligar (`APP_FEATURES_JSON`, `Features__A1=false`); conferir no template-ci que o nginx serve o ConfigMap por cima do arquivo da imagem.
- [x] **Validação do grupo ao sair do campo:** a spec pede mostrar o grupo encontrado ao sair do campo, mas a API não tem rota de consulta de grupo sem criar. Hoje o erro (`gitlab.grupo-nao-encontrado`, `aplicacao.grupo-ja-vinculado`) aparece ao criar. Pedir à API uma consulta de grupo, ou aceitar o comportamento atual. — a API tem `GET gitlab/grupo` e o front usa (conferido em 2026-12-26).
- [ ] **Smoke manual contra a API real:** os testes e o E2E usam a API simulada; o smoke com GitLab real espera o token do bot (`docs/mudancas-infra.md`, item 2). Rodar com `dev` (MOR) e `dev-sem-papel`.
- [x] **Menu "Aplicações" para quem não tem papel:** resolvido pelo `podeVer` (A1b) e estendido às outras telas em 2026-12-28.
- [ ] **Regra da Política duplicada no front:** fora de `review`, a tabela trava o modo para todos e Crítica e Alta para quem não é MOR (ADR-0030, 11a da spec). A API continua sendo quem recusa; se a regra mudar, atualizar `politica-aba.component.ts`.
- [x] **Segredo em Destino (revisão de segurança da A1):** a API só recusa chave com nome de segredo; não pega `pwd`, `passwd`, `auth`, `bearer`, `private`, `cookie`, `cert`, nem segredo dentro do valor (`https://user:senha@host`, JWT, `glpat-`). O Destino aparece pra todo papel e vai inteiro pra auditoria. Endurecer `IndiciosDeSegredo` em `esteira-api` (`DestinoEntity`). — `DestinoEntity` já recusa esses nomes de chave e segredo no valor (conferido em 2026-12-26). <!-- betterleaks:allow -->
- [x] **Limite de tamanho de entrada (revisão de segurança da A1):** `Nome`, `Sigla`, `Usuario` e `Configuracao` do Destino não têm tamanho máximo nem as colunas `HasMaxLength`; um papel com acesso grava megabytes (e na auditoria). Acrescentar `MaximumLength`, máximo de chaves e limite de corpo nas rotas novas da `esteira-api`. — limites do Destino entregues na A1b (conferido em 2026-12-26).

## Da E8 (2026-12-21)

- [ ] **`gitlabBase` no `APP_RUNTIME_CONFIG` de cada ambiente:** o link da issue de limpeza (gaveta, aba Todas, Abertura) só é montado se o `/config.json` trouxer `gitlabBase`; sem a chave a tela mostra só `#número`. Preencher em DEV/QA/HML/PRD no deploy (infra, fora do código da E8).

## Da E1c (2026-12-21)

- [x] **Toast global reprova a regra `list` do axe:** `ol[data-sonner-toaster]` tem filho que não é `<li>`; os E2E excluem o toaster da varredura. Corrigir em `shared/ui` (sonner). **Feito na X7 (2026-12-22).**
- [x] **Regeneração de `esteira-api.d.ts` quebra o build:** colisão de schemas no OpenAPI (ex.: `FatiaDoPainel.liberacao` perde campos, `number` vira `number | string`); na E1c os paths da lista foram enxertados à mão. Corrigir os nomes de schema na `esteira-api` e regenerar. **Feito na X7 (2026-12-22).**
- [x] **12 E2E vermelhos já na `main` (69f59c2):** `excecoes` (3), `inicio` (1), `reversao` (3) e `shell` (5); em boa parte a regra `list` do axe com o toaster, além de texto e contagem de menu desatualizados. Os mesmos 12 falham com e sem a E1c. **Feito na X7 (2026-12-22).**

## Da X2 (2026-12-22)

- [x] **A11y do gráfico de colunas:** `grafico-colunas.component.ts` tem `<g tabindex="0">` dentro de `<svg role="img">` (o axe acusa `nested-interactive`, e os filhos de `role=img` são apresentacionais). Usar `role="group"` com colunas `role="img"` e `aria-label`, ou deixar o foco só na tabela `sr-only`; ligar o tooltip por `aria-describedby`.
- [x] **Alternância Lista | Painel sem padrão de abas:** `entregas-lista.page.ts` usa `role="tablist"`/`tab` sem `tabpanel`, `aria-controls` nem setas. Trocar por botões com `aria-pressed` (como as abas de grupo) ou completar o padrão.
- [x] **Busca da lista vai para a URL do Painel:** `irParaVisao` e `ir()` repassam `busca`, `grupo` e `pagina`; o painel não os usa, mas "Limpar filtros" aparece sem filtro visível. Manter só `aplicacaoIds` e `visao` ao ir para o Painel, e calcular `comFiltro` pelo que a visão usa.
- [x] **Painel recarrega à toa:** na visão Painel, qualquer mudança em `queryParamMap` chama `painel.carregar`, mesmo quando só `busca` ou `pagina` mudam. Recarregar só se a visão ou os `aplicacaoIds` mudarem.
- [x] **Rótulo "em fila" na célula do ocupante:** a API devolve `em-fila` para o Ambiente ocupado que tem outro Fluxo esperando, com o nome de quem ocupa; `painel-ambientes.component.ts` mostra "em fila — A" e parece que A está na fila. Rotular "ocupado · 1 em fila".
- [x] **Gráfico de colunas anuncia o dado três vezes:** o `aria-label` do `<svg role="group">` lista todas as semanas e valores, cada coluna `role="img"` repete o seu e a tabela `sr-only` traz tudo de novo. Deixar o `aria-label` do grupo só com o título e a tabela como equivalente textual. **Feito na X7 (2026-12-22).**
- [x] **Voltar do Painel para a Lista perde a busca, a aba e a página:** no Painel `entregas.definir(consulta)` sobrescreve a consulta da lista com a da URL (só `aplicacaoId`). Guardar à parte a `ConsultaDaLista` e restaurar ao voltar, ou documentar na spec que perder é o desejado. **Feito na X7 (2026-12-22).**
