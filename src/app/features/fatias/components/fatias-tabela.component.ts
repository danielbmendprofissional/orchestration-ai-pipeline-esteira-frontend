import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { fatiaTravada } from '../../entregas/abertura.apresentacao';
import { lucideChevronRight, lucideClock, lucideMonitor, lucidePower, lucideRefreshCw, lucideRocket, lucideRotateCw, lucideServer, lucideTrash2, lucideTriangleAlert } from '@ng-icons/lucide';
import { linkDaIssue, rotuloDoProjeto, textoDoProgresso, textoDaIdade, textoDaVencida, vencidaDaLinha } from '../fatias.apresentacao';
import type { AcoesDaLinha } from '../fatias.service';
import { liberacaoDaLinha, permissoesDaLiberacao, type ExclusaoDaFatia, type FatiaDoPainel } from '../fatias.tipos';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { EstadoBadgeComponent } from './estado-badge.component';
import { FatiaAcoesComponent } from './fatia-acoes.component';

export interface PedidoDeDecisao {
  tipo: 'abrirReview' | 'aprovar' | 'reprovar';
  fatia: FatiaDoPainel;
}

/**
 * Lista de Fatias do Painel (só leitura): tabela semântica; a linha inteira abre a gaveta e o botão do código é o
 * alvo de teclado. Todo texto vem do GitLab e entra só por interpolação.
 */
