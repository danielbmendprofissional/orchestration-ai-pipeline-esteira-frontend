import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { haQuanto, rotaDoItem, telaEstreita } from '../aguardando.apresentacao';
import type { ItemDaCaixa } from '../aguardando.tipos';

/** Uma seção da caixa (h2 + linhas). Burra: só recebe os itens. Status é texto (o título da seção e o aviso), nunca só cor. */
@Component({
  selector: 'est-aguardando-secao',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (itens().length) {
      <section class="flex flex-col gap-2" [attr.aria-labelledby]="idDoTitulo()">
        <div class="flex items-baseline gap-2">
          <h2 [id]="idDoTitulo()" class="text-fg text-xl font-semibold tracking-tight">{{ titulo() }}</h2>
          <span class="text-fg-muted" aria-label="{{ itens().length }} itens">({{ itens().length }})</span>
        </div>
        <ul class="flex flex-col gap-2">
          @for (item of itens(); track item.id) {
            <li data-testid="aguardando-item" class="border-line bg-surface flex flex-col gap-1.5 rounded-lg border p-4">
              <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <a
                  class="text-fg font-medium underline-offset-2 hover:underline"
                  [routerLink]="rota(item).caminho"
                  [queryParams]="rota(item).queryParams"
                  [attr.data-item-id]="item.id"
                  >{{ item.titulo }}</a
                >
                <span class="text-fg-muted text-sm">{{ haQuanto(item.haMinutos) }}</span>
              </div>
              <p class="text-fg-muted text-sm">{{ item.referencia }} · {{ item.contexto }}</p>
              @if (item.evidencias.length) {
                <ul class="text-fg-muted flex flex-wrap gap-x-4 gap-y-0.5 text-sm" aria-label="Evidências">
                  @for (evidencia of item.evidencias; track $index) {
                    <li>{{ evidencia }}</li>
                  }
                </ul>
              }
              <p class="text-fg-muted text-sm">{{ item.aplicacao.nome }} · Papel: {{ item.papel }}</p>
              @if (item.aviso) {
                <p class="text-sm font-medium" role="note"><span class="sr-only">Aviso: </span>{{ item.aviso }}</p>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class AguardandoSecaoComponent {
  readonly titulo = input.required<string>();
  readonly idDoTitulo = input.required<string>();
  readonly itens = input.required<readonly ItemDaCaixa[]>();
  /** Toque abaixo de 760 px: a folha de decisão, em vez da tela de origem. */
  readonly abrir = output<ItemDaCaixa>();

  protected readonly haQuanto = haQuanto;
  protected readonly rota = rotaDoItem;

  constructor() {
    // Captura no host: roda antes do `routerLink` do link, para o toque estreito abrir a folha em vez de navegar.
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const aoClicar = (evento: MouseEvent) => this.tocar(evento);
    host.addEventListener('click', aoClicar, true);
    inject(DestroyRef).onDestroy(() => host.removeEventListener('click', aoClicar, true));
  }

  private tocar(evento: MouseEvent): void {
    const link = (evento.target as HTMLElement | null)?.closest<HTMLElement>('a[data-item-id]');
    const item = this.itens().find((i) => i.id === link?.dataset['itemId']);
    if (!item?.acoes.length || !telaEstreita() || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.button !== 0) return;
    evento.preventDefault();
    evento.stopPropagation();
    this.abrir.emit(item);
  }
}
