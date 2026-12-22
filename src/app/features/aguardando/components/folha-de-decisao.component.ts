import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { haQuanto } from '../aguardando.apresentacao';
import type { AcaoDaFolha } from '../aguardando-decisao.service';
import type { ItemDaCaixa } from '../aguardando.tipos';

export interface PedidoDeDecisao {
  acao: AcaoDaFolha;
  motivo: string;
}

export const MOTIVO_MINIMO = 10;
const ROTULO_DA_ACAO: Record<string, string> = { aprovar: 'Aprovar', confirmar: 'Confirmar produção', liberar: 'Liberar' };
let proximo = 0;

/**
 * Folha de decisão (E3b.6): diálogo modal (foco preso, Esc fecha e devolve o foco, tudo do brain do spartan) com a evidência na
 * frente e dois botões grandes — Reprovar à esquerda, a ação à direita. Burra: só emite o pedido; quem decide é a API.
 */
@Component({
  selector: 'est-folha-de-decisao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HlmDialogImports],
  template: `
    <hlm-dialog state="open" [aria-describedby]="idContexto" (stateChanged)="aoMudarEstado($event)">
      <hlm-dialog-content *hlmDialogPortal="let ctx" [showCloseButton]="false" class="border-line bg-surface-1 shadow-popover sm:max-w-lg">
        <hlm-dialog-header>
          <h2 hlmDialogTitle class="text-fg text-lg font-semibold">{{ item().titulo }}</h2>
          <p [id]="idContexto" class="text-fg-muted text-sm">
            {{ item().referencia }} · {{ item().contexto }} · {{ item().aplicacao.nome }} · Papel: {{ item().papel }} · {{ haQuanto(item().haMinutos) }}
          </p>
        </hlm-dialog-header>

        @if (item().evidencias.length) {
          <ul class="border-line bg-surface-2 text-fg flex flex-col gap-1 rounded-lg border p-3 text-sm" aria-label="Evidências">
            @for (evidencia of item().evidencias; track $index) {
              <li>{{ evidencia }}</li>
            }
          </ul>
        }

        @if (item().aviso; as aviso) {
          <p role="note" class="border-run-line bg-run-soft text-fg rounded-lg border p-3 text-sm font-medium"><span class="sr-only">Aviso: </span>{{ aviso }}</p>
        }

        @if (pedeMotivo()) {
          <label class="text-fg flex flex-col gap-1 text-sm">
            {{ rotuloDoMotivo() }}
            <textarea
              data-testid="folha-motivo"
              rows="3"
              class="border-line bg-surface text-fg rounded-md border p-2"
              [value]="motivo()"
              (input)="motivo.set($any($event.target).value)"
            ></textarea>
          </label>
        }

        @if (erro(); as mensagem) {
          <p role="alert" class="border-bad-line bg-bad-soft text-fg rounded-lg border p-3 text-sm">{{ mensagem }}</p>
        }

        <hlm-dialog-footer class="grid grid-cols-2 gap-3 sm:flex-row">
          @if (temReprovar()) {
            <button type="button" data-testid="folha-reprovar" class="border-line text-fg h-12 rounded-md border px-4 text-base font-medium disabled:opacity-50" [disabled]="enviando() || motivoCurto()" (click)="emitir('reprovar')">
              Reprovar
            </button>
          }
          @if (acaoPrincipal(); as acao) {
            <button type="button" [attr.data-testid]="'folha-' + acao" class="bg-brand hover:bg-brand-hover text-white h-12 rounded-md px-4 text-base font-semibold disabled:opacity-50" [class.col-span-2]="!temReprovar()" [disabled]="enviando() || faltaMotivoDaAutoaprovacao()" (click)="emitir(acao)">
              {{ enviando() ? 'Enviando…' : rotulo(acao) }}
            </button>
          }
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class FolhaDeDecisaoComponent {
  readonly item = input.required<ItemDaCaixa>();
  readonly enviando = input(false);
  readonly erro = input<string | null>(null);
  readonly decidir = output<PedidoDeDecisao>();
  readonly fechar = output<void>();

  protected readonly motivo = signal('');
  protected readonly idContexto = `folha-contexto-${++proximo}`;
  protected readonly haQuanto = haQuanto;
  protected readonly temReprovar = computed(() => this.item().acoes.includes('reprovar'));
  protected readonly acaoPrincipal = computed(() => (this.item().acoes.find((a) => a !== 'reprovar') as AcaoDaFolha | undefined) ?? null);
  protected readonly pedeMotivo = computed(() => this.temReprovar() || !!this.item().aviso);
  protected readonly rotuloDoMotivo = computed(() =>
    this.item().aviso ? 'Motivo (obrigatório na autoaprovação e ao reprovar)' : `Motivo (obrigatório ao reprovar, mínimo ${MOTIVO_MINIMO} caracteres)`,
  );
  protected readonly motivoCurto = computed(() => this.motivo().trim().length < MOTIVO_MINIMO);
  protected readonly faltaMotivoDaAutoaprovacao = computed(() => !!this.item().aviso && this.motivo().trim().length === 0);

  protected rotulo(acao: string): string {
    return ROTULO_DA_ACAO[acao] ?? acao;
  }

  protected emitir(acao: AcaoDaFolha): void {
    this.decidir.emit({ acao, motivo: this.motivo().trim() });
  }

  /** Esc e clique no véu fecham pelo diálogo; o estado volta para o pai (que desmonta a folha). */
  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed') this.fechar.emit();
  }
}