@Component({
  selector: 'est-fatias-tabela',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmButtonImports, EstadoBadgeComponent, FatiaAcoesComponent],
  providers: [provideIcons({ lucideChevronRight, lucideClock, lucideMonitor, lucidePower, lucideRefreshCw, lucideRocket, lucideRotateCw, lucideServer, lucideTrash2, lucideTriangleAlert })],
  template: `
    <div class="overflow-x-auto">
      <table class="w-full min-w-[44rem] border-collapse text-sm">
        <caption class="sr-only">Fatias do Painel</caption>
        <thead>
          <tr class="h-[38px] bg-surface-2 text-left text-2xs font-semibold text-fg-muted">
            @if (selecionavel()) {
              <th scope="col" class="w-10 pl-5 pr-0"><span class="sr-only">Selecionar</span></th>
            }
            <th scope="col" [class]="selecionavel() ? 'px-3' : 'px-5'">Fatia</th>
            @if (mostrarAplicacao()) {
              <th scope="col" class="px-3">Aplicação</th>
            }
            <th scope="col" class="px-3">Projeto</th>
            <th scope="col" class="px-3">Risco</th>
            <th scope="col" class="px-3">Estado</th>
            <th scope="col" class="px-3">Progresso</th>
            @if (comAcoes()) {
              <th scope="col" class="px-3">Decisão</th>
            }
            @if (comLiberacao()) {
              <th scope="col" data-testid="coluna-liberacao" class="px-3">Liberação</th>
            }
            <th scope="col" class="w-8 px-3"><span class="sr-only">Abrir detalhes</span></th>
          </tr>
        </thead>
        <tbody>
          @for (f of itens(); track f.aplicacaoId + f.codigo) {
            <!-- o clique na linha é só conveniência de mouse; o teclado usa o botão do código -->
            <tr
              data-testid="fatia-linha"
              [attr.data-codigo]="f.codigo"
              class="cursor-pointer border-t border-line align-top hover:bg-surface-2"
              (click)="abrir.emit(f)"
            >
              @if (selecionavel()) {
                <td class="py-3 pl-5 pr-0" (click)="$event.stopPropagation()">
                  @if (f.entregaId) {
                    <span class="sr-only">Em Entrega</span>
                  } @else {
                    <input
                      type="checkbox"
                      data-testid="fatia-selecao"
                      class="size-4 accent-brand disabled:cursor-not-allowed"
                      [attr.aria-label]="'Selecionar ' + f.codigo"
                      [checked]="travada(f) || selecionadas().has(f.aplicacaoId + f.codigo)"
                      [disabled]="travada(f) || travadaPorOutraAplicacao(f)"
                      [attr.title]="titulo(f)"
                      (change)="alternar.emit(f)"
                    />
                  }
                </td>
              }
              <td [class]="selecionavel() ? 'px-3 py-3' : 'px-5 py-3'">
                <button
                  type="button"
                  data-testid="fatia-abrir"
                  class="flex flex-wrap items-baseline gap-x-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg"
                >
                  <span class="font-mono text-xs text-fg-2">{{ f.codigo }}</span>
                  <span class="font-semibold text-fg">{{ f.titulo }}</span>
                </button>
                @if (f.entregaId) {
                  <span data-testid="fatia-em-entrega" class="ml-2 inline-flex items-center rounded-sm border border-line-strong px-1.5 text-2xs text-fg-muted whitespace-nowrap">Em Entrega</span>
                }
                @if (f.formatoAnterior) {
                  <span class="ml-2 inline-flex items-center rounded-sm border border-line-strong px-1.5 text-2xs text-fg-muted whitespace-nowrap">formato anterior ao padrão</span>
                }
              </td>
              @if (mostrarAplicacao()) {
                <td class="px-3 py-3 text-fg-muted">{{ f.aplicacao }}</td>
              }
              <td class="px-3 py-3">
                <span class="inline-flex gap-1.5">
                  @for (r of f.repositorios; track r) {
                    <span class="inline-flex items-center gap-1 rounded-sm border border-line-strong bg-surface-2 px-1.5 py-0.5 text-2xs text-fg-2">
                      <ng-icon [name]="r === 'frontend' ? 'lucideMonitor' : 'lucideServer'" size="12" aria-hidden="true" />{{ rotulo(r) }}
                    </span>
                  }
                </span>
              </td>
              <td class="px-3 py-3" [class]="f.risco === 'alto' ? 'font-semibold text-run-fg' : 'text-fg-muted'">{{ f.risco ?? '—' }}</td>
              <td class="px-3 py-3">
                <!-- só a troca de estado é anunciada: o conteúdo muda quando a Fatia muda de estado -->
                <div data-testid="estado-live" aria-live="polite" class="flex flex-col items-start gap-1">
                  <est-estado-badge [estado]="f.estado" [emCorrecao]="f.emCorrecao" [liberacao]="liberacao(f)?.estado ?? null" />
                  @if (liberacao(f); as l) {
                    @if (l.estado === 'aguardando') {
                      <span data-testid="fatia-idade" class="inline-flex items-center gap-1 text-2xs text-fg-muted"><ng-icon name="lucideClock" size="12" aria-hidden="true" />{{ idade(l.idadeDias) }}</span>
                    }
                  }
                  @if (vencida(f); as v) {
                    <span data-testid="fatia-vencida" class="inline-flex max-w-72 flex-col gap-0.5 rounded-sm border border-bad-line bg-bad-soft px-1.5 py-0.5 text-2xs text-fg-2">
                      <span class="inline-flex items-center gap-1 font-semibold"><ng-icon name="lucideTriangleAlert" size="12" class="text-bad-fg" aria-hidden="true" />{{ v.rotulo }}</span>
                      @if (v.apoio) {
                        <span class="text-fg-muted">{{ v.apoio }}</span>
                      }
                    </span>
                  }
                  @if (podeExcluirPronta(f)) {
                    <button hlmBtn type="button" size="sm" variant="outline" data-testid="excluir-fatia" [attr.aria-label]="'Excluir ' + f.codigo" [disabled]="enviando()" (click)="$event.stopPropagation(); excluir.emit(f)">
                      <ng-icon name="lucideTrash2" size="14" aria-hidden="true" />Excluir
                    </button>
                  }
                  @if (exclusaoDaLinha(f); as x) {
                    <div data-testid="fatia-exclusao-e8" class="flex max-w-72 flex-col items-start gap-1 text-2xs text-fg-muted [overflow-wrap:anywhere]">
                      <span>Excluída por {{ x.excluidaPor }} · {{ idade(x.idadeDias) }}</span>
                      <span>Motivo: {{ x.motivo }}</span>
                      @if (linkDaIssue(x.issueDeLimpeza?.link, gitlabBase()); as href) {
                        <a data-testid="exclusao-issue" class="text-brand-fg underline" [href]="href" target="_blank" rel="noopener noreferrer" (click)="$event.stopPropagation()">Limpeza #{{ x.issueDeLimpeza?.numero }}</a>
                      } @else if (x.issueDeLimpeza) {
                        <span>Limpeza #{{ x.issueDeLimpeza.numero }}</span>
                      } @else {
                        <span>A issue de limpeza ainda não foi criada.</span>
                        @if (excluirProntaLigada() && x.podePedirLimpeza && !x.issueDeLimpeza) {
                          <button hlmBtn type="button" size="sm" variant="outline" data-testid="pedir-limpeza-linha" [attr.aria-label]="'Pedir a limpeza de ' + f.codigo + ' de novo'" [disabled]="enviando()" (click)="$event.stopPropagation(); pedirLimpeza.emit(f)">
                            <ng-icon name="lucideRotateCw" size="14" aria-hidden="true" />Pedir a limpeza de novo
                          </button>
                        }
                      }
                      @if (x.semFlag) {
                        <span data-testid="exclusao-bloqueia" class="font-semibold text-run-fg">Bloqueia abrir Entrega do Projeto até a limpeza</span>
                      }
                    </div>
                  }
                </div>
              </td>
              <td class="px-3 py-3 text-fg-muted">
                {{ textoDoProgresso(f) }}
                @if (f.aviso) {
                  <span data-testid="fatia-aviso" class="mt-1 inline-flex max-w-72 items-start gap-1 text-2xs text-run-fg"><ng-icon name="lucideTriangleAlert" size="12" aria-hidden="true" />{{ f.aviso }}</span>
                }
              </td>
              @if (comAcoes()) {
                <td class="px-3 py-3">
                  <est-fatia-acoes
                    [acoes]="acoes().get(f.aplicacaoId + f.codigo) ?? null"
                    [codigo]="f.codigo"
                    (abrirReview)="decidir.emit({ tipo: 'abrirReview', fatia: f })"
                    (reprovar)="decidir.emit({ tipo: 'reprovar', fatia: f })"
                    (aprovar)="decidir.emit({ tipo: 'aprovar', fatia: f })"
                  />
                </td>
              }
              @if (comLiberacao()) {
                <td class="px-3 py-3">
                  @if (liberacao(f); as l) {
                    <div class="flex flex-col items-start gap-1.5">
                      <div class="flex flex-wrap items-center gap-1.5">
                        @if (l.estado === 'aguardando') {
                          @if (permissoes(f).podeLiberar) {
                            <button hlmBtn type="button" size="sm" data-testid="liberar-depois" [attr.aria-label]="'Liberar ' + f.codigo" [disabled]="enviando()" (click)="$event.stopPropagation(); liberar.emit(f)">
                              <ng-icon name="lucideRocket" size="14" aria-hidden="true" />Liberar
                            </button>
                          }
                          @if (permissoes(f).podeExcluir) {
                            <button hlmBtn type="button" size="sm" variant="outline" data-testid="excluir-fatia" [attr.aria-label]="'Excluir ' + f.codigo" [disabled]="enviando()" (click)="$event.stopPropagation(); excluir.emit(f)">
                              <ng-icon name="lucideTrash2" size="14" aria-hidden="true" />Excluir
                            </button>
                          }
                        } @else if (l.estado === 'falha-ao-liberar' && permissoes(f).podeLiberar) {
                          <button hlmBtn type="button" size="sm" data-testid="reexecutar-liberacao" [attr.aria-label]="'Reexecutar a liberação de ' + f.codigo" [disabled]="enviando()" (click)="$event.stopPropagation(); reexecutarLiberacao.emit(f)">
                            <ng-icon name="lucideRotateCw" size="14" aria-hidden="true" />Reexecutar
                          </button>
                          <button hlmBtn type="button" size="sm" variant="outline" data-testid="reaplicar-flag" [attr.aria-label]="'Reaplicar o flag de ' + f.codigo" [disabled]="enviando()" (click)="$event.stopPropagation(); reaplicar.emit(f)">
                            <ng-icon name="lucideRefreshCw" size="14" aria-hidden="true" />Reaplicar
                          </button>
                          <button hlmBtn type="button" size="sm" variant="destructive" data-testid="desligar-flag" [attr.aria-label]="'Desligar ' + f.codigo" [disabled]="enviando()" (click)="$event.stopPropagation(); desligar.emit(f)">
                            <ng-icon name="lucidePower" size="14" aria-hidden="true" />Desligar
                          </button>
                        }
                      </div>
                      @if (l.liberadaDepois && l.estado !== 'aguardando' && l.estado !== 'excluida') {
                        <span data-testid="liberada-depois" class="text-2xs text-fg-muted">liberada depois, sem smoke nem ZAP{{ l.decididaPor ? ' · por ' + l.decididaPor : '' }}</span>
                      }
                      @if (l.estado === 'excluida') {
                        <span data-testid="fatia-exclusao" class="text-2xs text-fg-muted [overflow-wrap:anywhere]">Excluída{{ l.excluidaPor ? ' por ' + l.excluidaPor : '' }}{{ l.motivoExclusao ? ': ' + l.motivoExclusao : '' }}</span>
                      }
                    </div>
                  }
                </td>
              }
              <td class="px-3 py-3 text-fg-dim"><ng-icon name="lucideChevronRight" size="16" aria-hidden="true" /></td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class FatiasTabelaComponent {
  readonly itens = input.required<FatiaDoPainel[]>();
  readonly mostrarAplicacao = input(true);
  readonly abrir = output<FatiaDoPainel>();
  /** Ações por linha (chave: aplicação + código). Vazio ou só `null` = flag desligada: sem coluna. */
  protected readonly textoDoProgresso = textoDoProgresso;
  readonly acoes = input<ReadonlyMap<string, AcoesDaLinha | null>>(new Map());
  readonly decidir = output<PedidoDeDecisao>();
  /** E1a: com `Features:E1a` ligada e na aba Prontas, cada linha ganha uma caixa de seleção. */
  readonly selecionavel = input(false);
  /** Chaves (`aplicacaoId + codigo`) das Fatias marcadas. */
  readonly selecionadas = input<ReadonlySet<string>>(new Set());
  /** Aplicação da seleção em curso: as linhas das outras ficam travadas (a Entrega é de uma Aplicação só). */
  readonly aplicacaoDaSelecao = input<string | null>(null);
  readonly alternar = output<FatiaDoPainel>();


  protected travada(f: FatiaDoPainel): boolean {
    return fatiaTravada({ codigo: f.codigo, flag: f.flag !== false, emEntrega: !!f.entregaId });
  }

  protected travadaPorOutraAplicacao(f: FatiaDoPainel): boolean {
    const da = this.aplicacaoDaSelecao();
    return da !== null && da !== f.aplicacaoId;
  }

  protected titulo(f: FatiaDoPainel): string | null {
    if (this.travada(f)) return 'Fatia sem flag: vai em toda Entrega do Projeto';
    return this.travadaPorOutraAplicacao(f) ? 'A Entrega é de uma Aplicação só' : null;
  }
  /** Uma ação de liberação em envio: os botões das linhas ficam desativados (um envio por vez). */
  readonly enviando = input(false);
  readonly liberar = output<FatiaDoPainel>();
  readonly excluir = output<FatiaDoPainel>();
  readonly reexecutarLiberacao = output<FatiaDoPainel>();
  readonly reaplicar = output<FatiaDoPainel>();
  readonly desligar = output<FatiaDoPainel>();
  /** E8: com `Features:E8` ligada, a Fatia Pronta fora de Entrega ganha Excluir (só com `podeExcluir`). */
  readonly excluirProntaLigada = input(false);
  /** Base do GitLab (config de runtime) para o link da issue de limpeza. */
  readonly gitlabBase = input<string | null>(null);
  readonly pedirLimpeza = output<FatiaDoPainel>();
  protected readonly linkDaIssue = linkDaIssue;

  protected podeExcluirPronta(f: FatiaDoPainel): boolean {
    return this.excluirProntaLigada() && f.estado === 'pronta-para-entrega' && !f.entregaId && permissoesDaLiberacao(f).podeExcluir;
  }

  protected exclusaoDaLinha(f: FatiaDoPainel): ExclusaoDaFatia | null {
    return f.estado === 'excluida' ? (f.exclusao ?? null) : null;
  }

  protected readonly comAcoes = computed(() => this.itens().some((f) => !!this.acoes().get(f.aplicacaoId + f.codigo)));

  protected readonly comLiberacao = computed(() => this.itens().some((f) => !!f.liberacao));
  protected readonly liberacao = liberacaoDaLinha;
  protected readonly permissoes = permissoesDaLiberacao;
  protected readonly idade = textoDaIdade;

  /** E8b: badge com ícone e texto (nunca só cor); a API só manda `vencida` com a flag ligada. */
  protected vencida(f: FatiaDoPainel): { rotulo: string; apoio: string | null } | null {
    const v = vencidaDaLinha(f);
    return v ? textoDaVencida(v) : null;
  }

  protected rotulo(repositorio: string): string {
    return rotuloDoProjeto(repositorio);
  }
}
