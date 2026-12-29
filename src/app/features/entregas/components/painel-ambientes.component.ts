import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AmbienteDoPainel, ProjetoDoPainel } from '../painel-entregas.tipos';

const ESTADOS: Record<string, string> = { livre: 'livre', ocupado: 'ocupado', bloqueado: 'bloqueado', 'em-fila': 'ocupado · em fila' };

/** Grade "Quem está em cada ambiente" (X2): Projeto × QA/HML/PRD. Estado sempre em texto; célula com Entrega abre `/entregas/<id>`. */
@Component({
  selector: 'est-painel-ambientes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section data-testid="grade-ambientes" aria-labelledby="t-amb" class="panel">
      <div class="ph"><h2 id="t-amb">Quem está em cada ambiente</h2></div>
      @if (!projetos().length) {
        <p class="py-6 text-center text-sm text-fg-muted">Nenhum Projeto para mostrar.</p>
      } @else {
        <div role="table" aria-labelledby="t-amb" class="grid grid-cols-[minmax(6rem,1.2fr)_repeat(3,minmax(0,1fr))] gap-x-2 gap-y-1.5 text-sm">
          <div role="row" class="contents text-xs text-fg-muted">
            <span role="columnheader">Projeto</span><span role="columnheader">QA</span><span role="columnheader">HML</span><span role="columnheader">PRD</span>
          </div>
          @for (p of projetos(); track p.projeto.id) {
            <div role="row" class="contents">
              <span role="rowheader" class="truncate text-fg" [title]="p.aplicacao.nome">{{ p.projeto.nome }}</span>
              @for (a of ambientesDe(p); track $index) {
                <span role="cell" data-testid="ambiente-celula" class="slot min-w-0 flex-col !items-start" [class.livre]="a.estado === 'livre'" [class.ocup]="a.estado === 'ocupado'" [class.bloq]="a.estado === 'bloqueado'">
                  <span class="block text-xs font-medium">{{ a.estado === 'em-fila' && !a.entregaId ? 'livre · com fila' : (ESTADOS[a.estado] ?? a.estado) }}</span>
                  @if (a.entregaId) {
                    <a [routerLink]="['/entregas', a.entregaId]" class="block truncate text-fg underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">{{ a.entregaNome ?? 'Entrega' }}</a>
                  }
                  @if (a.versao) { <span class="block text-xs text-fg-muted">v{{ a.versao }}</span> }
                </span>
              }
            </div>
          }
        </div>
      }
    </section>
  `,
})
export class PainelAmbientesComponent {
  readonly projetos = input.required<ProjetoDoPainel[]>();
  protected readonly ESTADOS = ESTADOS;
  protected ambientesDe(p: ProjetoDoPainel): AmbienteDoPainel[] { return [p.qa, p.hml, p.prd]; }
}
