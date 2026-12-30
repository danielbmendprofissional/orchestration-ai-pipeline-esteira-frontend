import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronLeft, lucideChevronRight, lucideChevronsLeft, lucideChevronsRight } from '@ng-icons/lucide';
import { TAMANHOS_DE_PAGINA, janelaDePaginas } from './paginar';

/**
 * A paginação de toda tabela e lista: à esquerda "Por página" (5, 10, 20) e o resumo; à direita primeira, anterior, números, próxima e última.
 * O estilo mora aqui, para ser o mesmo em qualquer tela. Páginas começam em 1.
 */
@Component({
  selector: 'est-paginacao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideChevronLeft, lucideChevronRight, lucideChevronsLeft, lucideChevronsRight })],
  styles: `
    :host { display: block; }
    .est-pag { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-top: 12px; color: var(--mu); font-size: 13px; }
    .esq { display: flex; align-items: center; flex-wrap: wrap; gap: 14px; }
    label { display: inline-flex; align-items: center; gap: 8px; }
    select { height: 32px; border-radius: 8px; border: 1px solid var(--ln2); background: var(--s1); color: var(--tx); padding: 0 8px; font: inherit; }
    .nums { display: flex; align-items: center; gap: 4px; }
    .nums button { display: grid; place-items: center; min-width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--ln2); background: var(--s1); color: var(--tx2); cursor: pointer; }
    .nums button.on { border-color: var(--blue2); background: var(--blue-bg); color: var(--tx); }
    .nums button:disabled { opacity: 0.4; cursor: not-allowed; }
    .nums span { min-width: 20px; text-align: center; }
  `,
  template: `
    @if (total() > 0) {
      <nav aria-label="Paginação" class="est-pag">
        <div class="esq">
          <label>
            Por página
            <select aria-label="Itens por página" (change)="mudarTamanho.emit(+$any($event.target).value)">
              @for (t of tamanhos; track t) {
                <option [value]="t" [selected]="t === tamanho()">{{ t }}</option>
              }
            </select>
          </label>
          <span data-testid="paginacao-info" aria-live="polite">{{ inicio() }}–{{ fim() }} de {{ total() }}</span>
        </div>

        @if (totalPaginas() > 1) {
          <div class="nums">
              <button type="button" aria-label="Primeira página" [disabled]="pagina() <= 1" (click)="irPara.emit(1)">
                <ng-icon name="lucideChevronsLeft" size="16" aria-hidden="true" />
              </button>
              <button type="button" aria-label="Página anterior" [disabled]="pagina() <= 1" (click)="irPara.emit(pagina() - 1)">
                <ng-icon name="lucideChevronLeft" size="16" aria-hidden="true" />
              </button>
              @for (p of janela(); track $index) {
                @if (p === '…') {
                  <span data-testid="pagina-reticencias" aria-hidden="true">…</span>
                } @else {
                  <button
                    type="button"
                    data-testid="pagina-numero"
                    [class.on]="p === pagina()"
                    [attr.aria-current]="p === pagina() ? 'page' : null"
                    [attr.aria-label]="'Página ' + p"
                    (click)="irPara.emit(+p)"
                  >{{ p }}</button>
                }
              }
              <button type="button" aria-label="Próxima página" [disabled]="pagina() >= totalPaginas()" (click)="irPara.emit(pagina() + 1)">
                <ng-icon name="lucideChevronRight" size="16" aria-hidden="true" />
              </button>
              <button type="button" aria-label="Última página" [disabled]="pagina() >= totalPaginas()" (click)="irPara.emit(totalPaginas())">
                <ng-icon name="lucideChevronsRight" size="16" aria-hidden="true" />
              </button>
          </div>
        }
      </nav>
    }
  `,
})
export class PaginacaoComponent {
  readonly pagina = input.required<number>();
  readonly totalPaginas = input.required<number>();
  readonly total = input.required<number>();
  readonly tamanho = input.required<number>();
  readonly irPara = output<number>();
  readonly mudarTamanho = output<number>();

  protected readonly tamanhos = TAMANHOS_DE_PAGINA;
  protected readonly janela = computed(() => janelaDePaginas(this.pagina(), this.totalPaginas()));
  protected readonly inicio = computed(() => (this.pagina() - 1) * this.tamanho() + 1);
  protected readonly fim = computed(() => Math.min(this.total(), this.pagina() * this.tamanho()));
}
