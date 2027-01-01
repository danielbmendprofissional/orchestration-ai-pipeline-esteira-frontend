import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleAlert, lucideGitBranch, lucideGitPullRequest } from '@ng-icons/lucide';
import { AprovarDialogoComponent } from '../components/aprovar-dialogo.component';
import type { ErroDaDecisao, MrParaAprovar } from '../components/decisao-dialogo.tipos';
import { FatiasAvisosComponent } from '../components/fatias-avisos.component';
import { PreviewDialogoComponent, type AcaoDoPreview } from '../components/preview-dialogo.component';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { FiltroAplicacoesComponent } from '../components/filtro-aplicacoes.component';
import { ReprovarDialogoComponent } from '../components/reprovar-dialogo.component';
import { ReviewsListaComponent } from '../components/reviews-lista.component';
import { FatiasService, type ResultadoDaDecisao } from '../fatias.service';
import type { FatiaDoPainel } from '../fatias.tipos';

const INTERVALO_DE_RELEITURA_MS = 60_000;
const TAMANHO_DOS_REVIEWS = 20;
const MAXIMO_RECENTES = 5;

import { AvisosDaTela } from '../../../shared/ui/avisos/avisos-da-tela';
import { PopComponent } from '../../../shared/ui/avisos/pop.component';
import { SinoDeAvisosComponent } from '../../../shared/ui/avisos/sino-de-avisos.component';
/**
 * Reviews (smart): todas as Fatias Em revisão numa lista só, com o preview e a decisão. `?fatia=<código>&aplicacao=<id>`
 * (o botão de review da gaveta do Painel chega assim) filtra a Aplicação e destaca a linha. Instância própria do
 * `FatiasService`: aba, filtro e página daqui não mexem no Painel.
 */
