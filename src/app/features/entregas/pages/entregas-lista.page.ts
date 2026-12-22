import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { EntregasListaComponent } from '../components/entregas-lista.component';
import { ListaDeEntregasService } from '../lista-entregas.service';
import type { GrupoDeEntrega } from '../lista-entregas.tipos';

const ABAS: { id: GrupoDeEntrega; rotulo: string }[] = [
  { id: 'abertas', rotulo: 'Abertas' },
  { id: 'concluidas', rotulo: 'Concluídas' },
  { id: 'canceladas', rotulo: 'Canceladas' },
  { id: 'todas', rotulo: 'Todas' },
];

const CHIP =
  'inline-flex h-8 items-center gap-1.5 rounded-full border border-line-strong bg-surface-1 px-3 text-xs font-semibold text-fg-2 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg aria-pressed:border-brand-hover aria-pressed:bg-brand-soft aria-pressed:text-fg';

/** Lista de Entregas (E1c, `/entregas`): abas com contagem e uma linha por Entrega das Aplicações em que a pessoa tem papel. */
@Component({
  selector: 'est-entregas-lista-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, HlmButtonImports, EntregasListaComponent],
  template: `
    <section data-testid="entregas-page" class="flex flex-col gap-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-3xl font-semibold tracking-tight text-fg">Entregas</h1>
        @if (temPainelDeFatias) {
          <a hlmBtn data-testid="escolher-fatias" routerLink="/fatias">Escolher Fatias</a>
        }
      </div>

      <div role="group" aria-label="Situação da Entrega" class="flex flex-wrap items-center gap-2">
        @for (a of abas; track a.id) {
          <button type="button" data-testid="aba" [class]="chip" [attr.aria-pressed]="entregas.grupo() === a.id" (click)="entregas.trocarGrupo(a.id)">
            {{ a.rotulo }}
            @if (entregas.contagens(); as c) { <span class="font-mono font-normal text-fg-muted">{{ c[a.id] }}</span> }
          </button>
        }
      </div>

      <est-entregas-lista
        [itens]="entregas.itens()"
        [grupo]="entregas.grupo()"
        [carregando]="entregas.carregando()"
        [falhou]="entregas.falhou()"
        [vazio]="entregas.vazio()"
        (tentarDeNovo)="entregas.carregar()"
      />
    </section>
  `,
})
export class EntregasListaPage {
  protected readonly entregas = inject(ListaDeEntregasService);
  protected readonly temPainelDeFatias = inject(FeatureFlagsService).isEnabled('P1');
  protected readonly abas = ABAS;
  protected readonly chip = CHIP;

  constructor() {
    void this.entregas.abrir();
  }
}
