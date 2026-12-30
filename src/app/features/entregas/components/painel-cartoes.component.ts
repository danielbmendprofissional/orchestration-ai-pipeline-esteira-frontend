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
    <div class="kpis">
      <section data-testid="cartao-abertas" aria-labelledby="k-abertas" class="kpi">
        <h2 id="k-abertas" class="top">Entregas abertas</h2>
        <p class="v">{{ indicadores().abertas.total }}</p>
        <p class="sm">em {{ indicadores().abertas.aplicacoes }} {{ +indicadores().abertas.aplicacoes === 1 ? 'Aplicação' : 'Aplicações' }}</p>
      </section>
      @if (indicadores().aguardandoVoce; as aguardando) {
        <a data-testid="cartao-aguardando" routerLink="/aguardando" class="kpi">
          <h2 class="top">Aguardando você</h2>
          <p class="v text-brand-fg">{{ aguardando.total }}</p>
          <p class="sm">{{ filtrado() ? 'nas Aplicações filtradas' : 'em todas as suas Aplicações' }}</p>
          <p class="sm">{{ porTipo() }}</p>
        </a>
      }
      <section data-testid="cartao-bloqueadas" aria-labelledby="k-bloq" class="kpi">
        <h2 id="k-bloq" class="top">Bloqueadas ou com falha</h2>
        <p class="v" [class]="+indicadores().bloqueadasOuComFalha.total ? 'text-bad-fg' : 'text-fg'">{{ indicadores().bloqueadasOuComFalha.total }}</p>
        <ul class="mt-1 flex flex-col gap-0.5 text-xs">
          @for (e of bloqueadas(); track e.id) {
            <li><a data-testid="bloqueada-link" [routerLink]="['/entregas', e.id]" class="text-fg-2 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring" [title]="e.motivo">{{ e.nome ?? 'Entrega sem nome' }}</a></li>
          }
        </ul>
      </section>
      <section data-testid="cartao-tempo-medio" aria-labelledby="k-tempo" class="kpi">
        <h2 id="k-tempo" class="top">Tempo médio até produção</h2>
        <p class="v">{{ tempo() }}</p>
        <p class="sm">{{ amostra() }}</p>
      </section>
    </div>
  `,
})
export class PainelCartoesComponent {
  readonly indicadores = input.required<IndicadoresDoPainel>();
  readonly filtrado = input(false);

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
