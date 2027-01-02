import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, ViewEncapsulation, computed, inject, signal, effect } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert, lucideGitBranch, lucideList, lucideListChecks, lucideMonitor, lucidePlus, lucideSearch, lucideServer, lucideX, lucideLoader } from '@ng-icons/lucide';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { DesligarDialogoComponent, type PedidoDeDesligar, type ProjetoLigado } from '../../../shared/ui/desligar/desligar-dialogo.component';
import { AvisoDaMainComponent } from '../../entregas/components/aviso-da-main.component';
import { AtualizarFatiasComponent } from '../components/atualizar-fatias.component';
import { ExcluirGavetaComponent } from '../components/excluir-gaveta.component';
import { LiberarDepoisGavetaComponent } from '../components/liberar-depois-gaveta.component';
import { FatiaGavetaComponent, type AvisoDaGaveta } from '../components/fatia-gaveta.component';
import { FatiasAvisosComponent } from '../components/fatias-avisos.component';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { FatiaOperacoesComponent, type PedidoDeDecisao } from '../components/fatia-operacoes.component';
import { FatiasTabelaComponent } from '../components/fatias-tabela.component';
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
  { id: 'limpeza', rotulo: 'Limpeza pendente', vazio: 'Nenhuma limpeza pendente' },
  { id: 'liberadas', rotulo: 'Liberadas', vazio: 'As Fatias liberadas, liberando ou com falha ao liberar aparecem aqui.' },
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
import { proximaOrdem, type Ordem } from '../../../shared/ui/ordenar/ordenar';
import type { ColunaOrdenavel } from '../fatias.tipos';

