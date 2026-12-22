import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { IndicadoresDoPainel } from '../painel-entregas.tipos';

const TIPOS: Record<string, string> = {
  'aprovar-fatia': 'Fatia em revisão',
  'hotfix-pronto': 'Hotfix pronto',
  'confirmar-producao': 'Confirmar produção',
  'aprovar-etapa': 'Etapa para aprovar',
  'aprovar-excecao': 'Exceção',
  'liberar-fatias': 'Liberar Fatias',
};

/** Quatro cartões do painel (X2). "Aguardando você" só existe quando a API devolve `aguardandoVoce` (E3b ligada). */
@Component({
  selector: 'est-painel-cartoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <section data-testid="cartao-abertas" aria-labelledby="k-abertas" class="rounded-xl border border-line bg-surface-1 p-4">
        <h2 id="k-abertas" class="text-xs font-medium text-fg-muted">Entregas abertas</h2>
        <p class="mt-1 text-2xl font-semibold text-fg">{{ indicadores().abertas.total }}</p>
        <p class="text-xs text-fg-muted">em {{ indicadores().abertas.aplicacoes }} {{ +indicadores().abertas.aplicacoes === 1 ? 'Aplicação' : 'Aplicações' }}</p>
      </section>
      @if (indicadores().aguardandoVoce; as aguardando) {
        <a data-testid="cartao-aguardando" routerLink="/aguardando" class="block rounded-xl border border-line bg-surface-1 p-4 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-ring">
          <h2 class="text-xs font-medium text-fg-muted">Aguardando você</h2>
          <p class="mt-1 text-2xl font-semibold text-brand-fg">{{ aguardando.total }}</p>
          <p class="text-xs text-fg-muted">em todas as suas Aplicações</p>
          <p class="text-xs text-fg-muted">{{ porTipo() }}</p>
        </a>
      }
      <section data-testid="cartao-bloqueadas" aria-labelledby="k-bloq" class="rounded-xl border border-line bg-surface-1 p-4">
        <h2 id="k-bloq" class="text-xs font-medium text-fg-muted">Bloqueadas ou com falha</h2>
        <p class="mt-1 text-2xl font-semibold" [class]="+indicadores().bloqueadasOuComFalha.total ? 'text-bad-fg' : 'text-fg'">{{ indicadores().bloqueadasOuComFalha.total }}</p>
        <ul class="mt-1 flex flex-col gap-0.5 text-xs">
          @for (e of bloqueadas(); track e.id) {
            <li><a data-testid="bloqueada-link" [routerLink]="['/entregas', e.id]" class="text-fg-2 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring" [title]="e.motivo">{{ e.nome ?? 'Entrega sem nome' }}</a></li>
          }
        </ul>
      </section>
      <section data-testid="cartao-tempo-medio" aria-labelledby="k-tempo" class="rounded-xl border border-line bg-surface-1 p-4">
        <h2 id="k-tempo" class="text-xs font-medium text-fg-muted">Tempo médio até produção</h2>
        <p class="mt-1 text-2xl font-semibold text-fg">{{ tempo() }}</p>
        <p class="text-xs text-fg-muted">{{ amostra() }}</p>
      </section>
    </div>
  `,
})
export class PainelCartoesComponent {
  readonly indicadores = input.required<IndicadoresDoPainel>();

  protected readonly bloqueadas = computed(() => this.indicadores().bloqueadasOuComFalha.entregas.slice(0, 3));
  protected readonly porTipo = computed(() => {
    const tipos = this.indicadores().aguardandoVoce?.porTipo ?? [];
    return tipos.map((t) => `${t.total} ${TIPOS[t.tipo] ?? t.tipo}`).join(' · ');
  });
  protected readonly tempo = computed(() => {
    const horas = this.indicadores().tempoMedioAteProducao.horas;
    if (horas === null || horas === undefined) return '—';
    const h = +horas;
    return h >= 24 ? `${(h / 24).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} dias` : `${h.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;
  });
  protected readonly amostra = computed(() => {
    const n = +this.indicadores().tempoMedioAteProducao.amostra;
    return n ? `${n} ${n === 1 ? 'publicação' : 'publicações'} · últimas 8 semanas` : 'sem amostra nas últimas 8 semanas';
  });
}
