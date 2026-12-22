import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowUpRight, lucideTriangleAlert } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { COMENTARIO_MAXIMO_DO_HOTFIX, rotuloDaDecisaoEmAndamento, rotuloDoEstadoDoHotfix } from '../hotfixes-pedidos.apresentacao';
import { chaveDoHotfix } from '../hotfixes-pedidos.service';
import type { AvisoDeHotfixPedido, DecisaoDeHotfix, HotfixPedido } from '../hotfixes-pedidos.tipos';
import { haQuanto } from '../lista-entregas.apresentacao';

export interface DecisaoPedida {
  hotfix: HotfixPedido;
  decisao: DecisaoDeHotfix;
  texto: string | null;
}

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';
const LINK = 'inline-flex items-center gap-1 text-xs font-medium text-brand-fg underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg';

/**
 * Bloco "Hotfixes pedidos" da tela Entregas (E3c): estado do pedido, links da issue e da MR e as ações que a API libera por
 * `permissoes` (Aprovar, Reprovar, Reabrir, Abrir Entrega). Burro: não chama a API; emite a decisão e o pai a envia. Com autoaprovação o
 * Aprovar pede o motivo; o Reprovar pede o comentário. O formulário fecha quando a decisão é aceita e fica aberto se a API recusar.
 */