import { AvisosDaTela } from '../../../shared/ui/avisos/avisos-da-tela';
import { PopComponent } from '../../../shared/ui/avisos/pop.component';
import { SinoDeAvisosComponent } from '../../../shared/ui/avisos/sino-de-avisos.component';
@Component({
  selector: 'est-fatias-page',
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/painel.css',
  host: { class: 'pf' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PopComponent, SinoDeAvisosComponent, AvisoDaMainComponent, 
    NgIcon,
    RouterLink,
    FatiaOperacoesComponent,
    AtualizarFatiasComponent,
    FatiaGavetaComponent,
    FatiasAvisosComponent,
    PaginacaoComponent,
    FatiasTabelaComponent,
    FiltroAplicacoesComponent,
    TempoRealDevComponent,
    AprovarDialogoComponent,
    ReprovarDialogoComponent,
    ReabrirDialogoComponent,
    LiberarDepoisGavetaComponent,
    ExcluirGavetaComponent,
    DesligarDialogoComponent,
  ],
  providers: [AvisosDaTela, provideIcons({ lucideLoader, lucideCircleAlert, lucideGitBranch, lucideList, lucideListChecks, lucideMonitor, lucidePlus, lucideSearch, lucideServer, lucideX })],
  template: `
    <div class="crumb"><ng-icon name="lucideList" size="16" aria-hidden="true" />Painel de Fatias</div>
    <div class="topo">
      <div class="titulo-e-sino"><h1>Painel de Fatias</h1><est-sino-de-avisos /></div>
      <est-atualizar-fatias
        [geradoEm]="dominio.geradoEm()"
        [desatualizado]="dominio.desatualizado()"
        [atualizando]="dominio.atualizando()"
        [recente]="dominio.atualizacaoRecente()"
        [tempoReal]="dominio.estadoTempoReal()"
        (atualizar)="dominio.atualizar()"
      />
    </div>
    @if (dominio.contagemDasAbas(); as c) {
      <p data-testid="fatias-resumo" class="resumo-t">{{ c.prontas }} prontas para Entrega · {{ c.aguardando }} aguardando liberação · {{ c.andamento }} em andamento</p>
    }


    <div class="pops">
      @if (dominio.avisos().length) {
        <est-fatias-avisos [avisos]="dominio.avisos()" [carregando]="dominio.carregando()" (tentarDeNovo)="dominio.carregar()" />
      }
    @if (esperandoMerge(); as codigo) {
      <est-pop andamento chave="merge"><div data-testid="aguardando-merge" role="status" class="faixa run">
        <ng-icon name="lucideLoader" size="16" class="spin shrink-0" aria-hidden="true" />
        <span><strong>Aguardando o GitLab.</strong> A {{ codigo }} está sendo mesclada e aparece aqui sozinha.</span>
      </div></est-pop>
    }
    @if (avisoDeDecisao(); as aviso) {
      <est-pop chave="decisao"><div data-testid="decisao-aviso" role="alert" class="faixa bad">
        <ng-icon name="lucideCircleAlert" size="16" class="shrink-0" aria-hidden="true" />
        <span>{{ aviso }}</span>
      </div></est-pop>
    }
    @if (aplicacoesComProntas().length) {
      <est-aviso-da-main [aplicacoes]="aplicacoesComProntas()" />
    }
    </div>

    <div class="filtrobar" role="search" aria-label="Filtros do Painel">
      <est-filtro-aplicacoes
        [aplicacoes]="dominio.aplicacoes()"
        [selecionadas]="dominio.filtro().aplicacoes ?? []"
        [recentes]="recentes()"
        (mudou)="escolherAplicacoes($event)"
      />
      <label class="busca-f">
        <ng-icon name="lucideSearch" size="16" aria-hidden="true" />
        <input
          type="search"
          aria-label="Buscar Fatia"
          placeholder="Buscar Fatia por código ou título"
          [value]="dominio.filtro().fatia ?? ''"
          (change)="dominio.filtrar({ fatia: $any($event.target).value })"
        />
      </label>
      @for (p of projetos; track p.id) {
        <button type="button" class="f sm" [class.on]="dominio.filtro().projeto === p.id" [attr.aria-pressed]="dominio.filtro().projeto === p.id" (click)="alternarProjeto(p.id)">
          <ng-icon [name]="p.icone" size="14" aria-hidden="true" />{{ p.rotulo }}
        </button>
      }
      @if (mostrarVencidas()) {
        <button type="button" class="f sm" data-testid="filtro-vencidas" [class.on]="dominio.soVencidas()" [attr.aria-pressed]="dominio.soVencidas()" (click)="dominio.filtrarVencidas(!dominio.soVencidas())">Vencidas</button>
      }
      @if (dominio.comFiltro()) {
        <button type="button" class="f sm" (click)="limparFiltros()"><ng-icon name="lucideX" size="14" aria-hidden="true" />Limpar filtros</button>
      }
    </div>

    <div role="tablist" aria-label="Estado das Fatias" class="tabs">
      @for (a of abasVisiveis(); track a.id) {
        <button
          type="button"
          role="tab"
          class="tab"
          [class.on]="dominio.aba() === a.id"
          [id]="'aba-' + a.id"
          [attr.aria-selected]="dominio.aba() === a.id"
          aria-controls="painel-fatias"
          [attr.tabindex]="dominio.aba() === a.id ? 0 : -1"
          (click)="dominio.selecionarAba(a.id)"
          (keydown.arrowright)="moverAba(1, $event)"
          (keydown.arrowleft)="moverAba(-1, $event)"
        >{{ a.rotulo }}@if (contagemDaAba(a.id) !== null) {<span class="n">{{ contagemDaAba(a.id) }}</span>}</button>
      }
    </div>




    <section class="box" aria-label="Fatias">
      <div id="painel-fatias" role="tabpanel" [attr.aria-labelledby]="'aba-' + dominio.aba()" [attr.aria-busy]="dominio.carregando()">
        @if (dominio.falhouAoCarregar()) {
          <div data-testid="fatias-erro" role="alert" class="faixa bad !m-4">
            <ng-icon name="lucideCircleAlert" size="16" class="shrink-0" aria-hidden="true" />
            <span>Não foi possível carregar as Fatias.</span>
            <button type="button" class="btn g sm" (click)="dominio.carregar()">Tentar de novo</button>
          </div>
        }
        @if (dominio.carregando()) {
          <p data-testid="fatias-carregando" role="status" class="txt px-4 py-2">Carregando as Fatias…</p>
        }

        @if (dominio.itens().length) {
          <div class="tw" tabindex="0" role="region" aria-label="Tabela de Fatias" [class.opacity-60]="dominio.carregando()">
            <est-fatias-tabela
              [itens]="dominio.itens()"
              [mostrarAplicacao]="mostrarAplicacao()"
              [selecionavel]="dominio.botaoAbrir().visivel"
              [selecionadas]="dominio.chavesSelecionadas()"
              [aplicacaoDaSelecao]="dominio.aplicacaoDaSelecao()"
              (alternar)="dominio.alternarSelecao($event)"
              (abrir)="abrirGaveta($event)"
              [ordem]="ordemDasFatias()"
              (ordenar)="ordenarFatias($event)"
            />
          </div>
        } @else if (!dominio.carregando() && !dominio.falhouAoCarregar() && dominio.resposta()) {
          <div data-testid="fatias-vazio" class="vazio">
            <span class="ib"><ng-icon name="lucideListChecks" size="22" aria-hidden="true" /></span>
            <b class="text-fg">Nenhuma Fatia aqui</b>
            <span>{{ dominio.comFiltro() ? 'Nenhuma Fatia com esses filtros nesta aba.' : textoVazio() }}</span>
          </div>
        }
      </div>
    </section>

    <est-paginacao
      [pagina]="dominio.pagina()"
      [totalPaginas]="dominio.totalPaginas()"
      [total]="dominio.total()"
      [tamanho]="dominio.tamanhoDaPagina()"
      (irPara)="dominio.irParaPagina($event)"
      (mudarTamanho)="dominio.mudarTamanho($event)"
    />

    @if (dominio.botaoAbrir(); as abrir) {
      @if (abrir.visivel) {
        <div class="barra-acao rodape-acao">
          <button type="button" class="btn p" data-testid="abrir-entrega" [disabled]="!abrir.habilitado" [attr.title]="abrir.motivo" (click)="abrirEntrega()">
            <ng-icon name="lucidePlus" size="16" aria-hidden="true" />Abrir Entrega ({{ dominio.chavesSelecionadas().size }})
          </button>
        </div>
      }
    }

    <p class="obs"><ng-icon name="lucideList" aria-hidden="true" />O estado das Fatias é lido do GitLab (mapa, spec, issues e MRs); ninguém o marca à mão.</p>

    <est-tempo-real-dev [aplicacaoId]="dominio.aplicacoes()[0]?.id ?? null" />

    <est-fatia-gaveta
      [aberta]="selecionada() !== null"
      [fatia]="fatiaAberta()"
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
      (tentarDeNovo)="abrirGaveta(fatiaAberta()!)"
    >
      @if (fatiaAberta(); as f) {
        @if (f.estado === 'em-revisao' && dominio.acoesLigadas()) {
          <a class="linkr mb-3" data-testid="ver-em-reviews" routerLink="/fatias/reviews" [queryParams]="parametrosDoReview(f)">
            <ng-icon name="lucideGitBranch" size="14" aria-hidden="true" />Ver em Reviews
          </a>
        }
        <est-fatia-operacoes
          [fatia]="f"
          [acoes]="acoesDaAberta()"
          [enviando]="dominio.enviando() !== null"
          [excluirProntaLigada]="dominio.excluirProntaLigada()"
          [gitlabBase]="dominio.gitlabBase()"
          [podeDesligar]="projetosLigados().length > 0"
          (decidir)="decidir($event)"
          (liberar)="abrirLiberacao('liberar', $event)"
          (excluir)="abrirLiberacao('excluir', $event)"
          (desligar)="abrirLiberacao('desligar', $event)"
          (pedirLimpeza)="pedirLimpezaDaLinha($event)"
          (reexecutarLiberacao)="gesto($event, 'reexecutar')"
          (reaplicar)="gesto($event, 'reaplicar')"
        />
      }
    </est-fatia-gaveta>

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
    <est-desligar-dialogo
      [aberto]="gavetaDeLiberacao() === 'desligar'"
      [fatia]="alvoLiberacao()?.codigo ?? ''"
      [projetos]="projetosLigados()"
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
  /** Sem escolha, a API manda o código maior (a Fatia mais nova) primeiro. */
  protected readonly ordemDasFatias = computed<Ordem>(() => {
    const f = this.dominio.filtro();
    return { coluna: f.sort ?? 'codigo', sentido: f.order ?? 'desc' };
  });
  protected ordenarFatias(coluna: ColunaOrdenavel): void {
    const { sentido } = proximaOrdem(this.ordemDasFatias(), coluna);
    void this.dominio.ordenar(coluna, sentido);
  }
  /** Aplicações com Fatia Pronta na tela: é delas que importa saber se a main está verde. */
  protected readonly aplicacoesComProntas = computed(() =>
    this.comEntregas ? [...new Set(this.dominio.itens().filter((f) => f.estado === 'pronta-para-entrega').map((f) => f.aplicacaoId))] : [],
  );
  private readonly roteador = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  /** Só com `Features:X1` ligado a Auditoria existe: a gaveta mostra "ver na auditoria". */
  protected readonly auditoriaLigada = inject(FeatureFlagsService).isEnabled('X1');
  /** Sem a Abertura por seleção (E1a) a API não diz quem está em Entrega: a aba não existe. */
  private readonly comEntregas = inject(FeatureFlagsService).isEnabled('E1a');
  /** As abas novas (E7b) só existem com `Features:E7b`. */
  protected readonly abasVisiveis = computed(() => ABAS.filter((a) => (a.id !== 'em-entrega' || this.comEntregas) && (!ABAS_DA_E7B.includes(a.id) || this.dominio.abasNovasLigadas()) && (a.id !== 'limpeza' || this.dominio.limpezaLigada())));
  /** E8b: o filtro Vencidas vale na aba Limpeza pendente e em Aguardando liberação. */
  protected readonly mostrarVencidas = computed(() => this.dominio.limpezaLigada() && (this.dominio.aba() === 'limpeza' || this.dominio.aba() === 'aguardando'));
  protected readonly projetos = PROJETOS;
  /** Número ao lado da aba, inclusive o zero; `null` só antes da primeira leitura. */
  protected contagemDaAba(aba: Aba): number | null {
    const c = this.dominio.contagemDasAbas?.();
    if (aba === 'limpeza') return this.dominio.contagemLimpeza();
    if (aba === 'aguardando') return this.dominio.contagemAguardando() ?? (c ? Number(c.aguardando) : null);
    if (aba === 'em-revisao') return null; // é a tela de Reviews, não uma aba daqui
    return c ? Number((aba === 'em-entrega' ? c.emEntrega : c[aba]) ?? 0) : null;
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
  /** A Fatia da gaveta como a lista a tem agora; fora da página atual, a que foi clicada. */
  protected readonly fatiaAberta = computed(() => {
    const s = this.selecionada();
    return s ? (this.dominio.itens().find((f) => f.aplicacaoId === s.aplicacaoId && f.codigo === s.codigo) ?? s) : null;
  });
  protected readonly acoesDaAberta = computed(() => {
    const f = this.fatiaAberta();
    // em produção (ou excluída) não há mais review a decidir
    return f && !['aguardando-liberacao', 'liberada', 'excluida'].includes(f.estado) ? this.dominio.acoesDaLinha(f) : null;
  });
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
    this.limparAvisos();
    this.alvo.set(pedido.fatia);
    if (pedido.tipo === 'abrirReview') {
      const r = await this.dominio.abrirReview(pedido.fatia);
      if (!r.ok) this.avisar(r.mensagem ?? 'Não foi possível pedir o review.');
      else {
        // o acompanhamento do preview é na tela de Reviews, com a Fatia destacada
        this.fecharGaveta();
        void this.roteador.navigate(['/fatias/reviews'], { queryParams: this.parametrosDoReview(pedido.fatia) });
      }
      return;
    }
    this.erroDoDialogo.set(null);
    this.dialogo.set(pedido.tipo);
  }

  protected parametrosDoReview(f: FatiaDoPainel): { fatia: string; aplicacao: string } {
    return { fatia: f.codigo, aplicacao: f.aplicacaoId };
  }

  protected readonly avisoDaGaveta = signal<AvisoDaGaveta | null>(null);

  /** Com a gaveta aberta o erro aparece nela (o aviso da página ficaria atrás do véu). */
  private avisar(texto: string): void {
    if (this.selecionada()) this.avisoDaGaveta.set({ tipo: 'erro', texto });
    else this.avisoDeDecisao.set(texto);
  }

  private limparAvisos(): void {
    this.avisoDeDecisao.set(null);
    this.avisoDaGaveta.set(null);
  }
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

  protected async aprovar(): Promise<void> {
    await this.enviar((f) => this.dominio.aprovar(f));
    if (this.dominio.mesclando()) this.fecharGaveta();
  }

  /** O código da Fatia aprovada enquanto ela não chega em Prontas; a lista é relida até chegar (no máximo 2 minutos). */
  protected readonly esperandoMerge = computed(() => {
    const alvo = this.dominio.mesclando();
    if (!alvo || this.dominio.aba() !== 'prontas') return null;
    return this.dominio.itens().some((f) => f.codigo === alvo.codigo && f.aplicacaoId === alvo.aplicacaoId && f.estado === 'pronta-para-entrega') ? null : alvo.codigo;
  });
  private readonly efeitoDoMerge = effect((aoLimpar) => {
    if (!this.esperandoMerge()) return;
    const consulta = setInterval(() => void this.dominio.reler(), 3000);
    const desiste = setTimeout(() => this.dominio.mesclando.set(null), 120_000);
    aoLimpar(() => {
      clearInterval(consulta);
      clearTimeout(desiste);
    });
  });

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
    // como no protótipo, a gaveta da ação toma o lugar da gaveta da Fatia; o desligar é um pop-up por cima dela, e cancelar volta para ela
    if (tipo !== 'desligar') this.fecharGaveta();
    this.avisoDeDecisao.set(null);
    this.erroDaLiberacao.set(null);
    this.pedeMotivo.set(false);
    this.resultadoDaExclusao.set(null);
    this.alvoLiberacao.set(fatia);
    this.gavetaDeLiberacao.set(tipo);
    if (tipo === 'liberar') void this.conferirAutoaprovacao(fatia);
  }

  /** O motivo aparece já na abertura quando a liberação será autoaprovação. */
  private async conferirAutoaprovacao(fatia: FatiaDoPainel): Promise<void> {
    if (!(await this.dominio.seraAutoaprovacao(fatia))) return;
    const alvo = this.alvoLiberacao();
    if (alvo?.aplicacaoId === fatia.aplicacaoId && alvo.codigo === fatia.codigo) this.pedeMotivo.set(true);
  }

  protected fecharLiberacao(): void {
    if (this.dominio.enviando() === null) this.gavetaDeLiberacao.set(null);
  }

  protected async liberarDepois(motivo: string | null): Promise<void> {
    const alvo = this.alvoLiberacao();
    await this.concluir((f) => this.dominio.liberarDepois(f, motivo), (r) => {
      if (r.codigo === 'liberacao.motivo-invalido' || r.codigo === 'aprovacao.quem-abriu-nao-decide') this.pedeMotivo.set(true);
    });
    const entrega = alvo?.liberacao?.entregaId ?? alvo?.entregaId;
    if (this.gavetaDeLiberacao() === null && entrega) this.irParaEntrega(entrega);
  }

  /** Quem executa é uma pipeline: a Entrega abre já na Liberação, com o andamento e o link. */
  private irParaEntrega(entrega: string): void {
    void this.roteador.navigate(['/entregas', entrega], { queryParams: { ver: 'liberacao' } });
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

  /** Reenvio pela gaveta da Fatia excluída. */
  protected async pedirLimpezaDaLinha(fatia: FatiaDoPainel): Promise<void> {
    this.limparAvisos();
    const r = await this.dominio.pedirLimpeza(fatia);
    if (!r.ok) this.avisar(r.mensagem ?? 'Não foi possível concluir a ação. Tente de novo.');
  }

  protected async desligar(pedido: PedidoDeDesligar): Promise<void> {
    const alvo = this.alvoLiberacao();
    await this.concluir((f) => this.dominio.desligar(f, pedido.motivo, pedido.projetos));
    // quem executa é uma pipeline: leva à Entrega, onde a Liberação mostra o andamento e o link
    const entrega = alvo?.liberacao?.entregaId ?? alvo?.entregaId;
    if (this.gavetaDeLiberacao() === null && entrega) return this.irParaEntrega(entrega);
    // a gaveta continua aberta: relê onde o flag segue ligado
    const aberta = this.fatiaAberta();
    if (this.gavetaDeLiberacao() === null && aberta) await this.carregarProjetosLigados(aberta);
  }

  /** Reexecutar e Reaplicar saem direto da gaveta da Fatia; o erro vira aviso, como texto. */
  protected async gesto(fatia: FatiaDoPainel, qual: 'reexecutar' | 'reaplicar'): Promise<void> {
    this.limparAvisos();
    const r = await (qual === 'reexecutar' ? this.dominio.reexecutarLiberacao(fatia) : this.dominio.reaplicar(fatia));
    if (!r.ok) this.avisar(r.mensagem ?? 'Não foi possível concluir a ação. Tente de novo.');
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
    void this.abrirDoLink();
  }

  /** `?aplicacao=&fatia=`: quem vem de outra tela (a Entrega) cai no Painel com a gaveta da Fatia aberta. */
  private async abrirDoLink(): Promise<void> {
    const parametros = this.rota.snapshot.queryParamMap;
    const [aplicacao, codigo] = [parametros.get('aplicacao'), parametros.get('fatia')];
    if (!aplicacao || !codigo) return;
    const fatia = await this.dominio.localizar(aplicacao, codigo);
    if (fatia) this.abrirGaveta(fatia);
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
    void this.carregarProjetosLigados(fatia);
  }

  /** Lido ao abrir a gaveta; o diálogo de desligar usa a mesma lista depois que ela fecha. */
  protected readonly projetosLigados = signal<ProjetoLigado[]>([]);

  private async carregarProjetosLigados(fatia: FatiaDoPainel): Promise<void> {
    this.projetosLigados.set([]);
    const projetos = await this.dominio.projetosLigados(fatia);
    const aberta = this.selecionada();
    if (aberta?.aplicacaoId === fatia.aplicacaoId && aberta.codigo === fatia.codigo) this.projetosLigados.set(projetos);
  }

  protected fecharGaveta(): void {
    this.selecionada.set(null);
    this.avisoDaGaveta.set(null);
    this.dominio.fecharGaveta();
  }
}
