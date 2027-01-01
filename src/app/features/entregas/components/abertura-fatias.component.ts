import { ChangeDetectionStrategy, Component, input, output, computed } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLock, lucideMonitor, lucideServer, lucideX } from '@ng-icons/lucide';
import type { FatiaDaAbertura, ProjetoDaAbertura } from '../abertura.tipos';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

/** Tabela das Fatias da Entrega (E1a): X tira a com flag; a sem flag vem travada, com cadeado. Texto do GitLab entra só por interpolação. */
import { OrdenarColuna, ordenar } from '../../../shared/ui/ordenar/ordenar';
@Component({
  selector: 'est-abertura-fatias',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrdenarColuna, NgIcon, PaginacaoComponent],
  providers: [provideIcons({ lucideLock, lucideMonitor, lucideServer, lucideX })],
  template: `
    <div class="box tw">
      <table data-testid="fatias-tabela">
        <thead>
          <tr>
            <th scope="col" [attr.aria-sort]="ordem.aria('fatia')"><est-ordenar [sentido]="ordem.sentido('fatia')" (alternar)="ordem.por('fatia')">Fatia</est-ordenar></th>
            <th scope="col" [attr.aria-sort]="ordem.aria('projeto')"><est-ordenar [sentido]="ordem.sentido('projeto')" (alternar)="ordem.por('projeto')">Projeto</est-ordenar></th>
            <th scope="col" [attr.aria-sort]="ordem.aria('risco')"><est-ordenar [sentido]="ordem.sentido('risco')" (alternar)="ordem.por('risco')">Risco</est-ordenar></th>
            <th scope="col"><span class="sr-only">Tirar da Entrega</span></th>
          </tr>
        </thead>
        <tbody>
          @for (f of paginas.visiveis(); track f.codigo) {
            <tr [attr.data-testid]="'fatia-' + f.codigo">
              <td>
                <span class="cod">{{ f.codigo }}</span>
                <span class="tt">{{ f.titulo }}</span>
                @if (travada(f)) {
                  <span class="tag" title="Fatia sem flag: vem marcada e travada. Vira Liberada ao chegar à produção">
                    <ng-icon name="lucideLock" size="12" aria-hidden="true" />sem flag · travada
                  </span>
                }
                @if (f.aLimpar) {
                  <span class="ml-2 inline-flex items-center rounded-md border border-bad-line bg-bad-soft px-1.5 py-px text-2xs text-bad-fg" [attr.data-testid]="'a-limpar-' + f.codigo" title="Cancelada com destino reverter: a limpeza ainda não terminou">a limpar</span>
                }
                @if (f.emEntrega) {
                  <span class="ml-2 inline-flex items-center rounded-md border border-bad-line bg-bad-soft px-1.5 py-px text-2xs text-bad-fg">já está numa Entrega aberta</span>
                }
              </td>
              <td>
                <span class="proj">
                  @for (p of projetosDe(f); track p.id) {
                    <span class="chip">
                      <ng-icon [name]="p.repositorio === 'api' ? 'lucideServer' : 'lucideMonitor'" size="12" aria-hidden="true" />{{ p.nome }}
                    </span>
                  }
                </span>
              </td>
              <td>{{ f.risco ?? '—' }}</td>
              <td class="dir">
                @if (travada(f)) {
                  <span class="inline-flex text-fg-muted" [attr.data-testid]="'travada-' + f.codigo" title="Não dá para tirar uma Fatia sem flag" role="img" [attr.aria-label]="'A ' + f.codigo + ' não pode ser tirada: não tem flag'">
                    <ng-icon name="lucideLock" size="16" aria-hidden="true" />
                  </span>
                } @else {
                  <button
                    type="button"
                    class="rm"
                    [attr.data-testid]="'remover-' + f.codigo"
                    title="Tirar da Entrega"
                    [attr.aria-label]="'Tirar ' + f.codigo + ' da Entrega'"
                    (click)="remover.emit(f.codigo)"
                  ><ng-icon name="lucideX" size="16" aria-hidden="true" /></button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="px-4 py-6 text-center text-fg-muted" data-testid="sem-fatias">Nenhuma Fatia. Volte ao Painel de Fatias e marque as que vão nesta Entrega.</td></tr>
          }
        </tbody>
      </table>
      @if (paginas.total() > 5) {
        <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
      }
    </div>
  `,
})
export class AberturaFatiasComponent {
  readonly fatias = input.required<FatiaDaAbertura[]>();
  readonly projetos = input.required<ProjetoDaAbertura[]>();
  /** Códigos travados pela seleção atual (só as sem flag dos Projetos tocados); quem decide é o serviço. */
  readonly travadas = input<string[]>([]);
  readonly remover = output<string>();

  protected travada(f: FatiaDaAbertura): boolean {
    return this.travadas().includes(f.codigo);
  }

  protected projetosDe(f: FatiaDaAbertura): ProjetoDaAbertura[] {
    return this.projetos().filter((p) => f.projetos.includes(p.id));
  }
  /** A lista vem inteira da API; a página é cortada aqui. */
  protected readonly ordem = ordenar(
    computed(() => this.fatias()),
    { fatia: (f) => f.codigo, projeto: (f) => f.projetos.join(' '), risco: (f) => f.risco },
    { coluna: 'fatia', sentido: 'desc' },
  );
  protected readonly paginas = paginar(this.ordem.linhas);
}
