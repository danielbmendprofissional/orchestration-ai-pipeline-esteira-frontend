# esteira-frontend

Frontend Angular da Esteira. Parte do workspace `esteira` — regras, specs e issues vivem no repositório do workspace (ver `docs/agents/workspace.md` lá). Arquitetura e regras de código: [`CLAUDE.md`](CLAUDE.md).

Fluxo de branches: `feature-x → MR → dev → qa → hml → main`.

## Rodar

Node 24.22 (`nvm use` lê o `.nvmrc`).

```bash
npm ci
npm start          # http://localhost:4200, /api → esteira-api em http://localhost:5105
npm run test:ci
npm run e2e        # ng serve próprio na 4310, sem API; primeira vez: npx playwright install chromium
```

Publicação: imagem nginx do `template-ci` (`nginx/`), que serve o `/config.json` a partir da variável `APP_RUNTIME_CONFIG` de cada ambiente. Chaves lidas: `ambiente` e, opcional, `gitlabBase` (origem http(s) do GitLab; sem ela, a issue de limpeza da E8 aparece só como `#número`, sem link).
