import { ChangeDetectionStrategy, Component, ViewEncapsulation, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLock, lucideLockOpen, lucideShield } from '@ng-icons/lucide';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { ExcecaoGavetaComponent } from '../components/excecao-gaveta.component';
import { ExcecoesFiltrosComponent } from '../components/excecoes-filtros.component';
import { ExcecoesListaComponent } from '../components/excecoes-lista.component';
import { ExcecoesLoteGavetaComponent } from '../components/excecoes-lote-gaveta.component';
import { PedirExcecaoGavetaComponent } from '../components/pedir-excecao-gaveta.component';
import type { OrdemEmLote, ResultadoDoItem } from '../excecoes.lote';
import { ExcecoesService, type MudancaDeFiltro, type ParamsDaUrl } from '../excecoes.service';
import type { AchadoParaPedido, Excecao, PedidoDeExcecao } from '../excecoes.tipos';

const igual = (a: ParamsDaUrl, b: ParamsDaUrl) => {
  const ca = Object.keys(a);
  return ca.length === Object.keys(b).length && ca.every((k) => a[k] === b[k]);
};

/**
 * Tela das Exceções (E2b): a URL é a fonte dos filtros (`aba`, `app`, `q`) e da Exceção aberta (`/excecoes/:id`). A lista, os
 * filtros, a gaveta de detalhe e o pedido (renovação) são componentes burros ligados ao serviço de domínio. O pedido de uma
 * Exceção nova nasce do Achado, na tela da Entrega, com o mesmo componente.
 */
