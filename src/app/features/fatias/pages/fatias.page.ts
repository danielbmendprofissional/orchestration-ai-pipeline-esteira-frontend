import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert, lucideListChecks, lucideMonitor, lucideSearch, lucideServer, lucideX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { DesligarGavetaComponent } from '../../entregas/components/desligar-gaveta.component';
import { AtualizarFatiasComponent } from '../components/atualizar-fatias.component';
import { ExcluirGavetaComponent } from '../components/excluir-gaveta.component';
import { LiberarDepoisGavetaComponent } from '../components/liberar-depois-gaveta.component';
import { FatiaGavetaComponent, type AvisoDaGaveta } from '../components/fatia-gaveta.component';
import { FatiasAvisosComponent } from '../components/fatias-avisos.component';
import { FatiasPaginacaoComponent } from '../components/fatias-paginacao.component';
import { FatiasTabelaComponent, type PedidoDeDecisao } from '../components/fatias-tabela.component';
import { FiltroAplicacoesComponent } from '../components/filtro-aplicacoes.component';
import { TempoRealDevComponent } from '../components/tempo-real-dev.component';
import { AprovarDialogoComponent } from '../components/aprovar-dialogo.component';
import type { ErroDaDecisao, MrParaAprovar } from '../components/decisao-dialogo.tipos';
import { ReabrirDialogoComponent } from '../components/reabrir-dialogo.component';
import { ReprovarDialogoComponent } from '../components/reprovar-dialogo.component';
import { FatiasService, type DadosDaExclusao, type ResultadoDaDecisao, type ResultadoDaLiberacao } from '../fatias.service';
import { ABAS_DA_E7B, type Aba, type AcaoDaFatia, type FatiaDoPainel, type ProjetoFiltro } from '../fatias.tipos';

const ABAS: { id: Aba; rotulo: string; vazio: string }[] = [
  { id: 'andamento', rotulo: 'Em andamento', vazio: 'Quando uma Fatia ganhar spec, entrar em execução ou em revisão, ela aparece aqui.' },
  { id: 'prontas', rotulo: 'Prontas para Entrega', vazio: 'Quando uma Fatia for mergeada, ela espera aqui pela Entrega.' },
  { id: 'em-entrega', rotulo: 'Em Entrega', vazio: 'As Fatias de uma Entrega aberta aparecem aqui até chegarem à produção.' },
  { id: 'aguardando', rotulo: 'Aguardando liberação', vazio: 'Quando uma Entrega for publicada sem liberar todas as Fatias, as que esperam aparecem aqui.' },
  { id: 'liberadas', rotulo: 'Liberadas', vazio: 'As Fatias liberadas, liberando ou com falha ao liberar aparecem aqui.' },
  { id: 'limpeza', rotulo: 'Limpeza pendente', vazio: 'Nenhuma limpeza pendente' },
  { id: 'todas', rotulo: 'Todas', vazio: 'Nenhuma Fatia foi lida do GitLab ainda.' },
];
const PROJETOS: { id: ProjetoFiltro; rotulo: string; icone: string }[] = [
  { id: 'api', rotulo: 'API', icone: 'lucideServer' },
  { id: 'frontend', rotulo: 'Front', icone: 'lucideMonitor' },
];
const MAXIMO_RECENTES = 5;
const INTERVALO_DE_RELEITURA_MS = 60_000;

/**
 * Painel de Fatias (smart): leitura mais, com `Features:P2` ligada, a decisão (Abrir review, Aprovar, Reprovar) das
 * Fatias Em revisão. Fala só com o `FatiasService`; os componentes de `components/` são burros. Com `Features:E1a`, a aba Prontas escolhe Fatias e leva à Abertura.
 */
