import { PopComponent } from '../../../shared/ui/avisos/pop.component';
import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowUpRight, lucideClock, lucideGitBranch, lucideLayers, lucidePackage, lucideTriangleAlert } from '@ng-icons/lucide';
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
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

/**
 * Bloco "Hotfixes pedidos" da tela Entregas (E3c): estado do pedido, links da issue e da MR e as ações que a API libera por
 * `permissoes` (Aprovar, Reprovar, Reabrir, Abrir Entrega). Burro: não chama a API; emite a decisão e o pai a envia. Com autoaprovação o
 * Aprovar pede o motivo; o Reprovar pede o comentário. O formulário fecha quando a decisão é aceita e fica aberto se a API recusar.
 */
@Component({
  selector: 'est-hotfixes-pedidos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PopComponent, NgIcon, RouterLink, HlmButtonImports, PaginacaoComponent],
  providers: [provideIcons({ lucideArrowUpRight, lucideClock, lucideGitBranch, lucideLayers, lucidePackage, lucideTriangleAlert })],
  template: `
    @if (carregando() && !itens().length) {
      <p data-testid="hotfixes-carregando" role="status" class="rounded-xl border border-line bg-surface-1 px-5 py-4 text-sm text-fg-muted">Carregando os Hotfixes pedidos…</p>
    } @else if (falhou()) {
      <div data-testid="hotfixes-erro" role="alert" class="flex flex-wrap items-center gap-3 rounded-xl border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
        <span>Não foi possível carregar os Hotfixes pedidos.</span>
        <button hlmBtn type="button" variant="outline" size="sm" data-testid="hotfixes-tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
      </div>
    } @else if (itens().length) {
      <section data-testid="hotfixes-pedidos" aria-labelledby="hotfixes-titulo" class="panel">
        <div class="ph">
          <h2 id="hotfixes-titulo"><span class="ib"><ng-icon class="i" name="lucideTriangleAlert" size="16" aria-hidden="true" /></span>Hotfixes pedidos <span class="n">{{ itens().length }}</span></h2>
          <span class="legenda">a Entrega só abre com a MR hotfix/* na main</span>
        </div>
        <div class="pops">
          @for (a of avisos(); track a.aplicacao.id + a.codigo) {
            <est-pop [chave]="'hotfix|' + a.aplicacao.id + a.codigo"><div data-testid="hotfix-aviso" role="status" class="faixa cinza"><p>{{ a.aplicacao.nome }}: {{ a.mensagem }}</p></div></est-pop>
          }
        </div>
        <div class="box">
        <ul>
          @for (l of paginas.visiveis(); track l.chave) {
            <li data-testid="hotfix" class="hfl">
                <div class="min-w-0">
                  <div class="nome"><span data-testid="hotfix-motivo-texto" class="[overflow-wrap:anywhere]">{{ l.h.motivo }}</span></div>
                  <div class="sub2">
                    {{ l.h.aplicacao.nome }}@if (l.h.projeto) { · <span class="pj">{{ l.h.projeto.nome }}</span> }
                    @if (l.executor) { · executa: {{ l.executor }} }
                    @if (l.quando) { · {{ l.quando }} }
                  </div>
                </div>
                <span>
                  <span data-testid="hotfix-estado" class="pill" [class]="l.estado.startsWith('Pronto') ? 'run' : l.h.mr ? 'blue' : ''"><ng-icon class="i" [name]="l.estado.startsWith('Pronto') ? 'lucidePackage' : l.h.mr ? 'lucideGitBranch' : 'lucideClock'" size="13" aria-hidden="true" /><span class="sr-only">Estado: </span>{{ l.estado }}</span>
                  @if (l.andamento) { <span data-testid="hotfix-andamento" role="status" class="sub2 block">{{ l.andamento }}</span> }
                </span>
                <span class="grid gap-1">
                  @if (l.h.linkIssue) {
                    <a data-testid="hotfix-issue" class="lk2" [href]="l.h.linkIssue" target="_blank" rel="noopener noreferrer">issue #{{ l.h.issue }}<ng-icon class="i" name="lucideArrowUpRight" size="12" aria-hidden="true" /></a>
                  } @else {
                    <span class="sub2">issue #{{ l.h.issue }}</span>
                  }
                  @if (l.h.mr; as mr) {
                    @if (mr.link) {
                      <a data-testid="hotfix-mr" class="lk2" [href]="mr.link" target="_blank" rel="noopener noreferrer">MR !{{ mr.iid }} {{ mr.branch }}<ng-icon class="i" name="lucideArrowUpRight" size="12" aria-hidden="true" /></a>
                    } @else {
                      <span class="sub2">MR !{{ mr.iid }} {{ mr.branch }}</span>
                    }
                  } @else {
                    <span class="sub2">sem MR ainda</span>
                  }
                </span>
                <span class="acao">
                  @if (l.h.permissoes.podeAprovar) {
                    <button type="button" class="btn g sm" data-testid="hotfix-aprovar" [disabled]="l.travado" (click)="aprovar(l.h)">Aprovar MR</button>
                  }
                  @if (l.h.permissoes.podeReprovar) {
                    <button type="button" class="btn g sm" data-testid="hotfix-reprovar" [disabled]="l.travado" (click)="abrirForm(l.chave, 'reprovar')">Reprovar</button>
                  }
                  @if (l.h.permissoes.podeReabrir) {
                    <button type="button" class="btn g sm" data-testid="hotfix-reabrir" [disabled]="l.travado" (click)="decidir.emit({ hotfix: l.h, decisao: 'reabrir', texto: null })">Reabrir MR</button>
                  }
                  @if (l.h.permissoes.podeAbrirEntrega) {
                    <a class="btn p sm" data-testid="hotfix-abrir-entrega" routerLink="/entregas/abrir" [queryParams]="{ hotfix: l.h.issue, aplicacao: l.h.aplicacao.id }"><ng-icon class="i" name="lucideLayers" size="14" aria-hidden="true" />Abrir Entrega</a>
                  }
                </span>

              @if (form(); as f) {
                @if (f.chave === l.chave) {
                  <div class="hfl-extra flex flex-col gap-2 rounded-lg border border-line bg-surface-2 p-3">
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
                  <p data-testid="hotfix-erro" role="alert" class="hfl-extra rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2 text-sm text-fg-2">{{ e.mensagem }}</p>
                }
              }
            </li>
          }
        </ul>
        @if (paginas.total() > 5) {
          <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
        }
        </div>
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
  /** A lista vem inteira da API; a página é cortada aqui. */
  protected readonly paginas = paginar(computed(() => this.linhas()));
}
