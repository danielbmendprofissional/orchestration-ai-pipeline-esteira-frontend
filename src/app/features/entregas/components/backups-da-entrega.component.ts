import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output, computed } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTriangleAlert } from '@ng-icons/lucide';
import type { BackupDaEntrega } from '../backups.tipos';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

/** Backups antes de publicar (X4): só leitura, sem ação de restore. */
@Component({
  selector: 'est-backups-da-entrega',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, NgIcon, PaginacaoComponent],
  providers: [provideIcons({ lucideTriangleAlert })],
  template: `
    <section data-testid="backups" aria-labelledby="t-backups" class="panel">
      <div class="ph"><h2 id="t-backups">Backups antes de publicar</h2></div>
      <p class="txt">O restore é manual e feito pelo MOR: informe a ele o nome do backup.</p>
      @if (erro(); as mensagem) {
        <div data-testid="backups-erro" role="alert" class="mt-3 rounded-md border border-bad-line bg-bad-soft p-3">
          <p class="flex items-center gap-2 text-sm text-bad-fg">
            <ng-icon name="lucideTriangleAlert" size="16" aria-hidden="true" />{{ mensagem }}
          </p>
          <button
            type="button"
            data-testid="backups-tentar-de-novo"
            class="mt-2 inline-flex h-8 items-center rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
            (click)="tentarDeNovo.emit()"
          >Tentar de novo</button>
        </div>
      } @else if (carregando()) {
        <p data-testid="backups-carregando" role="status" class="mt-3 text-sm text-fg-muted">Carregando os backups…</p>
      } @else if (itens(); as lista) {
        @if (lista.length) {
          <ul class="box mt-3">
            @for (b of paginas.visiveis(); track $index) {
              <li data-testid="backup" class="linha flex-wrap">
                <span class="rot mono min-w-0 [overflow-wrap:anywhere]">{{ b.nome }}</span>
                <span class="val">
                  <span><span class="sr-only">Projeto: </span>{{ b.projeto }}</span>
                  <span><span class="sr-only">Versão: </span>{{ b.versao ?? 'sem versão' }}</span>
                  <span><span class="sr-only">Feito em: </span><time class="tabular-nums" [attr.datetime]="b.feitoEm">{{ b.feitoEm | date: 'dd/MM/yyyy HH:mm' }}</time></span>
                </span>
              </li>
            }
          </ul>
          @if (paginas.total() > 5) {
            <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
          }
        } @else {
          <p data-testid="backups-vazio" class="mt-3 text-sm text-fg-2">Nenhum backup registrado para esta Aplicação.</p>
        }
      }
    </section>
  `,
})
export class BackupsDaEntregaComponent {
  readonly itens = input.required<BackupDaEntrega[] | null>();
  readonly carregando = input(false);
  readonly erro = input<string | null>(null);
  readonly tentarDeNovo = output();
  /** A lista vem inteira da API; a página é cortada aqui. */
  protected readonly paginas = paginar(computed(() => this.itens() ?? []));
}