@Component({
  selector: 'est-fatias-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgIcon,
    HlmButtonImports,
    AtualizarFatiasComponent,
    FatiaGavetaComponent,
    FatiasAvisosComponent,
    FatiasPaginacaoComponent,
    FatiasTabelaComponent,
    FiltroAplicacoesComponent,
    TempoRealDevComponent,
    AprovarDialogoComponent,
    ReprovarDialogoComponent,
    ReabrirDialogoComponent,
    LiberarDepoisGavetaComponent,
    ExcluirGavetaComponent,
    DesligarGavetaComponent,
  ],
  providers: [provideIcons({ lucideCircleAlert, lucideListChecks, lucideMonitor, lucideSearch, lucideServer, lucideX })],
  template: `
    <h1 class="text-2xl font-semibold tracking-tight text-fg md:text-3xl">Painel de Fatias</h1>
    @if (dominio.contagemDasAbas(); as c) {
      <p data-testid="fatias-resumo" class="mt-1 text-sm text-fg-muted">{{ c.prontas }} prontas para Entrega · {{ c.aguardando }} aguardando liberação · {{ c.andamento }} em andamento</p>
    }

    <div class="mt-4">
      <est-fatias-avisos [avisos]="dominio.avisos()" [carregando]="dominio.carregando()" (tentarDeNovo)="dominio.carregar()" />
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2" role="search" aria-label="Filtros do Painel">
      <est-filtro-aplicacoes
        [aplicacoes]="dominio.aplicacoes()"
        [selecionadas]="dominio.filtro().aplicacoes ?? []"
        [recentes]="recentes()"
        (mudou)="escolherAplicacoes($event)"
      />
      <label class="flex h-9 min-w-56 items-center gap-2 rounded-lg border border-line-strong bg-surface-1 px-3 text-fg-muted focus-within:border-brand-hover focus-within:shadow-focus">
        <ng-icon name="lucideSearch" size="16" aria-hidden="true" />
        <input
          type="search"
          class="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-dim"
          aria-label="Buscar Fatia"
          placeholder="Buscar Fatia"
          [value]="dominio.filtro().fatia ?? ''"
          (change)="dominio.filtrar({ fatia: $any($event.target).value })"
        />
      </label>
      @for (p of projetos; track p.id) {
        <button
          hlmBtn
          type="button"
          size="sm"
          [variant]="dominio.filtro().projeto === p.id ? 'default' : 'outline'"
          [attr.aria-pressed]="dominio.filtro().projeto === p.id"
          (click)="alternarProjeto(p.id)"
        >
          <ng-icon [name]="p.icone" size="14" aria-hidden="true" />{{ p.rotulo }}
        </button>
      }
      @if (dominio.comFiltro()) {
        <button hlmBtn type="button" size="sm" variant="ghost" (click)="limparFiltros()">
          <ng-icon name="lucideX" size="14" aria-hidden="true" />Limpar filtros
        </button>
      }
    </div>

    <section class="mt-4 rounded-xl border border-line bg-surface-1 shadow-edge" aria-label="Fatias">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 pt-2">
        <div role="tablist" aria-label="Estado das Fatias" class="flex flex-wrap gap-5">
          @for (a of abasVisiveis(); track a.id) {
            <button
              type="button"
              role="tab"
              class="-mb-px border-b-2 py-2.5 text-sm font-medium focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg"
              [class]="dominio.aba() === a.id ? 'border-brand-hover text-fg' : 'border-transparent text-fg-muted hover:text-fg'"
              [id]="'aba-' + a.id"
              [attr.aria-selected]="dominio.aba() === a.id"
              aria-controls="painel-fatias"
              [attr.tabindex]="dominio.aba() === a.id ? 0 : -1"
              (click)="dominio.selecionarAba(a.id)"
              (keydown.arrowright)="moverAba(1, $event)"
              (keydown.arrowleft)="moverAba(-1, $event)"
            >{{ a.rotulo }}@if (contagemDaAba(a.id); as n) { ({{ n }}) }@else if (a.id === 'aguardando' && dominio.contagemAguardando() !== null) { ({{ dominio.contagemAguardando() }}) }@if (a.id === 'limpeza' && dominio.contagemLimpeza() !== null) { ({{ dominio.contagemLimpeza() }}) }</button>
          }
        </div>
        <est-atualizar-fatias
          class="pb-2"
          [geradoEm]="dominio.geradoEm()"
          [desatualizado]="dominio.desatualizado()"
          [atualizando]="dominio.atualizando()"
          [recente]="dominio.atualizacaoRecente()"
          [tempoReal]="dominio.estadoTempoReal()"
          (atualizar)="dominio.atualizar()"
        />
      </div>

      @if (dominio.botaoAbrir(); as abrir) {
        @if (abrir.visivel) {
          <div class="flex items-center justify-end gap-3 border-b border-line px-5 py-2.5">
            <button
              hlmBtn
              type="button"
              size="sm"
              data-testid="abrir-entrega"
              [disabled]="!abrir.habilitado"
              [attr.title]="abrir.motivo"
              (click)="abrirEntrega()"
            >Abrir Entrega</button>
          </div>
        }
      }

      @if (avisoDeDecisao(); as aviso) {
        <div data-testid="decisao-aviso" role="alert" class="m-5 flex items-start gap-2 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
          <ng-icon name="lucideCircleAlert" size="16" class="mt-0.5 shrink-0 text-bad-fg" aria-hidden="true" />
          <span>{{ aviso }}</span>
        </div>
      }

      @if (mostrarVencidas()) {
        <div class="flex items-center gap-3 border-b border-line px-5 py-2.5">
          <button hlmBtn type="button" size="sm" [variant]="dominio.soVencidas() ? 'default' : 'outline'" data-testid="filtro-vencidas" [attr.aria-pressed]="dominio.soVencidas()" (click)="dominio.filtrarVencidas(!dominio.soVencidas())">Vencidas</button>
        </div>
      }

      <div id="painel-fatias" role="tabpanel" [attr.aria-labelledby]="'aba-' + dominio.aba()" [attr.aria-busy]="dominio.carregando()">
        @if (dominio.falhouAoCarregar()) {
          <div data-testid="fatias-erro" role="alert" class="m-5 flex flex-wrap items-center gap-3 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
            <ng-icon name="lucideCircleAlert" size="16" class="text-bad-fg" aria-hidden="true" />
            <span>Não foi possível carregar as Fatias.</span>
            <button hlmBtn type="button" variant="outline" size="sm" (click)="dominio.carregar()">Tentar de novo</button>
          </div>
        }
        @if (dominio.carregando()) {
          <p data-testid="fatias-carregando" role="status" class="px-5 py-3 text-sm text-fg-muted">Carregando as Fatias…</p>
        }

        @if (dominio.itens().length) {
          <div [class.opacity-60]="dominio.carregando()">
            <est-fatias-tabela
              [itens]="dominio.itens()"
              [mostrarAplicacao]="mostrarAplicacao()"
              [acoes]="acoesPorLinha()"
              [selecionavel]="dominio.botaoAbrir().visivel"
              [selecionadas]="dominio.chavesSelecionadas()"
              [aplicacaoDaSelecao]="dominio.aplicacaoDaSelecao()"
              (alternar)="dominio.alternarSelecao($event)"
              [enviando]="dominio.enviando() !== null"
              (liberar)="abrirLiberacao('liberar', $event)"
              (excluir)="abrirLiberacao('excluir', $event)"
              [excluirProntaLigada]="dominio.excluirProntaLigada()"
              [gitlabBase]="dominio.gitlabBase()"
              (pedirLimpeza)="pedirLimpezaDaLinha($event)"
              (desligar)="abrirLiberacao('desligar', $event)"
              (reexecutarLiberacao)="gesto($event, 'reexecutar')"
              (reaplicar)="gesto($event, 'reaplicar')"
              (abrir)="abrirGaveta($event)"
              (decidir)="decidir($event)"
            />
          </div>
        } @else if (!dominio.carregando() && !dominio.falhouAoCarregar() && dominio.resposta()) {
          <div data-testid="fatias-vazio" class="flex flex-col items-center gap-2 px-5 py-12 text-center text-fg-muted">
            <span class="grid size-11 place-items-center rounded-xl border border-line-strong bg-surface-2 text-fg-2"><ng-icon name="lucideListChecks" size="22" aria-hidden="true" /></span>
            <strong class="text-fg">Nenhuma Fatia aqui</strong>
            <span>{{ dominio.comFiltro() ? 'Nenhuma Fatia com esses filtros nesta aba.' : textoVazio() }}</span>
          </div>
        }
      </div>
    </section>

    <div class="mt-3">
      <est-fatias-paginacao
        [pagina]="dominio.pagina()"
        [totalPaginas]="dominio.totalPaginas()"
        [total]="dominio.total()"
        [tamanho]="dominio.tamanhoDaPagina()"
        (irPara)="dominio.irParaPagina($event)"
        (mudarTamanho)="dominio.mudarTamanho($event)"
      />
    </div>

    <p class="mt-4 text-2xs text-fg-muted">O estado das Fatias é lido do GitLab (mapa, spec, issues e MRs); ninguém o marca à mão.</p>

    <est-tempo-real-dev [aplicacaoId]="dominio.aplicacoes()[0]?.id ?? null" />

    <est-fatia-gaveta
      [aberta]="selecionada() !== null"
      [fatia]="selecionada()"
      [gaveta]="dominio.gaveta()"
      [carregando]="dominio.carregandoGaveta()"
      [falhou]="dominio.falhouGaveta()"
      [acoesLigadas]="dominio.acoesLigadas()"
      [auditoriaLigada]="auditoriaLigada"
      [aviso]="avisoDaGaveta()"
      [reexecutando]="reexecutando()"
      [permissaoReabrir]="permissaoReabrir()"
      [reabrindo]="enviando() && dialogo() === 'reabrir'"
      (reabrirMr)="pedirReabrir()"
      (reexecutar)="reexecutar($event)"
      (fechar)="fecharGaveta()"
      (tentarDeNovo)="abrirGaveta(selecionada()!)"
    />

    <est-liberar-depois-gaveta
      [aberta]="gavetaDeLiberacao() === 'liberar'"
      [codigo]="alvoLiberacao()?.codigo ?? ''"
      [titulo]="alvoLiberacao()?.titulo ?? ''"
      [repositorios]="alvoLiberacao()?.repositorios ?? []"
      [pedeMotivo]="pedeMotivo()"
      [enviando]="dominio.enviando() !== null"
      [erro]="erroDaLiberacao()"
      (confirmar)="liberarDepois($event)"
      (cancelar)="fecharLiberacao()"
    />
    <est-excluir-gaveta
      [aberta]="gavetaDeLiberacao() === 'excluir'"
      [codigo]="alvoLiberacao()?.codigo ?? ''"
      [titulo]="alvoLiberacao()?.titulo ?? ''"
      [enviando]="dominio.enviando() !== null"
      [erro]="erroDaLiberacao()"
      [semFlag]="semFlagDaExclusao()"
      [resultado]="resultadoDaExclusao()"
      [gitlabBase]="dominio.gitlabBase()"
      (confirmar)="excluir($event)"
      (pedirLimpeza)="pedirLimpezaDaGaveta()"
      (cancelar)="fecharLiberacao()"
    />
    <est-desligar-gaveta
      [aberta]="gavetaDeLiberacao() === 'desligar'"
      [fatia]="alvoLiberacao()?.codigo ?? ''"
      [enviando]="dominio.enviando() !== null"
      [erro]="erroDaLiberacao()"
      (confirmar)="desligar($event)"
      (cancelar)="fecharLiberacao()"
    />

    <est-reprovar-dialogo
      [aberto]="dialogo() === 'reprovar'"
      [codigo]="alvo()?.codigo ?? ''"
      [enviando]="enviando()"
      [erro]="erroDoDialogo()"
      (confirmar)="reprovar($event)"
      (cancelar)="fecharDialogo()"
    />
    <est-reabrir-dialogo
      [aberto]="dialogo() === 'reabrir'"
      [codigo]="selecionada()?.codigo ?? alvo()?.codigo ?? ''"
      [enviando]="enviando()"
      (confirmar)="reabrir()"
      (cancelar)="fecharDialogo()"
    />
    <est-aprovar-dialogo
      [aberto]="dialogo() === 'aprovar'"
      [codigo]="alvo()?.codigo ?? ''"
      [mrs]="mrsDoAlvo()"
      [enviando]="enviando()"
      [erro]="erroDoDialogo()"
      (confirmar)="aprovar()"
      (cancelar)="fecharDialogo()"
    />
  `,
})
export class FatiasPage implements OnInit {
  protected readonly dominio = inject(FatiasService);
  private readonly roteador = inject(Router);
  /** Só com `Features:X1` ligado a Auditoria existe: a gaveta mostra "ver na auditoria". */
  protected readonly auditoriaLigada = inject(FeatureFlagsService).isEnabled('X1');
  /** Sem a Abertura por seleção (E1a) a API não diz quem está em Entrega: a aba não existe. */
  private readonly comEntregas = inject(FeatureFlagsService).isEnabled('E1a');
  /** As abas novas (E7b) só existem com `Features:E7b`. */
  protected readonly abasVisiveis = computed(() => ABAS.filter((a) => (a.id !== 'em-entrega' || this.comEntregas) && (!ABAS_DA_E7B.includes(a.id) || this.dominio.abasNovasLigadas()) && (a.id !== 'limpeza' || this.dominio.limpezaLigada())));
  /** E8b: o filtro Vencidas vale na aba Limpeza pendente e em Aguardando liberação. */
  protected readonly mostrarVencidas = computed(() => this.dominio.limpezaLigada() && (this.dominio.aba() === 'limpeza' || this.dominio.aba() === 'aguardando'));
  protected readonly projetos = PROJETOS;
  /** Número ao lado da aba; zero não aparece (a de Aguardando liberação e a de Limpeza têm a leitura própria, que mostra o zero). */
  protected contagemDaAba(aba: Aba): number | null {
    const c = this.dominio.contagemDasAbas?.();
    if (!c || aba === 'limpeza' || aba === 'aguardando') return null;
    return Number(aba === 'em-entrega' ? c.emEntrega : c[aba]) || null;
  }
  /** Aplicações escolhidas há pouco, só nesta sessão da página (nada no navegador). */
  protected readonly recentes = signal<string[]>([]);
  protected readonly selecionada = signal<FatiaDoPainel | null>(null);
  /** Com uma Aplicação só filtrada a coluna Aplicação sobra. */
  protected readonly mostrarAplicacao = computed(() => this.dominio.filtro().aplicacoes?.length !== 1);
  protected readonly textoVazio = computed(() => ABAS.find((a) => a.id === this.dominio.aba())?.vazio ?? '');