@Component({
  selector: 'est-excecoes-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/excecoes.css',
  imports: [ExcecoesFiltrosComponent, ExcecoesListaComponent, NgIcon, ExcecaoGavetaComponent, PedirExcecaoGavetaComponent, PaginacaoComponent, ExcecoesLoteGavetaComponent],
  providers: [provideIcons({ lucideLock, lucideLockOpen, lucideShield })],
  template: `
    <section data-testid="excecoes-page">
      <div class="crumb"><ng-icon class="i" name="lucideShield" size="16" aria-hidden="true" />Exceções</div>
      <div class="topo">
        <h1>Exceções</h1>
        <button type="button" class="btn g" data-testid="cadeado" [attr.aria-pressed]="aberta()" [title]="aberta() ? 'Fechar a edição' : 'Abrir a edição'" (click)="alternarCadeado()">
          <ng-icon class="i" [name]="aberta() ? 'lucideLockOpen' : 'lucideLock'" size="16" aria-hidden="true" />{{ aberta() ? 'Travar' : 'Destravar' }}
        </button>
      </div>

      <est-excecoes-filtros
        [filtro]="excecoes.filtro()"
        [contagens]="excecoes.contagens()"
        [aplicacoes]="excecoes.aplicacoes()"
        (filtrar)="filtrar($event)"
      />

      <est-excecoes-lista
        [itens]="excecoes.itens()"
        [grupo]="excecoes.filtro().grupo"
        [carregando]="excecoes.carregando()"
        [falhou]="excecoes.falhouAoCarregar()"
        [vazio]="excecoes.vazio()"
        [comFiltro]="excecoes.comFiltro()"
        [destaque]="destaque()"
        [selecionavel]="aberta()"
        [selecionadas]="idsSelecionados()"
        [bloqueio]="bloqueio"
        (marcar)="marcarLinha($event.item, $event.marcada)"
        (abrir)="abrirExcecao($event)"
        (tentarDeNovo)="excecoes.carregar()"
      />

      <est-paginacao
        [pagina]="excecoes.pagina()"
        [totalPaginas]="excecoes.totalPaginas()"
        [total]="excecoes.total()"
        [tamanho]="excecoes.tamanho()"
        (irPara)="excecoes.irParaPagina($event)"
        (mudarTamanho)="excecoes.mudarTamanho($event)"
      />

      @if (aberta()) {
        <div class="barra-acao" data-testid="barra-do-lote">
          <span class="quantas" aria-live="polite">{{ selecionadas().length }} {{ selecionadas().length === 1 ? 'selecionada' : 'selecionadas' }}</span>
          <button type="button" class="btn d" data-testid="excluir-selecionadas" [disabled]="!selecionadas().length" [attr.title]="selecionadas().length ? null : 'Selecione ao menos uma'" (click)="abrirLote('excluir')">Excluir</button>
          <button type="button" class="btn p" data-testid="editar-selecionadas" [disabled]="!selecionadas().length" [attr.title]="selecionadas().length ? null : 'Selecione ao menos uma'" (click)="abrirLote('editar')">Editar</button>
        </div>
      }

      <est-excecoes-lote-gaveta
        [modo]="lote()"
        [itens]="selecionadas()"
        [enviando]="enviandoLote()"
        [resultado]="resultadoDoLote()"
        (executar)="executarLote($event)"
        (fechar)="fecharLote()"
      />

      <est-excecao-gaveta
        [aberta]="excecaoAberta() !== null && !renovando()"
        [detalhe]="excecoes.detalhe()"
        [carregando]="excecoes.carregandoDetalhe()"
        [naoEncontrado]="excecoes.detalheNaoEncontrado()"
        [falhou]="excecoes.falhouDetalhe()"
        [acoes]="excecoes.acoes()"
        [executando]="excecoes.executando()"
        [falhouAcao]="excecoes.falhouAcao()"
        (fechar)="fecharExcecao()"
        (tentarDeNovo)="tentarDetalheDeNovo()"
        (aprovar)="marcar(); excecoes.aprovar($event)"
        (reprovar)="marcar(); excecoes.reprovar($event)"
        (revogar)="marcar(); excecoes.revogar($event)"
        (cancelar)="marcar(); excecoes.cancelar()"
        (renovar)="renovando.set(true)"
      />

      <est-pedir-excecao-gaveta
        [aberta]="renovando()"
        [achado]="renovacao()"
        [enviando]="excecoes.pedindo()"
        [erro]="excecoes.erroDoPedido()"
        (enviar)="enviarPedido($event)"
        (cancelar)="renovando.set(false)"
      />
    </section>
  `,
})
export class ExcecoesPage {
  protected readonly excecoes = inject(ExcecoesService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private primeira = true;

  protected readonly destaque = signal<string | null>(null);

  // cadeado: travada a lista só lê; destravada marca várias (a seleção atravessa as páginas)
  protected readonly aberta = signal(false);
  private readonly marcadas = signal<ReadonlyMap<string, Excecao>>(new Map());
  protected readonly selecionadas = computed(() => [...this.marcadas().values()]);
  protected readonly idsSelecionados = computed(() => new Set(this.marcadas().keys()));
  protected readonly lote = signal<'editar' | 'excluir' | null>(null);
  protected readonly enviandoLote = signal(false);
  protected readonly resultadoDoLote = signal<ResultadoDoItem[] | null>(null);
  protected readonly bloqueio = (e: Excecao) => this.excecoes.motivoDoBloqueio(e);

  protected alternarCadeado(): void {
    this.aberta.update((a) => !a);
    this.marcadas.set(new Map());
  }

  protected marcarLinha(item: Excecao, marcada: boolean): void {
    this.marcadas.update((atual) => {
      const novo = new Map(atual);
      if (marcada) novo.set(item.id, item);
      else novo.delete(item.id);
      return novo;
    });
  }

  protected abrirLote(modo: 'editar' | 'excluir'): void {
    this.resultadoDoLote.set(null);
    this.lote.set(modo);
  }

  protected fecharLote(): void {
    this.lote.set(null);
    this.resultadoDoLote.set(null);
  }

  protected async executarLote(ordem: OrdemEmLote & { itens: Excecao[] }): Promise<void> {
    if (this.enviandoLote()) return;
    this.enviandoLote.set(true);
    const resultado = await this.excecoes.executarEmLote(ordem, ordem.itens);
    this.enviandoLote.set(false);
    this.resultadoDoLote.set(resultado);
    this.marcadas.set(new Map());
  }

  protected marcar(): void {
    this.destaque.set(this.excecaoAberta());
  }
  protected readonly excecaoAberta = signal<string | null>(null);
  /** O pedido de renovação está aberto no lugar da gaveta de detalhe. */
  protected readonly renovando = signal(false);

  /** Renovar é um pedido novo, com o tipo e os Ambientes da Exceção, ligado a ela. */
  protected readonly renovacao = computed<AchadoParaPedido | null>(() => {
    const d = this.excecoes.detalhe();
    if (!d || !this.renovando()) return null;
    return {
      aplicacaoId: d.aplicacaoId, aplicacaoNome: d.aplicacaoNome, chaveDoTipo: d.chaveDoTipo, titulo: d.achadoTitulo, fonte: d.achadoFonte,
      regraId: d.achadoRegraId, severidade: d.achadoSeveridade, entregaId: d.entregaId, fluxoId: d.fluxoId,
      renova: { id: d.id, tipo: d.tipo, ambientes: d.ambientes },
    };
  });

  constructor() {
    effect(() => {
      if (this.aberta()) {
        const itens = this.excecoes.itens();
        untracked(() => void this.excecoes.carregarPapeis(itens));
      }
    });
    const destruir = inject(DestroyRef);
    this.rota.queryParams.pipe(takeUntilDestroyed(destruir)).subscribe((params) => {
      // Mudança feita por `filtrar` já está carregada: só a URL de fora (link, "voltar") recarrega.
      const mesma = !this.primeira && igual(params, this.excecoes.query());
      this.primeira = false;
      if (!mesma) void this.excecoes.aplicarUrl(params);
    });
    this.rota.paramMap.pipe(takeUntilDestroyed(destruir)).subscribe((params) => {
      const id = params.get('id');
      this.excecaoAberta.set(id);
      this.renovando.set(false);
      if (id) void this.excecoes.abrir(id);
      else this.excecoes.fechar();
    });
  }

  /** Muda o filtro e o põe na URL (o "voltar" desfaz). Mantém a gaveta aberta. */
  async filtrar(mudanca: MudancaDeFiltro): Promise<void> {
    this.marcadas.set(new Map());
    const carga = this.excecoes.filtrar(mudanca);
    await this.router.navigate([], { relativeTo: this.rota, queryParams: this.excecoes.query() });
    await carga;
  }

  /** Abre a Exceção na gaveta, mantendo os filtros na URL. */
  abrirExcecao(id: string): Promise<boolean> {
    return this.router.navigate(['/excecoes', id], { queryParams: this.excecoes.query() });
  }

  fecharExcecao(): Promise<boolean> {
    return this.router.navigate(['/excecoes'], { queryParams: this.excecoes.query() });
  }

  protected tentarDetalheDeNovo(): void {
    const id = this.excecaoAberta();
    if (id) void this.excecoes.abrir(id);
  }

  /** Enviado, o pedido novo aparece em "Aguardando aprovação". */
  protected async enviarPedido(pedido: PedidoDeExcecao): Promise<void> {
    const criada = await this.excecoes.pedir(pedido);
    if (!criada) return;
    this.renovando.set(false);
    this.destaque.set(criada.id);
    await this.router.navigate(['/excecoes']);
  }
}
