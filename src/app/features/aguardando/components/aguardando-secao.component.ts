import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBriefcase, lucideChevronRight, lucideCircleX, lucideClock, lucideFlaskConical, lucideGitPullRequest, lucideRocket, lucideShield, lucideTriangleAlert, lucideUserCheck } from '@ng-icons/lucide';
import { MINUTOS_PARA_ATRASADO, acaoDoItem, haQuanto, iconeDoItem, rotaDoItem, telaEstreita } from '../aguardando.apresentacao';
import type { ItemDaCaixa } from '../aguardando.tipos';

const ICONE_DA_SECAO: Record<string, string> = { 'secao-decisoes': 'lucideUserCheck', 'secao-para-corrigir': 'lucideTriangleAlert', 'secao-para-acompanhar': 'lucideClock' };
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

/** Uma seção da caixa (h2 + linhas). Burra: só recebe os itens. Status é texto (o título da seção e o aviso), nunca só cor. */
@Component({
  selector: 'est-aguardando-secao',
  imports: [NgIcon, RouterLink, PaginacaoComponent],
  providers: [provideIcons({ lucideBriefcase, lucideChevronRight, lucideCircleX, lucideClock, lucideFlaskConical, lucideGitPullRequest, lucideRocket, lucideShield, lucideTriangleAlert, lucideUserCheck })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (itens().length) {
      <section [attr.aria-labelledby]="idDoTitulo()">
        <h2 [id]="idDoTitulo()" class="secao"><ng-icon [name]="iconeDaSecao()" size="14" aria-hidden="true" />{{ titulo() }}</h2>
        <ul>
          @for (item of paginas.visiveis(); track item.id) {
            <li data-testid="aguardando-item">
              <a class="it" [routerLink]="rota(item).caminho" [queryParams]="rota(item).queryParams" [attr.data-item-id]="item.id" [attr.aria-describedby]="'item-' + item.id">
                <span class="ci" [class]="tomDoIcone(item)"><ng-icon [name]="iconeDoItem(item.tipo)" size="14" aria-hidden="true" /></span>
                <span class="corpo" [id]="'item-' + item.id">
                  <span class="tit">{{ item.titulo }} <span class="mono">{{ item.referencia }}</span>
                    @if (item.aviso) { <span class="pill run">autoaprovação</span> }
                  </span>
                  <span class="ctx">{{ item.contexto }}@if (!item.contexto.includes(item.aplicacao.nome)) { · {{ item.aplicacao.nome }} }</span>
                  @if (item.evidencias.length) {
                    <span class="ev">
                      @for (evidencia of item.evidencias; track $index) {
                        <span class="stat" [class]="item.secao === 'para-corrigir' ? 'bad' : 'none'">{{ evidencia }}</span>
                      }
                    </span>
                  }
                  @if (item.aviso) {
                    <span class="aviso" role="note"><span class="sr-only">Aviso: </span>{{ item.aviso }}</span>
                  }
                  <span class="sr-only">como {{ item.papel }}, {{ haQuanto(item.haMinutos) }}</span>
                </span>
                <span class="pq" aria-hidden="true">como {{ item.papel }}</span>
                <span class="ha" [class.run]="item.haMinutos >= atrasado" aria-hidden="true">{{ haQuanto(item.haMinutos) }}</span>
                <span class="btn g sm" data-testid="acao-do-item" aria-hidden="true">{{ acaoDoItem(item) }}<ng-icon name="lucideChevronRight" size="14" aria-hidden="true" /></span>
              </a>
            </li>
          }
        </ul>
          @if (paginas.total() > 5) {
            <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
          }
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
    item.secao === 'para-corrigir' ? 'bad' : item.tipo === 'excecao-vencendo' ? 'run' : '';
  protected readonly iconeDaSecao = computed(() => ICONE_DA_SECAO[this.idDoTitulo()] ?? 'lucideClock');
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
  /** A lista vem inteira da API; a página é cortada aqui. */
  protected readonly paginas = paginar(computed(() => this.itens()));
}