  // decisões (P2): os diálogos são da página; a regra e as chamadas ficam no `FatiasService`
  protected readonly dialogo = signal<'aprovar' | 'reprovar' | 'reabrir' | null>(null);
  /** Última Fatia escolhida; não zera ao fechar para o título não piscar na animação de saída. */
  protected readonly alvo = signal<FatiaDoPainel | null>(null);
  protected readonly enviando = signal(false);
  protected readonly erroDoDialogo = signal<ErroDaDecisao | null>(null);
  protected readonly avisoDeDecisao = signal<string | null>(null);
  protected readonly acoesPorLinha = computed(
    () => new Map(this.dominio.itens().map((f) => [f.aplicacaoId + f.codigo, this.dominio.acoesDaLinha(f)] as const)),
  );
  /** MRs abertas da gaveta, se ela é desta Fatia; senão um item por projeto (a linha não traz as MRs). */
  protected readonly mrsDoAlvo = computed<MrParaAprovar[]>(() => {
    const f = this.alvo();
    if (!f) return [];
    const g = this.dominio.gaveta();
    if (g && g.aplicacaoId === f.aplicacaoId && g.codigo === f.codigo) {
      const abertas = g.repositorios.flatMap((r) => r.mrs.filter((m) => m.estado === 'opened').map((m) => ({ repositorio: r.repositorio, iid: m.iid, titulo: m.titulo })));
      if (abertas.length) return abertas;
    }
    return f.repositorios.map((repositorio) => ({ repositorio }));
  });

