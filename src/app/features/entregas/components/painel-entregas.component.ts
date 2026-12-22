import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { GraficoColunasComponent, type PontoDoGrafico, type SerieDoGrafico } from './grafico-colunas.component';
import { PainelAmbientesComponent } from './painel-ambientes.component';
import { PainelCartoesComponent } from './painel-cartoes.component';
import { PainelTempoEtapasComponent } from './painel-tempo-etapas.component';
import type { EstadoDoPainel, PainelDeEntregas } from '../painel-entregas.tipos';

/**
 * Visão Painel de `/entregas` (X2): carregando, sem dado, erro (com "Tentar de novo") e ok (cartões, gráficos SVG,
 * tempo por Etapa e grade de Ambientes), com o botão "Atualizar". Só `input()`/`output()`.
 */
@Component({
  selector: 'est-painel-entregas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HlmButtonImports, GraficoColunasComponent, PainelAmbientesComponent, PainelCartoesComponent, PainelTempoEtapasComponent],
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
          @if (dados(); as d) {
            <div data-testid="painel-ok" class="flex flex-col gap-4">
              <est-painel-cartoes [indicadores]="d.indicadores" />
              <div class="grid gap-4 lg:grid-cols-2">
                <section data-testid="grafico-publicacoes" aria-labelledby="g-pub" class="rounded-xl border border-line bg-surface-1 p-4">
                  <h2 id="g-pub" class="mb-3 text-sm font-semibold text-fg">Publicações em produção por semana</h2>
                  <est-grafico-colunas titulo="Publicações em produção por semana" [series]="seriePublicacoes" [pontos]="publicacoes(d)" mensagemVazia="Sem publicações nas últimas 8 semanas" />
                </section>
                <section data-testid="grafico-gate" aria-labelledby="g-gate" class="rounded-xl border border-line bg-surface-1 p-4">
                  <h2 id="g-gate" class="mb-3 text-sm font-semibold text-fg">Resultado do gate por semana</h2>
                  <est-grafico-colunas titulo="Resultado do gate por semana" [series]="serieGate" [pontos]="gate(d)" mensagemVazia="Sem decisões do gate nas últimas 8 semanas" />
                  @if (temGate(d)) {
                  <p class="mt-2 flex gap-4 text-xs text-fg-muted" aria-hidden="true">
                    <span><i class="mr-1 inline-block size-2 rounded-sm" style="background: var(--color-chart-a)"></i>Liberado</span>
                    <span><i class="mr-1 inline-block size-2 rounded-sm" style="background: var(--color-chart-b)"></i>Bloqueado</span>
                  </p>
                  }
                </section>
              </div>
              <div class="grid gap-4 lg:grid-cols-2">
                <est-painel-tempo-etapas [tempos]="d.tempoPorEtapa" />
                <est-painel-ambientes [projetos]="d.ambientes" />
              </div>
            </div>
          } @else {
            <div data-testid="painel-ok"></div>
          }
        }
      }
    </section>
  `,
})
export class PainelEntregasComponent {
  readonly estado = input.required<EstadoDoPainel>();
  /** Painel já lido; só existe no estado `ok` (e `vazio`). */
  readonly dados = input<PainelDeEntregas | null>(null);
  protected readonly seriePublicacoes: SerieDoGrafico[] = [{ nome: 'Publicações', cor: 'var(--color-chart-a)' }];
  protected readonly serieGate: SerieDoGrafico[] = [{ nome: 'Liberado', cor: 'var(--color-chart-a)' }, { nome: 'Bloqueado', cor: 'var(--color-chart-b)' }];
  protected publicacoes = (d: PainelDeEntregas): PontoDoGrafico[] => d.publicacoesPorSemana.map((p) => ({ semana: p.semana, valores: [+p.total] }));
  protected temGate = (d: PainelDeEntregas): boolean => d.gatePorSemana.some((p) => +p.liberado + +p.bloqueado > 0);
  protected gate = (d: PainelDeEntregas): PontoDoGrafico[] => d.gatePorSemana.map((p) => ({ semana: p.semana, valores: [+p.liberado, +p.bloqueado] }));
  readonly atualizar = output<void>();
  readonly tentarDeNovo = output<void>();
}