@Component({
  selector: 'est-hotfixes-pedidos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, RouterLink, HlmButtonImports],
  providers: [provideIcons({ lucideArrowUpRight, lucideTriangleAlert })],
  template: `
    @if (carregando() && !itens().length) {
      <p data-testid="hotfixes-carregando" role="status" class="rounded-xl border border-line bg-surface-1 px-5 py-4 text-sm text-fg-muted">Carregando os Hotfixes pedidos…</p>
    } @else if (falhou()) {
      <div data-testid="hotfixes-erro" role="alert" class="flex flex-wrap items-center gap-3 rounded-xl border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
        <span>Não foi possível carregar os Hotfixes pedidos.</span>
        <button hlmBtn type="button" variant="outline" size="sm" data-testid="hotfixes-tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
      </div>
    } @else if (itens().length) {
      <section data-testid="hotfixes-pedidos" aria-labelledby="hotfixes-titulo" class="overflow-hidden rounded-xl border border-line bg-surface-1 shadow-edge">
        <header class="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          <h2 id="hotfixes-titulo" class="flex items-center gap-2 text-base font-semibold text-fg">
            <ng-icon name="lucideTriangleAlert" size="16" aria-hidden="true" />
            Hotfixes pedidos <span class="font-mono text-sm font-normal text-fg-muted">{{ itens().length }}</span>
          </h2>
          <p class="text-xs text-fg-muted">a Entrega só abre com a MR hotfix/* na main</p>
        </header>
        @for (a of avisos(); track a.aplicacao.id + a.codigo) {
          <p data-testid="hotfix-aviso" role="status" class="border-b border-line bg-surface-2 px-5 py-2 text-xs text-fg-2">
            {{ a.aplicacao.nome }}: {{ a.mensagem }}
          </p>
        }
        <ul>
          @for (l of linhas(); track l.chave) {
            <li data-testid="hotfix" class="flex flex-col gap-3 border-b border-line px-5 py-3 last:border-b-0">
              <div class="grid grid-cols-1 items-center gap-x-4 gap-y-2 text-sm md:grid-cols-[minmax(0,1.6fr)_11rem_9rem_auto]">
                <div class="flex min-w-0 flex-col gap-0.5">
                  <span data-testid="hotfix-motivo-texto" class="font-semibold text-fg [overflow-wrap:anywhere]">{{ l.h.motivo }}</span>
                  <span class="text-xs text-fg-muted [overflow-wrap:anywhere]">
                    {{ l.h.aplicacao.nome }}@if (l.h.projeto) { · <span class="font-mono">{{ l.h.projeto.nome }}</span> }
                    @if (l.executor) { · executa: {{ l.executor }} }
                    @if (l.quando) { · {{ l.quando }} }
                  </span>
                </div>
                <div class="flex flex-col gap-0.5">
                  <span data-testid="hotfix-estado" class="text-xs font-semibold text-fg"><span class="sr-only">Estado: </span>{{ l.estado }}</span>
                  @if (l.andamento) { <span data-testid="hotfix-andamento" role="status" class="text-xs text-run-fg">{{ l.andamento }}</span> }
                </div>
                <div class="flex flex-col gap-0.5">
                  @if (l.h.linkIssue) {
                    <a data-testid="hotfix-issue" [class]="link" [href]="l.h.linkIssue" target="_blank" rel="noopener noreferrer">issue #{{ l.h.issue }}<ng-icon name="lucideArrowUpRight" size="12" aria-hidden="true" /></a>
                  } @else {
                    <span class="text-xs text-fg-muted">issue #{{ l.h.issue }}</span>
                  }
                  @if (l.h.mr; as mr) {
                    @if (mr.link) {
                      <a data-testid="hotfix-mr" [class]="link" [href]="mr.link" target="_blank" rel="noopener noreferrer">MR !{{ mr.iid }} {{ mr.branch }}<ng-icon name="lucideArrowUpRight" size="12" aria-hidden="true" /></a>
                    } @else {
                      <span class="text-xs text-fg-muted">MR !{{ mr.iid }} {{ mr.branch }}</span>
                    }
                  } @else {
                    <span class="text-xs text-fg-muted">sem MR ainda</span>
                  }
                </div>
                <div class="flex flex-wrap items-center gap-2 md:justify-end">
                  @if (l.h.permissoes.podeAprovar) {
                    <button hlmBtn type="button" size="sm" data-testid="hotfix-aprovar" [disabled]="l.travado" (click)="aprovar(l.h)">Aprovar MR</button>
                  }
                  @if (l.h.permissoes.podeReprovar) {
                    <button hlmBtn type="button" size="sm" variant="outline" data-testid="hotfix-reprovar" [disabled]="l.travado" (click)="abrirForm(l.chave, 'reprovar')">Reprovar</button>
                  }
                  @if (l.h.permissoes.podeReabrir) {
                    <button hlmBtn type="button" size="sm" variant="outline" data-testid="hotfix-reabrir" [disabled]="l.travado" (click)="decidir.emit({ hotfix: l.h, decisao: 'reabrir', texto: null })">Reabrir MR</button>
                  }
                  @if (l.h.permissoes.podeAbrirEntrega) {
                    <a hlmBtn size="sm" data-testid="hotfix-abrir-entrega" routerLink="/entregas/abrir" [queryParams]="{ hotfix: l.h.issue, aplicacao: l.h.aplicacao.id }">Abrir Entrega</a>
                  }
                </div>
              </div>

              @if (form(); as f) {
                @if (f.chave === l.chave) {
                  <div class="flex flex-col gap-2 rounded-lg border border-line bg-surface-2 p-3">
                    @if (f.decisao === 'aprovar') {
                      <label [for]="'motivo-' + l.chave" class="text-sm font-semibold text-fg">Motivo da autoaprovação</label>
                      <textarea [id]="'motivo-' + l.chave" data-testid="hotfix-motivo" rows="3" [class]="campo" [value]="texto()" (input)="texto.set($any($event.target).value)"></textarea>
                    } @else {
                      <label [for]="'comentario-' + l.chave" class="text-sm font-semibold text-fg">Comentário da reprovação</label>
                      <textarea [id]="'comentario-' + l.chave" data-testid="hotfix-comentario" rows="3" [attr.maxlength]="maximo" [class]="campo" [value]="texto()" (input)="texto.set($any($event.target).value)"></textarea>
                      <p class="text-xs text-fg-muted">{{ texto().length }} / {{ maximo }}</p>
                    }
                    <div class="flex flex-wrap justify-end gap-2">
                      <button hlmBtn type="button" size="sm" variant="outline" data-testid="hotfix-cancelar" (click)="fecharForm()">Cancelar</button>
                      <button
                        hlmBtn type="button" size="sm"
                        [attr.data-testid]="f.decisao === 'aprovar' ? 'hotfix-aprovar-confirmar' : 'hotfix-reprovar-confirmar'"
                        [disabled]="!textoValido() || l.travado"
                        (click)="confirmar(l.h, f.decisao)"
                      >{{ f.decisao === 'aprovar' ? 'Aprovar MR' : 'Reprovar MR' }}</button>
                    </div>
                  </div>
                }
              }
              @if (erro(); as e) {
                @if (e.chave === l.chave) {
                  <p data-testid="hotfix-erro" role="alert" class="rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2 text-sm text-fg-2">{{ e.mensagem }}</p>
                }
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class HotfixesPedidosComponent {
  readonly itens = input.required<HotfixPedido[]>();
  readonly avisos = input<AvisoDeHotfixPedido[]>([]);
  readonly carregando = input(false);
  readonly falhou = input(false);
  /** Chaves (`chaveDoHotfix`) dos pedidos com decisão a caminho. */
  readonly ocupados = input<ReadonlySet<string>>(new Set());
  /** Mensagem da última decisão recusada e o pedido a que ela pertence. */
  readonly erro = input<{ chave: string; mensagem: string } | null>(null);
  readonly decidir = output<DecisaoPedida>();
  readonly tentarDeNovo = output<void>();

  protected readonly campo = CAMPO;
  protected readonly link = LINK;
  protected readonly maximo = COMENTARIO_MAXIMO_DO_HOTFIX;
  protected readonly form = signal<{ chave: string; decisao: 'aprovar' | 'reprovar' } | null>(null);
  protected readonly texto = signal('');
  protected readonly textoValido = computed(() => this.texto().trim().length > 0);
  private enviando: string | null = null;

  protected readonly linhas = computed(() => {
    const agora = new Date();
    return this.itens().map((h) => {
      const chave = chaveDoHotfix(h);
      return {
        h,
        chave,
        estado: rotuloDoEstadoDoHotfix(h.estado),
        andamento: rotuloDaDecisaoEmAndamento(h.decisaoEmAndamento ?? null),
        executor: h.executor === 'agente' ? 'o agente' : h.executor === 'humano' ? 'uma pessoa' : null,
        quando: h.pedidoEm ? haQuanto(h.pedidoEm, agora) : null,
        travado: this.ocupados().has(chave) || !!h.decisaoEmAndamento,
      };
    });
  });

  constructor() {
    // O formulário fecha quando a decisão que ele enviou termina sem erro; com erro, fica aberto para tentar de novo.
    effect(() => {
      const ocupados = this.ocupados();
      const erro = this.erro();
      if (this.enviando && !ocupados.has(this.enviando)) {
        const chave = this.enviando;
        this.enviando = null;
        if (erro?.chave !== chave) this.fecharForm();
      }
    });
  }

  protected aprovar(h: HotfixPedido): void {
    if (h.permissoes.autoaprovacao) this.abrirForm(chaveDoHotfix(h), 'aprovar');
    else this.decidir.emit({ hotfix: h, decisao: 'aprovar', texto: null });
  }

  protected abrirForm(chave: string, decisao: 'aprovar' | 'reprovar'): void {
    this.texto.set('');
    this.form.set({ chave, decisao });
  }

  protected fecharForm(): void {
    this.form.set(null);
    this.texto.set('');
  }

  protected confirmar(h: HotfixPedido, decisao: 'aprovar' | 'reprovar'): void {
    this.enviando = chaveDoHotfix(h);
    this.decidir.emit({ hotfix: h, decisao, texto: this.texto().trim() });
  }
}