  /** Leva à Abertura com a Aplicação e as Fatias marcadas (`?aplicacao=<id>&fatias=V6,V7`). */
  protected abrirEntrega(): void {
    const destino = this.dominio.destinoDaAbertura();
    if (!destino || !this.dominio.botaoAbrir().habilitado) return;
    void this.roteador.navigate(['/entregas/abrir'], { queryParams: { aplicacao: destino.aplicacao, fatias: destino.fatias } });
  }

  protected async decidir(pedido: PedidoDeDecisao): Promise<void> {
    this.avisoDeDecisao.set(null);
    this.alvo.set(pedido.fatia);
    if (pedido.tipo === 'abrirReview') {
      const r = await this.dominio.abrirReview(pedido.fatia);
      if (!r.ok) this.avisoDeDecisao.set(r.mensagem ?? 'Não foi possível pedir o review.');
      return;
    }
    this.erroDoDialogo.set(null);
    this.dialogo.set(pedido.tipo);
  }

  protected readonly avisoDaGaveta = signal<AvisoDaGaveta | null>(null);
  protected readonly reexecutando = signal(false);

  /** Reexecutar uma Ação da gaveta: mostra o estado (202) ou o erro de negócio como texto e recarrega a gaveta (a lista o serviço já recarregou). */
  protected async reexecutar(acao: AcaoDaFatia): Promise<void> {
    const f = this.selecionada();
    if (!f || this.reexecutando()) return;
    this.reexecutando.set(true);
    this.avisoDaGaveta.set(null);
    try {
      const r = await this.dominio.reexecutar(f, acao);
      if (r.ok) {
        const nova = r.acoes[0];
        this.avisoDaGaveta.set({ tipo: 'ok', texto: `Reexecução pedida${nova ? ` (${nova.estado})` : ''}. A lista foi atualizada.` });
        await this.dominio.abrirGaveta(f.aplicacaoId, f.codigo);
      } else {
        this.avisoDaGaveta.set({ tipo: 'erro', texto: r.mensagem ?? 'Não foi possível reexecutar a Ação.' });
      }
    } finally {
      this.reexecutando.set(false);
    }
  }

