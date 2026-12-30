import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';

/** Projeto em que o flag da Fatia está ligado. */
export interface ProjetoLigado {
  id: string;
  nome: string;
  stack: 'api' | 'front';
}

/** `projetos` nulo = a Fatia inteira; senão, só os escolhidos. */
export interface PedidoDeDesligar {
  motivo: string;
  projetos: string[] | null;
}

const MINIMO = 10;
const MAXIMO = 2000;

/**
 * Pop-up de Desligar o flag de uma Fatia em produção (ADR-0029): a pessoa marca o que desligar e escreve o motivo. Burro: não chama a API;
 * o erro chega pronto e fica dentro do diálogo, que só fecha quando quem monta mandar `aberto` falso.
 */
@Component({
  selector: 'est-desligar-dialogo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HlmDialogImports],
  template: `
    <hlm-dialog [state]="aberto() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-dialog-content *hlmDialogPortal="let ctx" [showCloseButton]="false" class="border-line-strong bg-surface-1 shadow-popover sm:max-w-md">
        <div data-testid="desligar-dialogo" class="flex flex-col gap-4">
          <hlm-dialog-header>
            <h2 hlmDialogTitle class="text-base font-semibold text-fg">Desligar {{ fatia() }}</h2>
            <p class="txt">{{ projetos().length > 1 ? 'Marque o que desligar em produção.' : 'O flag desta Fatia é desligado em produção.' }}</p>
          </hlm-dialog-header>

          @if (projetos().length > 1) {
            <fieldset class="flex flex-col gap-2">
              <legend class="sr-only">O que desligar</legend>
              @for (p of projetos(); track p.id) {
                <label class="check !mt-0">
                  <input type="checkbox" data-testid="desligar-projeto" [checked]="marcados().includes(p.id)" (change)="alternar(p.id)" />
                  {{ p.stack === 'front' ? 'Front' : 'API' }} ({{ p.nome }})
                </label>
              }
            </fieldset>
          }
          @if (frontFicaSemApi()) {
            <p data-testid="desligar-aviso" class="rounded-lg border border-run-line bg-run-soft px-3 py-2.5 text-sm text-run-fg">
              O front continua ligado e vai chamar uma API desligada.
            </p>
          }

          <label class="flex flex-col gap-1.5 text-sm font-semibold text-fg">
            Motivo
            <textarea
              data-testid="desligar-motivo"
              rows="3"
              [attr.maxlength]="maximo"
              class="w-full rounded-lg border border-line-strong bg-surface-2 px-3 py-2 text-sm font-normal text-fg focus-visible:shadow-focus focus-visible:outline-none"
              [value]="motivo()"
              (input)="motivo.set($any($event.target).value)"
            ></textarea>
          </label>
          <p data-testid="desligar-contador" class="-mt-2.5 text-xs text-fg-muted">
            {{ motivo().length }} / {{ maximo }}@if (faltam() > 0) { · faltam {{ faltam() }} para o mínimo de {{ minimo }} }
          </p>

          @if (erro(); as mensagem) {
            <p data-testid="desligar-erro" role="alert" class="rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
          }

          <hlm-dialog-footer>
            <button type="button" class="btn g" data-testid="desligar-cancelar" (click)="cancelar.emit()">Cancelar</button>
            <button type="button" class="btn d" data-testid="desligar-confirmar" [disabled]="!pode()" (click)="aoConfirmar()">
              {{ enviando() ? 'Desligando…' : 'Desligar' }}
            </button>
          </hlm-dialog-footer>
        </div>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class DesligarDialogoComponent {
  readonly aberto = input.required<boolean>();
  readonly fatia = input.required<string>();
  /** Onde o flag está ligado. Com um só (ou nenhum informado) desliga a Fatia inteira. */
  readonly projetos = input<ProjetoLigado[]>([]);
  readonly enviando = input(false);
  readonly erro = input<string | null>(null);

  readonly confirmar = output<PedidoDeDesligar>();
  readonly cancelar = output<void>();

  protected readonly minimo = MINIMO;
  protected readonly maximo = MAXIMO;
  protected readonly motivo = signal('');
  protected readonly marcados = signal<string[]>([]);
  protected readonly faltam = computed(() => Math.max(0, MINIMO - this.motivo().trim().length));
  protected readonly pode = computed(() => !this.enviando() && this.faltam() === 0 && (this.projetos().length <= 1 || this.marcados().length > 0));
  protected readonly frontFicaSemApi = computed(() => {
    const desligados = this.projetos().filter((p) => this.marcados().includes(p.id));
    return desligados.some((p) => p.stack === 'api') && this.projetos().some((p) => p.stack === 'front' && !desligados.includes(p));
  });

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (!this.aberto()) return;
      this.motivo.set('');
      this.marcados.set([]);
    });
  }

  protected alternar(id: string): void {
    this.marcados.update((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  }

  protected aoConfirmar(): void {
    if (!this.pode()) return;
    const parte = this.marcados().length > 0 && this.marcados().length < this.projetos().length;
    this.confirmar.emit({ motivo: this.motivo().trim(), projetos: parte ? this.marcados() : null });
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberto()) this.cancelar.emit();
  }
}
