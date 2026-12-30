import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';
import type { AmbienteDoPainel, ProjetoDoPainel } from '../painel-entregas.tipos';

const ESTADOS: Record<string, string> = { livre: 'livre', ocupado: 'ocupado', bloqueado: 'bloqueado', 'em-fila': 'ocupado · em fila' };

/** Grade "Quem está em cada ambiente" (X2): Projeto × QA/HML/PRD. Estado sempre em texto; célula com Entrega abre `/entregas/<id>`. */
@Component({
  selector: 'est-painel-ambientes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PaginacaoComponent],
  template: `
    <section data-testid="grade-ambientes" aria-labelledby="t-amb" class="panel">
      <div class="ph"><h2 id="t-amb">Quem está em cada ambiente</h2></div>
      @if (!projetos().length) {
        <p class="py-6 text-center text-sm text-fg-muted">Nenhum Projeto para mostrar.</p>
      } @else {
        <div role="table" aria-labelledby="t-amb" class="grid gap-x-2 gap-y-1.5 text-sm" [class]="colunas()">
          <div role="row" class="contents text-xs text-fg-muted">
            <span role="columnheader">Projeto</span><span role="columnheader">QA</span>@if (comHml()) { <span role="columnheader">HML</span> }<span role="columnheader">PRD</span>
          </div>
          @for (p of paginas.visiveis(); track p.projeto.id) {
            <div role="row" class="contents">
              <span role="rowheader" class="truncate text-fg" [title]="p.aplicacao.nome">{{ p.projeto.nome }}</span>
              @for (a of ambientesDe(p); track $index) {
                @if (a) {
                <span role="cell" data-testid="ambiente-celula" class="slot min-w-0 flex-col !items-start" [class.livre]="a.estado === 'livre'" [class.ocup]="a.estado === 'ocupado'" [class.bloq]="a.estado === 'bloqueado'">
                  <span class="block text-xs font-medium">{{ a.estado === 'em-fila' && !a.entregaId ? 'livre · com fila' : (ESTADOS[a.estado] ?? a.estado) }}</span>
                  @if (a.entregaId) {
                    <a [routerLink]="['/entregas', a.entregaId]" class="block truncate text-fg underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">{{ a.entregaNome ?? 'Entrega' }}</a>
                  }
                  @if (a.versao) { <span class="block text-xs text-fg-muted">v{{ a.versao }}</span> }
                </span>
                } @else {
                  <span role="cell" aria-label="Sem HML"></span>
                }
              }
            </div>
          }
        </div>
        @if (paginas.total() > 5) {
          <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
        }
      }
    </section>
  `,
})
export class PainelAmbientesComponent {
  readonly projetos = input.required<ProjetoDoPainel[]>();
  protected readonly ESTADOS = ESTADOS;
  protected readonly paginas = paginar(computed(() => this.projetos()));
  /** HML que nenhum Projeto tem não aparece (ADR-0023). */
  protected readonly comHml = computed(() => this.projetos().some((p) => p.hml));
  protected readonly colunas = computed(() =>
    this.comHml() ? 'grid-cols-[minmax(6rem,1.2fr)_repeat(3,minmax(0,1fr))]' : 'grid-cols-[minmax(6rem,1.2fr)_repeat(2,minmax(0,1fr))]');
  protected ambientesDe(p: ProjetoDoPainel): (AmbienteDoPainel | null)[] {
    return this.comHml() ? [p.qa, p.hml ?? null, p.prd] : [p.qa, p.prd];
  }
}
