import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronLeft, lucideChevronRight } from '@ng-icons/lucide';
import { TAMANHOS_DE_PAGINA } from './paginar';
import { janelaDePaginas } from './paginar';


/** A paginação de toda tabela e lista: janela (`1 2 … 5 6 7 … 59 60`), "Por página" (5, 10, 20) e "Ir para" nas listas longas. Páginas começam em 1. */
@Component({
  selector: 'est-paginacao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideChevronLeft, lucideChevronRight })],
  template: `
    @if (total() > 0) {
      <nav aria-label="Paginação" class="pagl">
        <span data-testid="paginacao-info">{{ inicio() }}–{{ fim() }} de {{ total() }}</span>

        <div class="dir2">
          <label>
            Por página
            <select class="sel" aria-label="Itens por página" (change)="mudarTamanho.emit(+$any($event.target).value)">
              @for (t of tamanhos; track t) {
                <option [value]="t" [selected]="t === tamanho()">{{ t }}</option>
              }
            </select>
          </label>

          @if (totalPaginas() > 1) {
            <div class="nums">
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
            </div>

            @if (totalPaginas() > 7) {
            <label>
              Ir para
              <input
                type="number"
                class="sel w-16"
                min="1"
                [max]="totalPaginas()"
                [placeholder]="'' + pagina()"
                aria-label="Ir para a página"
                (keydown.enter)="ir($any($event.target).value)"
              />
            </label>
            }
          }
        </div>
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

  protected ir(valor: string): void {
    const pedida = Math.trunc(Number(valor));
    if (!Number.isFinite(pedida) || pedida < 1) return;
    this.irPara.emit(Math.min(pedida, this.totalPaginas()));
  }
}