  /** Reabrir MR (P2c): só com a Fatia em correção; a permissão vem da gaveta, que traz `podeReabrir` da API. */
  protected readonly permissaoReabrir = computed(() => {
    const g = this.dominio.gaveta();
    return g?.emCorrecao ? (this.dominio.acoesDaLinha(g)?.reabrir ?? null) : null;
  });

  protected pedirReabrir(): void {
    this.avisoDaGaveta.set(null);
    this.dialogo.set('reabrir');
  }

  /** Confirmar: chama a rota uma vez; o 202 vira "reabrindo" e o erro de negócio vira texto no aviso da gaveta (a lista o serviço já recarregou). */
  protected async reabrir(): Promise<void> {
    const g = this.dominio.gaveta();
    if (!g || this.enviando()) return;
    this.enviando.set(true);
    try {
      const r = await this.dominio.reabrir(g);
      this.dialogo.set(null);
      if (r.ok) {
        const nova = r.acoes[0];
        this.avisoDaGaveta.set({ tipo: 'ok', texto: `Reabrindo a MR de ${g.codigo}${nova ? ` (${nova.estado})` : ''}. A lista foi atualizada.` });
        await this.dominio.abrirGaveta(g.aplicacaoId, g.codigo);
      } else {
        this.avisoDaGaveta.set({ tipo: 'erro', texto: r.mensagem ?? 'Não foi possível reabrir a MR.' });
      }
    } finally {
      this.enviando.set(false);
    }
  }

