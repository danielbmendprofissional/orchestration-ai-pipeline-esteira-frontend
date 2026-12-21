import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideRotateCw, lucideTrash2, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { linkDaIssue } from '../fatias.apresentacao';
import { MOTIVO_EXCLUSAO_MAXIMO, MOTIVO_EXCLUSAO_MINIMO, type DadosDaExclusao } from '../fatias.service';

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';

/**
 * Gaveta Excluir (E7b): motivo obrigatório (10 a 2000, aparado) antes de habilitar o botão destrutivo. Burra: não chama a API;
 * o erro chega pronto e fica dentro da gaveta. Foco no título ao abrir.
 */
@Component({
  selector: 'est-excluir-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideRotateCw, lucideTrash2, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" autoFocus="[data-foco-inicial]" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="excluir-gaveta" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle data-foco-inicial tabindex="-1" data-testid="excluir-titulo" class="text-xl font-semibold text-fg outline-none [overflow-wrap:anywhere]">Excluir {{ codigo() }}</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted [overflow-wrap:anywhere]">{{ titulo() }}</p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="excluir-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            @if (resultado(); as r) {
              <div data-testid="excluir-resultado" role="status" class="flex flex-col items-start gap-3 text-sm text-fg-2">
                <p>A Fatia {{ codigo() }} foi excluída.</p>
                @if (r.issueDeLimpeza; as issue) {
                  <p data-testid="excluir-issue">
                    Issue de limpeza:
                    @if (hrefDaIssue(); as href) {
                      <a data-testid="excluir-issue-link" class="text-brand-fg underline" [href]="href" target="_blank" rel="noopener noreferrer">#{{ issue.numero }}</a>
                    } @else {
                      #{{ issue.numero }}
                    }
                  </p>
                } @else {
                  <p data-testid="excluir-sem-issue" role="alert" class="rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5">
                    A Fatia foi excluída, mas a Esteira não conseguiu criar a issue de limpeza no GitLab.
                  </p>
                  <button hlmBtn type="button" variant="outline" data-testid="pedir-limpeza" [disabled]="enviando()" (click)="pedirLimpeza.emit()">
                    <ng-icon name="lucideRotateCw" size="16" aria-hidden="true" />{{ enviando() ? 'Pedindo…' : 'Pedir a limpeza de novo' }}
                  </button>
                }
                @if (r.semFlag) {
                  <p data-testid="excluir-aviso-sem-flag-resultado">Nenhuma Entrega nova que toque o Projeto abre até a limpeza ser feita.</p>
                }
                @if (erro(); as mensagem) {
                  <p data-testid="excluir-erro" role="alert" class="rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5">{{ mensagem }}</p>
                }
                <button hlmBtn type="button" variant="outline" data-testid="excluir-concluir" (click)="cancelar.emit()">Fechar</button>
              </div>
            } @else {
            <p data-testid="excluir-texto" class="text-sm text-fg-2">
              @if (semFlag() === null) {
                A Fatia fica Excluída; o flag segue desligado e a limpeza do código vira uma Fatia.
              } @else if (semFlag()) {
                A Fatia fica Excluída, a seleção destrava e nenhuma Entrega nova que toque o Projeto abre até a limpeza ser feita. A Esteira cria a issue de limpeza. Hotfix continua permitido.
              } @else {
                A Fatia fica Excluída e o código segue inerte na main. A Esteira cria a issue de limpeza.
              }
            </p>
            @if (semFlag()) {
              <p data-testid="excluir-aviso-sem-flag" class="mt-3 rounded-lg border border-line-strong bg-surface-2 px-3.5 py-2.5 text-sm font-semibold text-fg-2">
                Fatia sem flag: bloqueia abrir Entrega do Projeto até a limpeza.
              </p>
            }
            <div class="mt-4 flex flex-col gap-1.5">
              <label for="excluir-motivo" class="text-sm font-semibold text-fg">Motivo</label>
              <textarea
                id="excluir-motivo"
                data-testid="excluir-motivo"
                rows="4"
                [attr.maxlength]="motivoMaximo"
                [class]="campo"
                aria-describedby="excluir-contador"
                [value]="motivo()"
                (input)="motivo.set($any($event.target).value)"
              ></textarea>
              <p id="excluir-contador" data-testid="excluir-contador" class="text-xs text-fg-muted">
                {{ motivo().length }} / {{ motivoMaximo }}@if (faltam() > 0) { · faltam {{ faltam() }} para o mínimo de {{ motivoMinimo }} }
              </p>
            </div>

            @if (erro(); as mensagem) {
              <p data-testid="excluir-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
            }

            <div class="mt-8 flex flex-wrap justify-end gap-2">
              <button hlmBtn type="button" variant="outline" data-testid="excluir-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button
                hlmBtn
                type="button"
                variant="destructive"
                data-testid="excluir-confirmar"
                [disabled]="enviando() || faltam() > 0"
                [attr.title]="faltam() > 0 ? 'Escreva o motivo (mínimo de ' + motivoMinimo + ' caracteres).' : null"
                (click)="aoConfirmar()"
              >
                <ng-icon name="lucideTrash2" size="16" aria-hidden="true" />{{ enviando() ? 'Excluindo…' : 'Excluir' }}
              </button>
            </div>
            }
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class ExcluirGavetaComponent {
  readonly aberta = input.required<boolean>();
  readonly codigo = input.required<string>();
  readonly titulo = input('');
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);
  /** E8: `null` = Fatia aguardando (E7b, texto próprio); `false`/`true` = Pronta com/sem flag. */
  readonly semFlag = input<boolean | null>(null);
  /** E8: exclusão aceita; troca o formulário pelo link da issue de limpeza (ou pelo reenvio quando ela é nula). */
  readonly resultado = input<DadosDaExclusao | null>(null);
  readonly gitlabBase = input<string | null>(null);

  /** Motivo aparado. */
  readonly confirmar = output<string>();
  readonly cancelar = output<void>();
  /** "Pedir a limpeza de novo" (E8). */
  readonly pedirLimpeza = output<void>();
  protected readonly hrefDaIssue = computed(() => linkDaIssue(this.resultado()?.issueDeLimpeza?.link, this.gitlabBase()));

  protected readonly campo = CAMPO;
  protected readonly motivoMinimo = MOTIVO_EXCLUSAO_MINIMO;
  protected readonly motivoMaximo = MOTIVO_EXCLUSAO_MAXIMO;
  protected readonly motivo = signal('');
  protected readonly faltam = computed(() => Math.max(0, MOTIVO_EXCLUSAO_MINIMO - this.motivo().trim().length));

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) this.motivo.set('');
    });
  }

  protected aoConfirmar(): void {
    if (this.enviando() || this.faltam() > 0) return;
    this.confirmar.emit(this.motivo().trim());
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
