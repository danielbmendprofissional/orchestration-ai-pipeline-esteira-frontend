import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLock, lucideMonitor, lucideServer, lucideX } from '@ng-icons/lucide';
import type { FatiaDaAbertura, ProjetoDaAbertura } from '../abertura.tipos';

/** Tabela das Fatias da Entrega (E1a): X tira a com flag; a sem flag vem travada, com cadeado. Texto do GitLab entra só por interpolação. */
@Component({
  selector: 'est-abertura-fatias',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideLock, lucideMonitor, lucideServer, lucideX })],
  template: `
    <div class="overflow-x-auto rounded-xl border border-line bg-surface-1">
      <table class="w-full text-left text-sm" data-testid="fatias-tabela">
        <thead class="border-b border-line text-2xs uppercase tracking-wide text-fg-dim">
          <tr>
            <th scope="col" class="px-4 py-2.5 font-semibold">Fatia</th>
            <th scope="col" class="px-4 py-2.5 font-semibold">Projeto</th>
            <th scope="col" class="px-4 py-2.5 font-semibold">Risco</th>
            <th scope="col" class="px-4 py-2.5"><span class="sr-only">Tirar da Entrega</span></th>
          </tr>
        </thead>
        <tbody>
          @for (f of fatias(); track f.codigo) {
            <tr class="border-b border-line last:border-b-0" [attr.data-testid]="'fatia-' + f.codigo">
              <td class="px-4 py-3">
                <span class="mr-2 font-mono text-xs text-fg-2">{{ f.codigo }}</span>
                <span class="font-semibold text-fg">{{ f.titulo }}</span>
                @if (travada(f)) {
                  <span class="ml-2 inline-flex items-center gap-1 rounded-md border border-line-strong px-1.5 py-px text-2xs text-fg-muted" title="Fatia sem flag: vem marcada e travada. Vira Liberada ao chegar à produção">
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
              <td class="px-4 py-3">
                <span class="inline-flex flex-wrap gap-1.5">
                  @for (p of projetosDe(f); track p.id) {
                    <span class="inline-flex items-center gap-1 rounded-md border border-line px-2 py-px text-xs text-fg-2">
                      <ng-icon [name]="p.repositorio === 'api' ? 'lucideServer' : 'lucideMonitor'" size="12" aria-hidden="true" />{{ p.nome }}
                    </span>
                  }
                </span>
              </td>
              <td class="px-4 py-3 text-fg-2">{{ f.risco ?? '—' }}</td>
              <td class="px-4 py-3 text-right">
                @if (travada(f)) {
                  <span class="inline-flex text-fg-muted" [attr.data-testid]="'travada-' + f.codigo" title="Não dá para tirar uma Fatia sem flag" role="img" [attr.aria-label]="'A ' + f.codigo + ' não pode ser tirada: não tem flag'">
                    <ng-icon name="lucideLock" size="16" aria-hidden="true" />
                  </span>
                } @else {
                  <button
                    type="button"
                    class="inline-flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-surface-3 hover:text-fg focus-visible:shadow-focus focus-visible:outline-none"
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
}
