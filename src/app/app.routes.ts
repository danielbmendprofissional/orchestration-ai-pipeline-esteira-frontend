import { Routes } from '@angular/router';
import { authGuard } from './shared/guards/auth.guard';
import { featureGuard } from './shared/guards/feature.guard';
import { podeVerGuard } from './shared/guards/pode-ver.guard';
import type { RotaData } from './shared/guards/rota-data';

/**
 * Tudo mora sob o shell e exige sessão. Rota com item de menu declara `data.menu`; rota restrita declara
 * `data.perfis` e leva o `perfilGuard`. Quem abre a rota é quem a vê no menu (mesmo dado).
 */
export const routes: Routes = [
  {
    // Fora do shell e sem authGuard: o provedor de login está fora do ar. Abre direto (serve ao preview).
    path: 'indisponivel',
    title: 'Serviço de login indisponível — Esteira',
    loadComponent: () => import('./layout/pages/indisponivel.page').then((m) => m.IndisponivelPage),
  },
  {
    path: '',
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    canActivate: [authGuard],
    // canActivate só roda na entrada do shell; o menu navega filho a filho e precisa rechecar a sessão.
    canActivateChild: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Início — Esteira',
        loadComponent: () => import('./features/inicio/pages/inicio.page').then((m) => m.InicioPage),
      },
      {
        // Atrás do flag Features:E3b: desligado, a rota nem casa (nem o item de menu nem o contador). Sem exigência de perfil: a API só devolve
        // o que é das Aplicações da pessoa. A folha de decisão (`#item=<id>`) é da E3b.6.
        path: 'aguardando',
        canMatch: [featureGuard],
        title: 'Aguardando você — Esteira',
        canActivate: [podeVerGuard],
        data: { menu: { rotulo: 'Aguardando você', icone: 'lucideInbox' }, feature: 'E3b', featurePapel: 'A1b' } satisfies RotaData,
        loadComponent: () => import('./features/aguardando/pages/aguardando.page').then((m) => m.AguardandoPage),
      },
      {
        // Atrás do flag Features:P1: desligado, a rota nem casa e a URL cai no Não encontrado.
        path: 'fatias',
        canMatch: [featureGuard],
        title: 'Painel de Fatias — Esteira',
        canActivate: [podeVerGuard],
        data: { menu: { rotulo: 'Painel de Fatias', icone: 'lucideList' }, feature: 'P1', featureAcoes: 'P2', featurePapel: 'A1b' } satisfies RotaData,
        loadComponent: () => import('./features/fatias/pages/fatias.page').then((m) => m.FatiasPage),
      },
      {
        // Submenu do Painel: as Fatias Em revisão. Sem as ações (P2) não há review, então a rota nem casa.
        path: 'fatias/reviews',
        canMatch: [featureGuard],
        title: 'Reviews — Esteira',
        canActivate: [podeVerGuard],
        data: { menu: { rotulo: 'Reviews', icone: 'lucideGitBranch', filho: true }, feature: 'P1', requer: 'P2', featurePapel: 'A1b' } satisfies RotaData,
        loadComponent: () => import('./features/fatias/pages/reviews.page').then((m) => m.ReviewsPage),
      },
      {
        // Atrás do flag Features:E1c, e só com a E1b (a linha abre a Entrega): sem as duas, a rota nem casa nem há item de menu.
        path: 'entregas',
        canMatch: [featureGuard],
        title: 'Entregas — Esteira',
        canActivate: [podeVerGuard],
        data: { menu: { rotulo: 'Entregas', icone: 'lucideLayers' }, feature: 'E1c', requer: 'E1b', featurePapel: 'A1b' } satisfies RotaData,
        loadComponent: () => import('./features/entregas/pages/entregas-lista.page').then((m) => m.EntregasListaPage),
      },
      {
        // Atrás do flag Features:E1a: desligado, a rota nem casa e a URL cai no Não encontrado. Antes de entregas/:id, senão "abrir" viraria id.
        // Item de menu só com a flag (o menu a esconde). O papel (Membro+) vem da API (`permissoes.podeAbrir`); sem ele a tela diz o motivo.
        path: 'entregas/abrir',
        canMatch: [featureGuard],
        title: 'Abrir Entrega — Esteira',
        canActivate: [podeVerGuard],
        data: { feature: 'E1a', featurePapel: 'A1b' } satisfies RotaData,
        loadComponent: () => import('./features/entregas/pages/abertura.page').then((m) => m.AberturaPage),
      },
      {
        // Atrás do flag Features:E3c: desligado, a rota nem casa. Antes de entregas/:id, senão "pedir-hotfix" viraria id. Sem item de menu (o botão é da tela Entregas).
        path: 'entregas/pedir-hotfix',
        canMatch: [featureGuard],
        title: 'Pedir hotfix — Esteira',
        data: { feature: 'E3c' } satisfies RotaData,
        loadComponent: () => import('./features/entregas/pages/pedir-hotfix.page').then((m) => m.PedirHotfixPage),
      },
      {
        // Atrás do flag Features:E1b: desligado, a rota nem casa e a URL cai no Não encontrado. Sem item de menu (o menu é da E1a).
        path: 'entregas/:id',
        canMatch: [featureGuard],
        title: 'Entrega — Esteira',
        data: { feature: 'E1b' } satisfies RotaData,
        loadComponent: () => import('./features/entregas/pages/entrega.page').then((m) => m.EntregaPage),
      },
      {
        // Atrás do flag Features:A1: desligado, a rota nem casa e a URL cai no Não encontrado.
        path: 'aplicacoes',
        canMatch: [featureGuard],
        // Features:A1b ligado: só com `podeVer` (lido de /aplicacoes/permissoes); sem ele cai em /sem-acesso.
        canActivate: [podeVerGuard],
        data: { menu: { rotulo: 'Aplicações', icone: 'lucideLayoutGrid' }, feature: 'A1', featurePapel: 'A1b' } satisfies RotaData,
        children: [
          {
            path: '',
            title: 'Aplicações — Esteira',
            loadComponent: () =>
              import('./features/aplicacoes/pages/aplicacoes-lista.page').then((m) => m.AplicacoesListaPage),
          },
          {
            path: ':id',
            title: 'Aplicação — Esteira',
            loadComponent: () =>
              import('./features/aplicacoes/pages/aplicacao-detalhe.page').then((m) => m.AplicacaoDetalhePage),
          },
        ],
      },
      {
        // Atrás do flag Features:E2b: desligado, a rota nem casa (nem o menu). O item de menu é de quem tem papel em alguma Aplicação ou é MOR
        // (`podeVer`, com a A1b ligada). A rota não tem exigência de perfil: a API só devolve as Exceções
        // das Aplicações em que a pessoa tem papel (o MOR vê todas), então quem não tem papel vê a lista vazia. A gaveta mora na URL: /excecoes/:id.
        path: 'excecoes',
        canMatch: [featureGuard],
        title: 'Exceções — Esteira',
        data: { menu: { rotulo: 'Exceções', icone: 'lucideShield' }, feature: 'E2b', featurePapel: 'A1b' } satisfies RotaData,
        children: [
          { path: '', loadComponent: () => import('./features/excecoes/pages/excecoes.page').then((m) => m.ExcecoesPage) },
          { path: ':id', loadComponent: () => import('./features/excecoes/pages/excecoes.page').then((m) => m.ExcecoesPage) },
        ],
      },
      {
        // Atrás do flag Features:X1: desligado, a rota nem casa (nem o menu); ligado, qualquer pessoa autenticada abre
        // (quem não tem Aplicação vê a lista vazia). A gaveta mora na URL: /auditoria/:id.
        path: 'auditoria',
        canMatch: [featureGuard],
        title: 'Auditoria — Esteira',
        canActivate: [podeVerGuard],
        data: { menu: { rotulo: 'Auditoria', icone: 'lucideClock' }, feature: 'X1', featurePapel: 'A1b' } satisfies RotaData,
        children: [
          { path: '', loadComponent: () => import('./features/auditoria/pages/auditoria.page').then((m) => m.AuditoriaPage) },
          { path: ':id', loadComponent: () => import('./features/auditoria/pages/auditoria.page').then((m) => m.AuditoriaPage) },
        ],
      },
      {
        path: 'sem-acesso',
        title: 'Sem acesso — Esteira',
        loadComponent: () => import('./layout/pages/sem-acesso.page').then((m) => m.SemAcessoPage),
      },
      {
        path: '**',
        title: 'Página não encontrada — Esteira',
        loadComponent: () => import('./layout/pages/nao-encontrado.page').then((m) => m.NaoEncontradoPage),
      },
    ],
  },
];
