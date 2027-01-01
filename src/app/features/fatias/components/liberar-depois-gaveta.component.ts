import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideRocket, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { MOTIVO_MAXIMO_DA_APROVACAO, MOTIVO_MINIMO_DA_APROVACAO } from '../../entregas/entregas.apresentacao';

/**
 * Gaveta Liberar depois (E7b): confirma a liberação de uma Fatia Aguardando liberação, sem smoke nem ZAP. Burra: não chama a
 * API; o erro chega pronto e fica dentro da gaveta. O campo de motivo (autoaprovação do MOR que abriu a Entrega de origem)
 * aparece desde a abertura quando `pedeMotivo` (a página pergunta à Entrega de origem se será autoaprovação). Foco no título ao abrir.
 */
@Component({
  selector: 'est-liberar-depois-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports],
  providers: [provideIcons({ lucideRocket, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" autoFocus="[data-foco-inicial]" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="gaveta pf-gaveta">
        <div data-testid="liberar-depois-gaveta" class="g-corpo">
          <header class="dh">
            <div class="min-w-0">
              <h2
                hlmSheetTitle
                data-foco-inicial
                tabindex="-1"
                data-testid="liberar-depois-titulo"
                class="outline-none"
              >{{ religar() ? 'Ligar ' + codigo() : 'Liberar ' + codigo() + ' depois' }}</h2>
              <p hlmSheetDescription class="txt [overflow-wrap:anywhere]">{{ titulo() }}</p>
            </div>
            <button type="button" class="x" data-testid="liberar-depois-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div>
            <p data-testid="liberar-depois-aviso" class="faixa run ">
              <ng-icon name="lucideTriangleAlert" size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
              <span>Liberar depois <strong>não roda smoke nem ZAP</strong>. É por sua conta e risco e fica registrado com o seu nome.</span>
            </p>
            <p class="mt-4 text-sm text-fg-2">O flag desta Fatia será ligado em produção.</p>
            @if (apiEFront()) {
              <p data-testid="liberar-depois-ordem" class="mt-2 text-sm text-fg-2">Esta Fatia é <strong>api + frontend</strong>: a Esteira liga a API e depois o front, na mesma ação.</p>
            }

            @if (pedeMotivo()) {
              <p data-testid="liberar-depois-autoaprovacao" class="faixa run mt-5 ">
                <ng-icon name="lucideTriangleAlert" size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
                <span>Você abriu a Entrega de origem desta Fatia: a liberação fica marcada como <strong>autoaprovação</strong> e exige motivo (só o MOR pode).</span>
              </p>
              <div class="mt-4 flex flex-col gap-1.5">
                <label for="liberar-depois-motivo" class="text-sm font-semibold text-fg">Motivo</label>
                <textarea
                  id="liberar-depois-motivo"
                  data-testid="liberar-depois-motivo"
                  rows="4"
                  [attr.maxlength]="motivoMaximo"
                  class="campo"
                  aria-describedby="liberar-depois-contador"
                  [value]="motivo()"
                  (input)="motivo.set($any($event.target).value)"
                ></textarea>
                <p id="liberar-depois-contador" class="text-xs text-fg-muted">
                  {{ motivo().length }} / {{ motivoMaximo }}@if (faltam() > 0) { · faltam {{ faltam() }} para o mínimo de {{ motivoMinimo }} }
                </p>
              </div>
            }

            @if (erro(); as mensagem) {
              <p data-testid="liberar-depois-erro" role="alert" class="faixa bad mt-4 ">{{ mensagem }}</p>
            }

            <div class="acoes mt-6 justify-end">
              <button type="button" class="btn g"  data-testid="liberar-depois-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button
                type="button"
                class="btn p"
                data-testid="liberar-depois-confirmar"
                [disabled]="enviando() || !motivoOk()"
                [attr.title]="motivoOk() ? null : 'Escreva o motivo (mínimo de ' + motivoMinimo + ' caracteres).'"
                (click)="aoConfirmar()"
              >
                <ng-icon name="lucideRocket" size="16" aria-hidden="true" />{{ enviando() ? 'Liberando…' : 'Liberar' }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class LiberarDepoisGavetaComponent {
  readonly aberta = input.required<boolean>();
  readonly codigo = input.required<string>();
  readonly titulo = input('');
  /** Aberta pela Entrega para ligar a Fatia desligada: o título fala em ligar. */
  readonly religar = input(false);
  /** Projetos da Fatia; com `api` e `frontend` a gaveta explica a ordem. */
  readonly repositorios = input<string[]>([]);
  /** Será autoaprovação (ou a API recusou por falta de motivo): o campo aparece. */
  readonly pedeMotivo = input(false);
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);

  /** Motivo aparado (`null` enquanto não se pede). */
  readonly confirmar = output<string | null>();
  readonly cancelar = output<void>();

  protected readonly motivoMinimo = MOTIVO_MINIMO_DA_APROVACAO;
  protected readonly motivoMaximo = MOTIVO_MAXIMO_DA_APROVACAO;
  protected readonly motivo = signal('');
  protected readonly apiEFront = computed(() => this.repositorios().includes('api') && this.repositorios().includes('frontend'));
  protected readonly faltam = computed(() => Math.max(0, MOTIVO_MINIMO_DA_APROVACAO - this.motivo().trim().length));
  protected readonly motivoOk = computed(() => !this.pedeMotivo() || this.faltam() === 0);

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) this.motivo.set('');
    });
  }

  protected aoConfirmar(): void {
    if (this.enviando() || !this.motivoOk()) return;
    this.confirmar.emit(this.pedeMotivo() ? this.motivo().trim() : null);
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
