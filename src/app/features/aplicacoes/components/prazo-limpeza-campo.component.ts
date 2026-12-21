import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import type { ResultadoComando } from '../aplicacoes.service';

const MENSAGEM_FAIXA = 'Informe um número inteiro de dias, de 7 a 365.';

/**
 * Campo "Prazo da limpeza (dias)" do cadastro (E8b): 7 a 365. A faixa é validada aqui só para poupar a ida à API;
 * a regra é da API. Quem não pode editar vê só o valor.
 */
@Component({
  selector: 'est-prazo-limpeza-campo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HlmButtonImports, HlmInputImports, HlmLabelImports],
  template: `
    <div class="mt-6 max-w-md" data-testid="prazo-limpeza-campo">
      @if (podeEditar()) {
        <form class="flex flex-col gap-1.5" novalidate (submit)="salvar($event)">
          <label hlmLabel for="prazo-input" class="text-sm font-medium text-fg">Prazo da limpeza (dias)</label>
          <input
            hlmInput
            id="prazo-input"
            data-testid="prazo-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            [value]="texto()"
            [attr.aria-invalid]="mensagem() ? 'true' : null"
            [attr.aria-describedby]="mensagem() ? 'prazo-ajuda prazo-erro' : 'prazo-ajuda'"
            (input)="texto.set($any($event.target).value); local.set(null)"
          />
          <p id="prazo-ajuda" class="text-sm text-fg-muted">
            De 7 a 365 dias (padrão 30). Depois deste prazo a Fatia excluída fica em destaque e o bot lembra na issue toda semana.
          </p>
          @if (mensagem(); as m) {
            <p id="prazo-erro" data-testid="prazo-erro" class="text-sm text-destructive" role="alert">{{ m }}</p>
          }
          <div>
            <button hlmBtn type="submit" data-testid="prazo-salvar" [disabled]="enviando()">Salvar prazo</button>
          </div>
        </form>
      } @else {
        <h2 class="text-sm font-medium text-fg">Prazo da limpeza (dias)</h2>
        <p class="mt-1 text-sm text-fg-muted"><span data-testid="prazo-valor">{{ prazoDias() }} dias</span></p>
        <p class="text-sm text-fg-muted">Depois deste prazo a Fatia excluída fica em destaque e o bot lembra na issue toda semana.</p>
      }
    </div>
  `,
})
export class PrazoLimpezaCampoComponent {
  readonly prazoDias = input.required<number>();
  readonly podeEditar = input(false);
  readonly definir = input.required<(valor: number | null) => Promise<ResultadoComando>>();

  protected readonly texto = signal('');
  protected readonly local = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly mensagem = computed(() => this.local());

  constructor() {
    effect(() => this.texto.set(String(this.prazoDias())));
  }

  protected async salvar(evento: Event): Promise<void> {
    evento.preventDefault();
    if (this.enviando()) return;
    const bruto = this.texto().trim();
    const valor = Number(bruto);
    if (!/^\d+$/.test(bruto) || valor < 7 || valor > 365) {
      this.local.set(MENSAGEM_FAIXA);
      return;
    }
    this.enviando.set(true);
    try {
      const r = await this.definir()(valor);
      if (!r.ok) this.local.set(r.mensagem ?? null);
    } finally {
      this.enviando.set(false);
    }
  }
}
