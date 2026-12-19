import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideMonitor, lucideServer } from '@ng-icons/lucide';
import { fatiaTravada } from '../../entregas/abertura.apresentacao';
import { rotuloDoProjeto } from '../fatias.apresentacao';
import type { AcoesDaLinha } from '../fatias.service';
import type { FatiaDoPainel } from '../fatias.tipos';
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
  imports: [NgIcon, EstadoBadgeComponent, FatiaAcoesComponent],
  providers: [provideIcons({ lucideChevronRight, lucideMonitor, lucideServer })],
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
              <td class="px-3 py-3"><est-estado-badge [estado]="f.estado" [emCorrecao]="f.emCorrecao" /></td>
              <td class="px-3 py-3 text-fg-muted">{{ f.progresso ?? '' }}</td>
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
  readonly acoes = input<ReadonlyMap<string, AcoesDaLinha | null>>(new Map());
  readonly decidir = output<PedidoDeDecisao>();
  /** E1a: com `Features:E1a` ligada e na aba Prontas, cada linha ganha uma caixa de seleção. */
  readonly selecionavel = input(false);
  /** Chaves (`aplicacaoId + codigo`) das Fatias marcadas. */
  readonly selecionadas = input<ReadonlySet<string>>(new Set());
  /** Aplicação da seleção em curso: as linhas das outras ficam travadas (a Entrega é de uma Aplicação só). */
  readonly aplicacaoDaSelecao = input<string | null>(null);
  readonly alternar = output<FatiaDoPainel>();

  protected readonly comAcoes = computed(() => this.itens().some((f) => !!this.acoes().get(f.aplicacaoId + f.codigo)));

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

  protected rotulo(repositorio: string): string {
    return rotuloDoProjeto(repositorio);
  }
}
