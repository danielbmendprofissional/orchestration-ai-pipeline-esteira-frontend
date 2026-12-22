import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { PainelDeEntregas } from '../painel-entregas.tipos';

const ETAPAS: Record<string, string> = { abertura: 'Abertura', qa: 'QA', hml: 'HML', prd: 'PRD', liberacao: 'Liberação' };

/** Barras horizontais do tempo médio por Etapa (X2): "até concluir"; Etapa sem amostra mostra "sem dado". */
@Component({
  selector: 'est-painel-tempo-etapas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section data-testid="tempo-etapas" aria-labelledby="t-etapas" class="rounded-xl border border-line bg-surface-1 p-4">
      <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="t-etapas" class="text-sm font-semibold text-fg">Tempo médio em cada Etapa</h2>
        <span class="text-xs text-fg-muted">até concluir · horas · últimas 8 semanas</span>
      </div>
      <ul class="flex flex-col gap-2">
        @for (l of linhas(); track l.etapa) {
          <li data-testid="tempo-etapa" class="grid grid-cols-[5rem_1fr_5rem] items-center gap-2 text-sm">
            <span class="text-fg-2">{{ l.nome }}</span>
            <span class="h-3 rounded-sm bg-surface-2" aria-hidden="true"><span class="block h-3 rounded-sm" [style.width.%]="l.percentual" style="background: var(--color-chart-a)"></span></span>
            <span class="text-right tabular-nums" [class]="l.valor === null ? 'text-fg-muted' : 'text-fg'">{{ l.texto }}</span>
          </li>
        }
      </ul>
    </section>
  `,
})
export class PainelTempoEtapasComponent {
  readonly tempos = input.required<PainelDeEntregas['tempoPorEtapa']>();

  protected readonly linhas = computed(() => {
    const itens = this.tempos().map((t) => ({ etapa: t.etapa, nome: ETAPAS[t.etapa] ?? t.etapa, valor: t.horas === null || t.horas === undefined ? null : +t.horas }));
    const max = Math.max(1, ...itens.map((i) => i.valor ?? 0));
    return itens.map((i) => ({
      ...i,
      percentual: i.valor === null ? 0 : Math.max(2, (i.valor / max) * 100),
      texto: i.valor === null ? 'sem dado' : `${i.valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`,
    }));
  });
}