@Component({
  selector: 'est-reviews-page',
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['../../../../proto/painel.css', '../../../../proto/reviews.css'],
  host: { class: 'pf rv' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PopComponent, SinoDeAvisosComponent, NgIcon, FiltroAplicacoesComponent, FatiasAvisosComponent, PaginacaoComponent, ReviewsListaComponent, AprovarDialogoComponent, ReprovarDialogoComponent, PreviewDialogoComponent],
  providers: [AvisosDaTela, FatiasService, provideIcons({ lucideCircleAlert, lucideGitBranch, lucideGitPullRequest })],
  template: `
    <div class="crumb"><ng-icon name="lucideGitBranch" size="16" aria-hidden="true" />Painel de Fatias / Reviews</div>
    <div class="topo"><div class="titulo-e-sino"><h1>Reviews</h1><est-sino-de-avisos /></div></div>
    @if (dominio.resposta()) {
      <p data-testid="reviews-resumo" class="resumo-t">{{ resumo() }}</p>
    }


    <div class="pops">
      @if (dominio.avisos().length) {
        <est-fatias-avisos [avisos]="dominio.avisos()" [carregando]="dominio.carregando()" (tentarDeNovo)="dominio.carregar()" />
      }
    @if (avisoDoPreview(); as aviso) {
      <est-pop chave="preview"><div data-testid="preview-aviso" role="status" class="faixa cinza"><span>{{ aviso }}</span></div></est-pop>
    }
    @if (avisoDeDecisao(); as aviso) {
      <est-pop chave="decisao"><div data-testid="decisao-aviso" role="alert" class="faixa bad">
        <ng-icon name="lucideCircleAlert" size="16" class="shrink-0" aria-hidden="true" />
        <span>{{ aviso }}</span>
      </div></est-pop>
    }
    </div>

    <div class="filtrobar" role="search" aria-label="Filtros dos Reviews">
      <est-filtro-aplicacoes
        [aplicacoes]="dominio.aplicacoes()"
        [selecionadas]="dominio.filtro().aplicacoes ?? []"
        [recentes]="recentes()"
        (mudou)="escolherAplicacoes($event)"
      />
    </div>



    <section aria-label="Fatias em revisão" [attr.aria-busy]="dominio.carregando()">
      @if (dominio.falhouAoCarregar()) {
        <div data-testid="reviews-erro" role="alert" class="faixa bad !m-4">
          <ng-icon name="lucideCircleAlert" size="16" class="shrink-0" aria-hidden="true" />
          <span>Não foi possível carregar os Reviews.</span>
          <button type="button" class="btn g sm" (click)="dominio.carregar()">Tentar de novo</button>
        </div>
      }
      @if (dominio.carregando() && !dominio.itens().length) {
        <p data-testid="reviews-carregando" role="status" class="txt px-4 py-2">Carregando as Fatias…</p>
      }

      @if (dominio.itens().length) {
        <est-reviews-lista
          [linhas]="linhas()"
          [destaque]="destaque"
          [ocupado]="dominio.enviando() !== null || enviando()"
          (pedirPreview)="pedirPreview($event)"
          (prorrogarPreview)="abrirDialogoDoPreview('prorrogar', $event)"
          (apagarPreview)="abrirDialogoDoPreview('apagar', $event)"
          (aprovar)="abrirDialogo('aprovar', $event)"
          (reprovar)="abrirDialogo('reprovar', $event)"
        />
      } @else if (!dominio.carregando() && !dominio.falhouAoCarregar() && dominio.resposta()) {
        <div data-testid="reviews-vazio" class="vazio">
          <span class="ib"><ng-icon name="lucideGitPullRequest" size="22" aria-hidden="true" /></span>
          <b class="text-fg">Nenhuma Fatia em revisão</b>
          <span>Quando uma Fatia abrir merge request, ela aparece aqui.</span>
        </div>
      }
    </section>

    <est-paginacao
      [pagina]="dominio.pagina()"
      [totalPaginas]="dominio.totalPaginas()"
      [total]="dominio.total()"
      [tamanho]="dominio.tamanhoDaPagina()"
      (irPara)="dominio.irParaPagina($event)"
      (mudarTamanho)="dominio.mudarTamanho($event)"
    />

    <p class="obs">O preview sobe quando alguém pede o review e some quando a merge request é fechada ou aprovada, ou quando alguém apaga.</p>

    <est-preview-dialogo
      [acao]="acaoDoPreview()"
      [codigo]="alvo()?.codigo ?? ''"
      [enviando]="enviando()"
      (prorrogar)="prorrogarPreview($event)"
      (apagar)="apagarPreview()"
      (cancelar)="fecharDialogoDoPreview()"
    />
    <est-reprovar-dialogo
      [aberto]="dialogo() === 'reprovar'"
      [codigo]="alvo()?.codigo ?? ''"
      [enviando]="enviando()"
      [erro]="erroDoDialogo()"
      (confirmar)="reprovar($event)"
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
export class ReviewsPage implements OnInit {
  protected readonly dominio = inject(FatiasService);
  private readonly roteador = inject(Router);
  private readonly parametros = inject(ActivatedRoute).snapshot.queryParamMap;
  private readonly aplicacaoDaUrl = this.parametros.get('aplicacao');
  protected readonly destaque = this.parametros.get('fatia') ? { aplicacaoId: this.aplicacaoDaUrl, codigo: this.parametros.get('fatia')! } : null;

  protected readonly recentes = signal<string[]>([]);
  protected readonly linhas = computed(() => this.dominio.itens().map((fatia) => ({ fatia, acoes: this.dominio.acoesDaLinha(fatia) })));
  /** Com mais de uma página não dá para contar os previews prontos pela página. */
  protected readonly resumo = computed(() => {
    const total = this.dominio.total();
    if (this.dominio.totalPaginas() > 1) return `${total} em revisão`;
    const prontos = this.dominio.itens().filter((f) => f.review?.estado === 'aberto').length;
    return `${total} em revisão · ${prontos} com preview no ar`;
  });

  protected readonly dialogo = signal<'aprovar' | 'reprovar' | null>(null);
  protected readonly alvo = signal<FatiaDoPainel | null>(null);
  protected readonly acaoDoPreview = signal<AcaoDoPreview | null>(null);
  protected readonly enviando = signal(false);
  protected readonly erroDoDialogo = signal<ErroDaDecisao | null>(null);
  protected readonly avisoDeDecisao = signal<string | null>(null);
  protected readonly avisoDoPreview = signal<string | null>(null);
  protected readonly mrsDoAlvo = computed<MrParaAprovar[]>(() => (this.alvo()?.mrs ?? []).map((m) => ({ repositorio: m.repositorio, iid: m.iid })));

  constructor() {
    const releitura = setInterval(() => void this.dominio.relerSePendente(), INTERVALO_DE_RELEITURA_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(releitura);
      this.dominio.pararTempoReal();
    });
  }

  ngOnInit(): void {
    void this.dominio.mostrarReviews(this.aplicacaoDaUrl ? [this.aplicacaoDaUrl] : [], TAMANHO_DOS_REVIEWS);
    this.dominio.acompanharTempoReal();
  }

  protected escolherAplicacoes(ids: string[]): void {
    this.recentes.update((atuais) => [...new Set([...ids.filter((id) => !atuais.includes(id)), ...atuais])].slice(0, MAXIMO_RECENTES));
    void this.dominio.filtrar({ aplicacoes: ids });
  }

  protected async pedirPreview(fatia: FatiaDoPainel): Promise<void> {
    this.avisoDeDecisao.set(null);
    const r = await this.dominio.abrirReview(fatia);
    if (!r.ok) this.avisoDeDecisao.set(r.mensagem ?? 'Não foi possível pedir o preview.');
  }

  protected abrirDialogoDoPreview(acao: AcaoDoPreview, fatia: FatiaDoPainel): void {
    this.avisoDeDecisao.set(null);
    this.avisoDoPreview.set(null);
    this.alvo.set(fatia);
    this.acaoDoPreview.set(acao);
  }

  protected fecharDialogoDoPreview(): void {
    if (!this.enviando()) this.acaoDoPreview.set(null);
  }

  protected prorrogarPreview(dias: number): Promise<void> {
    return this.mexerNoPreview(
      (f) => this.dominio.prorrogarPreview(f, dias),
      (f) => `${f.codigo}: preview prorrogado por ${dias} dias. A nova data vale quando a pipeline terminar.`,
    );
  }

  protected apagarPreview(): Promise<void> {
    return this.mexerNoPreview(
      (f) => this.dominio.apagarPreview(f),
      (f) => `${f.codigo}: preview apagado. O endereço sai do ar quando a pipeline terminar.`,
    );
  }

  private async mexerNoPreview(pedir: (f: FatiaDoPainel) => Promise<string | null>, deuCerto: (f: FatiaDoPainel) => string): Promise<void> {
    const f = this.alvo();
    if (!f || this.enviando()) return;
    this.enviando.set(true);
    try {
      const erro = await pedir(f);
      if (erro) this.avisoDeDecisao.set(erro);
      else this.avisoDoPreview.set(deuCerto(f));
    } finally {
      this.enviando.set(false);
      this.acaoDoPreview.set(null);
    }
  }

  protected abrirDialogo(tipo: 'aprovar' | 'reprovar', fatia: FatiaDoPainel): void {
    this.avisoDeDecisao.set(null);
    this.erroDoDialogo.set(null);
    this.alvo.set(fatia);
    this.dialogo.set(tipo);
  }

  protected fecharDialogo(): void {
    if (!this.enviando()) this.dialogo.set(null);
  }

  protected async aprovar(): Promise<void> {
    await this.enviar((f) => this.dominio.aprovar(f));
    if (this.dominio.mesclando()) void this.roteador.navigate(['/fatias']);
  }

  protected reprovar(comentario: string): Promise<void> {
    return this.enviar((f) => this.dominio.reprovar(f, comentario));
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
}