  protected aprovar(): Promise<void> {
    return this.enviar((f) => this.dominio.aprovar(f));
  }

  protected reprovar(comentario: string): Promise<void> {
    return this.enviar((f) => this.dominio.reprovar(f, comentario));
  }

  protected fecharDialogo(): void {
    if (!this.enviando()) this.dialogo.set(null);
  }

  private async enviar(pedir: (f: FatiaDoPainel) => Promise<ResultadoDaDecisao>): Promise<void> {
    const f = this.alvo();
    if (!f || this.enviando()) return;
    this.enviando.set(true);
    this.erroDoDialogo.set(null);
    try {
      const r = await pedir(f);
      if (r.ok) this.dialogo.set(null);
      else this.erroDoDialogo.set({ codigo: r.codigo, mensagem: r.mensagem });
    } finally {
      this.enviando.set(false);
    }
  }

  // liberar depois, excluir e desligar (E7b): gavetas da página; a regra e as chamadas ficam no `FatiasService`
  protected readonly gavetaDeLiberacao = signal<'liberar' | 'excluir' | 'desligar' | null>(null);
  /** Última Fatia escolhida; não zera ao fechar para o título não piscar na animação de saída. */
  protected readonly alvoLiberacao = signal<FatiaDoPainel | null>(null);
  protected readonly erroDaLiberacao = signal<string | null>(null);
  /** A API recusou por falta do motivo da autoaprovação (a linha não diz quem abriu a Entrega de origem). */
  protected readonly pedeMotivo = signal(false);

