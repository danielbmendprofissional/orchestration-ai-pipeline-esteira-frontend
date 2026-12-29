import { ChangeDetectionStrategy, Component, ViewEncapsulation, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideShield } from '@ng-icons/lucide';
import { janelaDePaginas } from '../../fatias/fatias.apresentacao';
import { ExcecaoGavetaComponent } from '../components/excecao-gaveta.component';
import { ExcecoesFiltrosComponent } from '../components/excecoes-filtros.component';
import { ExcecoesListaComponent } from '../components/excecoes-lista.component';
import { PedirExcecaoGavetaComponent } from '../components/pedir-excecao-gaveta.component';
import { ExcecoesService, TAMANHO_DA_PAGINA, type MudancaDeFiltro, type ParamsDaUrl } from '../excecoes.service';
import type { AchadoParaPedido, PedidoDeExcecao } from '../excecoes.tipos';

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
  imports: [ExcecoesFiltrosComponent, ExcecoesListaComponent, NgIcon, ExcecaoGavetaComponent, PedirExcecaoGavetaComponent],
  providers: [provideIcons({ lucideShield })],
  template: `
    <section data-testid="excecoes-page">
      <div class="crumb"><ng-icon class="i" name="lucideShield" size="16" aria-hidden="true" />Exceções</div>
      <div class="topo"><h1>Exceções</h1></div>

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
        (abrir)="abrirExcecao($event)"
        (tentarDeNovo)="excecoes.carregar()"
      />

      @if (excecoes.total() > 0) {
        <nav class="pagl" aria-label="Paginação">
          <span data-testid="paginacao-info">{{ inicio() }}–{{ fim() }} de {{ excecoes.total() }}</span>
          @if (excecoes.totalPaginas() > 1) {
            <div class="nums">
              <button type="button" aria-label="Página anterior" [disabled]="excecoes.pagina() <= 1" (click)="excecoes.irParaPagina(excecoes.pagina() - 1)">‹</button>
              @for (p of janela(); track $index) {
                @if (p === '…') {
                  <span aria-hidden="true">…</span>
                } @else {
                  <button type="button" [class.on]="p === excecoes.pagina()" [attr.aria-current]="p === excecoes.pagina() ? 'page' : null" [attr.aria-label]="'Página ' + p" (click)="excecoes.irParaPagina(+p)">{{ p }}</button>
                }
              }
              <button type="button" aria-label="Próxima página" [disabled]="excecoes.pagina() >= excecoes.totalPaginas()" (click)="excecoes.irParaPagina(excecoes.pagina() + 1)">›</button>
            </div>
          }
        </nav>
      }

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
  protected readonly janela = computed(() => janelaDePaginas(this.excecoes.pagina(), this.excecoes.totalPaginas()));
  protected readonly inicio = computed(() => (this.excecoes.pagina() - 1) * TAMANHO_DA_PAGINA + 1);
  protected readonly fim = computed(() => Math.min(this.excecoes.total(), this.excecoes.pagina() * TAMANHO_DA_PAGINA));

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
