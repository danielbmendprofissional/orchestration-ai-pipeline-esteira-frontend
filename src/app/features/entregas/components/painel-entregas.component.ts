import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import type { EstadoDoPainel, PainelDeEntregas } from '../painel-entregas.tipos';

/**
 * Visão Painel de `/entregas` (X2), só os estados: carregando, sem dado, erro (com "Tentar de novo") e ok, com o botão "Atualizar".
 * O conteúdo do estado `ok` (cartões, gráficos SVG, tempo por Etapa, grade de Ambientes) é da X2.5: ocupa `painel-ok`, que já
 * recebe os `dados` prontos. Só `input()`/`output()`.
 */
@Component({
  selector: 'est-painel-entregas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HlmButtonImports],
  template: `
    <section data-testid="painel-entregas" aria-label="Painel de indicadores" class="flex flex-col gap-4">
      <div class="flex justify-end">
        <button hlmBtn type="button" variant="outline" size="sm" data-testid="painel-atualizar" (click)="atualizar.emit()">Atualizar</button>
      </div>
      @switch (estado()) {
        @case ('carregando') {
          <p data-testid="painel-carregando" role="status" class="rounded-xl border border-line bg-surface-1 px-5 py-8 text-center text-sm text-fg-muted">Carregando o painel…</p>
        }
        @case ('erro') {
          <div data-testid="painel-erro" role="alert" class="flex flex-wrap items-center gap-3 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
            <span>Não foi possível carregar o painel.</span>
            <button hlmBtn type="button" variant="outline" size="sm" data-testid="painel-tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
          </div>
        }
        @case ('vazio') {
          <p data-testid="painel-vazio" class="rounded-xl border border-line bg-surface-1 px-5 py-12 text-center text-sm text-fg-muted">Ainda não há Entregas nem Ambientes para mostrar no painel.</p>
        }
        @case ('ok') {
          <div data-testid="painel-ok"><!-- X2.5: cartões, gráficos, tempo por Etapa e grade, a partir de dados() --></div>
        }
      }
    </section>
  `,
})
export class PainelEntregasComponent {
  readonly estado = input.required<EstadoDoPainel>();
  /** Painel já lido; só existe no estado `ok` (e `vazio`). */
  readonly dados = input<PainelDeEntregas | null>(null);
  readonly atualizar = output<void>();
  readonly tentarDeNovo = output<void>();
}