  protected abrirLiberacao(tipo: 'liberar' | 'excluir' | 'desligar', fatia: FatiaDoPainel): void {
    this.avisoDeDecisao.set(null);
    this.erroDaLiberacao.set(null);
    this.pedeMotivo.set(false);
    this.resultadoDaExclusao.set(null);
    this.alvoLiberacao.set(fatia);
    this.gavetaDeLiberacao.set(tipo);
  }

  protected fecharLiberacao(): void {
    if (this.dominio.enviando() === null) this.gavetaDeLiberacao.set(null);
  }

  protected liberarDepois(motivo: string | null): Promise<void> {
    return this.concluir((f) => this.dominio.liberarDepois(f, motivo), (r) => {
      if (r.codigo === 'liberacao.motivo-invalido' || r.codigo === 'aprovacao.quem-abriu-nao-decide') this.pedeMotivo.set(true);
    });
  }

  // excluir Fatia Pronta (E8): a gaveta fica aberta com o resultado (link da issue de limpeza ou reenvio)
  protected readonly resultadoDaExclusao = signal<DadosDaExclusao | null>(null);

  private ehPronta(f: FatiaDoPainel | null): boolean {
    return !!f && f.estado === 'pronta-para-entrega' && this.dominio.excluirProntaLigada();
  }

  /** E8b: com a limpeza ligada, a exclusão da Fatia aguardando também cria a issue e mostra o resultado (link ou reenvio), como a da Pronta. */
  private ehAguardandoComIssue(f: FatiaDoPainel | null): boolean {
    return !!f && f.estado === 'aguardando-liberacao' && this.dominio.limpezaLigada();
  }

  private comResultadoDeExclusao(f: FatiaDoPainel | null): boolean {
    return this.ehPronta(f) || this.ehAguardandoComIssue(f);
  }

  /** `null` = Fatia aguardando sem E8b (texto da E7b); `false`/`true` = com/sem flag. A leitura sem flag (`flag` ausente) conta como com flag: a API recusa se não souber. A aguardando é sempre com flag. */
  protected semFlagDaExclusao(): boolean | null {
    const f = this.alvoLiberacao();
    if (this.ehAguardandoComIssue(f)) return false;
    return this.ehPronta(f) ? f!.flag === false : null;
  }

  protected async excluir(motivo: string): Promise<void> {
    const f = this.alvoLiberacao();
    if (!this.comResultadoDeExclusao(f)) return this.concluir((x) => this.dominio.excluir(x, motivo));
    if (this.dominio.enviando() !== null) return;
    this.erroDaLiberacao.set(null);
    const r = await this.dominio.excluirPronta(f!, motivo);
    if (r.ok) this.resultadoDaExclusao.set(r.dados);
    else if (r.mensagem) this.erroDaLiberacao.set(r.mensagem);
  }

