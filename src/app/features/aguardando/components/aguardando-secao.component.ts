import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBriefcase, lucideChevronRight, lucideCircleX, lucideClock, lucideFlaskConical, lucideGitPullRequest, lucideRocket, lucideShield, lucideTriangleAlert } from '@ng-icons/lucide';
import { MINUTOS_PARA_ATRASADO, acaoDoItem, haQuanto, iconeDoItem, rotaDoItem, telaEstreita } from '../aguardando.apresentacao';
import type { ItemDaCaixa } from '../aguardando.tipos';

/** Uma seção da caixa (h2 + linhas). Burra: só recebe os itens. Status é texto (o título da seção e o aviso), nunca só cor. */
@Component({
  selector: 'est-aguardando-secao',
  imports: [NgIcon, RouterLink],
  providers: [provideIcons({ lucideBriefcase, lucideChevronRight, lucideCircleX, lucideClock, lucideFlaskConical, lucideGitPullRequest, lucideRocket, lucideShield, lucideTriangleAlert })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (itens().length) {
      <section class="overflow-hidden rounded-xl border border-line bg-surface-1 shadow-edge" [attr.aria-labelledby]="idDoTitulo()">
        <div class="flex items-baseline gap-2 border-b border-line bg-surface-2 px-5 py-2.5">
          <h2 [id]="idDoTitulo()" class="text-sm font-semibold text-fg">{{ titulo() }}</h2>
          <span class="text-2xs text-fg-muted" aria-label="{{ itens().length }} itens">({{ itens().length }})</span>
        </div>
        <ul class="divide-y divide-line">
          @for (item of itens(); track item.id) {
            <li data-testid="aguardando-item" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 md:flex-nowrap">
              <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border" [class]="tomDoIcone(item)">
                <ng-icon [name]="iconeDoItem(item.tipo)" size="16" aria-hidden="true" />
              </span>
              <div class="min-w-0 flex-1">
                <a
                  class="text-sm font-semibold text-fg underline-offset-2 hover:underline"
                  [routerLink]="rota(item).caminho"
                  [queryParams]="rota(item).queryParams"
                  [attr.data-item-id]="item.id"
                  >{{ item.titulo }}</a
                >
                <p class="text-sm text-fg-muted [overflow-wrap:anywhere]">{{ item.referencia }} · {{ item.contexto }}@if (!item.contexto.includes(item.aplicacao.nome)) { · {{ item.aplicacao.nome }} }</p>
                @if (item.evidencias.length) {
                  <ul class="flex flex-wrap gap-x-4 gap-y-0.5 text-2xs font-semibold" [class]="item.secao === 'para-corrigir' ? 'text-bad-fg' : 'text-fg-2'" aria-label="Evidências">
                    @for (evidencia of item.evidencias; track $index) {
                      <li>{{ evidencia }}</li>
                    }
                  </ul>
                }
                @if (item.aviso) {
                  <p class="text-2xs font-semibold text-run-fg" role="note"><span class="sr-only">Aviso: </span>{{ item.aviso }}</p>
                }
              </div>
              <span class="shrink-0 text-2xs text-fg-muted md:w-44">como {{ item.papel }}</span>
              <span class="shrink-0 text-2xs md:w-20" [class]="item.haMinutos >= atrasado ? 'text-run-fg' : 'text-fg-muted'">{{ haQuanto(item.haMinutos) }}</span>
              <div class="flex shrink-0 justify-end md:w-48">
                <a
                  aria-hidden="true"
                  tabindex="-1"
                  data-testid="acao-do-item"
                  class="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3"
                  [routerLink]="rota(item).caminho"
                  [queryParams]="rota(item).queryParams"
                  [attr.data-item-id]="item.id"
                  >{{ acaoDoItem(item) }}<ng-icon name="lucideChevronRight" size="14" aria-hidden="true" /></a
                >
              </div>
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
  protected readonly acaoDoItem = acaoDoItem;
  protected readonly iconeDoItem = iconeDoItem;
  protected readonly atrasado = MINUTOS_PARA_ATRASADO;
  protected readonly tomDoIcone = (item: ItemDaCaixa): string =>
    item.secao === 'para-corrigir' ? 'border-bad-line bg-bad-soft text-bad-fg' : 'border-line-strong bg-surface-2 text-fg-2';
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