  protected async pedirLimpezaDaGaveta(): Promise<void> {
    const f = this.alvoLiberacao();
    if (!f || this.dominio.enviando() !== null) return;
    this.erroDaLiberacao.set(null);
    const r = await this.dominio.pedirLimpeza(f);
    if (r.ok) this.resultadoDaExclusao.set(r.dados);
    else if (r.mensagem) this.erroDaLiberacao.set(r.mensagem);
  }

  /** Reenvio direto da linha Excluída em "Todas": o erro vira o aviso da página. */
  protected async pedirLimpezaDaLinha(fatia: FatiaDoPainel): Promise<void> {
    this.avisoDeDecisao.set(null);
    const r = await this.dominio.pedirLimpeza(fatia);
    if (!r.ok) this.avisoDeDecisao.set(r.mensagem ?? 'Não foi possível concluir a ação. Tente de novo.');
  }

  protected desligar(motivo: string): Promise<void> {
    return this.concluir((f) => this.dominio.desligar(f, motivo));
  }

  /** Reexecutar e Reaplicar saem direto da linha (sem gaveta): o erro vira o aviso da página, como texto. */
  protected async gesto(fatia: FatiaDoPainel, qual: 'reexecutar' | 'reaplicar'): Promise<void> {
    this.avisoDeDecisao.set(null);
    const r = await (qual === 'reexecutar' ? this.dominio.reexecutarLiberacao(fatia) : this.dominio.reaplicar(fatia));
    if (!r.ok) this.avisoDeDecisao.set(r.mensagem ?? 'Não foi possível concluir a ação. Tente de novo.');
  }

  private async concluir(pedir: (f: FatiaDoPainel) => Promise<ResultadoDaLiberacao>, aoFalhar?: (r: { codigo: string | null }) => void): Promise<void> {
    const f = this.alvoLiberacao();
    if (!f || this.dominio.enviando() !== null) return;
    this.erroDaLiberacao.set(null);
    const r = await pedir(f);
    if (r.ok) {
      this.gavetaDeLiberacao.set(null);
      return;
    }
    aoFalhar?.(r);
    this.erroDaLiberacao.set(r.mensagem ?? 'Não foi possível concluir a ação. Tente de novo.');
  }

  constructor() {
    const releitura = setInterval(() => void this.dominio.relerSePendente(), INTERVALO_DE_RELEITURA_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(releitura);
      this.dominio.pararTempoReal();
    });
  }

  ngOnInit(): void {
    void this.dominio.carregar();
    void this.dominio.carregarContagemAguardando();
    void this.dominio.carregarContagemLimpeza();
    this.dominio.acompanharTempoReal();
  }

  protected escolherAplicacoes(ids: string[]): void {
    this.recentes.update((atuais) => [...new Set([...ids.filter((id) => !atuais.includes(id)), ...atuais])].slice(0, MAXIMO_RECENTES));
    void this.dominio.filtrar({ aplicacoes: ids });
  }

  protected alternarProjeto(projeto: ProjetoFiltro): void {
    void this.dominio.filtrar({ projeto: this.dominio.filtro().projeto === projeto ? undefined : projeto });
  }

  protected limparFiltros(): void {
    void this.dominio.filtrar({ fatia: undefined, projeto: undefined, aplicacoes: undefined });
  }

  protected moverAba(passo: number, evento: Event): void {
    evento.preventDefault();
    const visiveis = this.abasVisiveis();
    const indice = visiveis.findIndex((a) => a.id === this.dominio.aba());
    const destino = visiveis[(indice + passo + visiveis.length) % visiveis.length];
    void this.dominio.selecionarAba(destino.id);
    document.getElementById('aba-' + destino.id)?.focus();
  }

  protected abrirGaveta(fatia: FatiaDoPainel): void {
    this.selecionada.set(fatia);
    this.avisoDaGaveta.set(null);
    void this.dominio.abrirGaveta(fatia.aplicacaoId, fatia.codigo);
  }

  protected fecharGaveta(): void {
    this.selecionada.set(null);
    this.avisoDaGaveta.set(null);
    this.dominio.fecharGaveta();
  }
}
