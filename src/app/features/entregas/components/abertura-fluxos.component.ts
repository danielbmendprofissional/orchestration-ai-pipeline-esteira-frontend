import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowRight, lucideGitBranch, lucideLayers } from '@ng-icons/lucide';
import type { FluxoDaAbertura } from '../abertura.tipos';

/** Um Fluxo por Projeto tocado: Fatias que ele leva, versão em produção, tipo da mudança (minor por padrão) e versão prevista (ADR-0023). */
@Component({
  selector: 'est-abertura-fluxos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideArrowRight, lucideGitBranch, lucideLayers })],
  template: `
    <div class="rounded-xl border border-line bg-surface-1">
      @for (f of fluxos(); track f.projeto.id) {
        <div class="grid items-center gap-4 border-b border-line p-4 last:border-b-0 md:grid-cols-[minmax(180px,1.1fr)_minmax(160px,1fr)_130px_minmax(250px,1.3fr)]" [attr.data-testid]="'fluxo-' + f.projeto.nome">
          <div>
            <div class="font-mono text-sm font-semibold text-fg">{{ f.projeto.nome }}</div>
            @if (f.projeto.emRollback) {
              <span class="mt-1 inline-flex items-center rounded-md border border-bad-line bg-bad-soft px-1.5 py-px text-2xs text-bad-fg" [attr.data-testid]="'em-rollback-' + f.projeto.nome" title="A correção precisa ser publicada antes de uma Entrega nova tocar este Projeto">em rollback</span>
            }
            @if (f.projeto.repositorio) {
              <div class="mt-0.5 text-xs text-fg-dim">{{ f.projeto.repositorio === 'api' ? 'API' : 'Front' }}</div>
            }
          </div>
          <div class="flex flex-wrap gap-1" title="Fatias que este Fluxo leva">
            @for (x of f.fatias; track x.codigo) {
              <span class="rounded-md border border-line px-2 py-0.5 font-mono text-xs text-fg-2">{{ x.codigo }}</span>
            }
          </div>
          <div class="text-xs text-fg-muted">
            em produção<br />
            <span class="font-mono text-sm text-fg-2">{{ f.projeto.versaoEmProducao ? 'v' + f.projeto.versaoEmProducao : 'sem versão' }}</span>
          </div>
          <div>
            <label class="flex cursor-pointer items-start gap-2 text-xs text-fg-2">
              <input type="checkbox" class="mt-0.5 size-4 shrink-0 accent-brand" [attr.data-testid]="'major-' + f.projeto.nome" [checked]="f.major" (change)="alternarMajor.emit(f.projeto.id)" />
              <span>Esta mudança quebra a compatibilidade com a versão anterior?</span>
            </label>
            <div class="mt-2 font-mono text-sm text-fg" [attr.data-testid]="'versao-prevista-' + f.projeto.nome">
              {{ f.major ? 'major' : 'minor' }} → v{{ f.versaoPrevista }}
              <small class="mt-0.5 block font-sans text-xs text-fg-dim">prevista: o número definitivo só nasce na confirmação em produção</small>
            </div>
          </div>
        </div>
      } @empty {
        <div class="flex items-center gap-2 p-5 text-sm text-fg-muted"><ng-icon name="lucideLayers" size="16" aria-hidden="true" />Escolha as Fatias para ver os Fluxos</div>
      }
    </div>
    @if (fluxos().length > 1) {
      <div class="mt-3 flex flex-wrap items-center gap-2.5 px-1 text-sm text-fg-muted" data-testid="ordem" title="Os Fluxos andam e liberam nessa ordem; num rollback, voltam na ordem inversa">
        <ng-icon name="lucideGitBranch" size="16" aria-hidden="true" />
        <span>Ordem</span>&ngsp;
        @for (f of fluxos(); track f.projeto.id; let ultimo = $last) {
          <span class="font-mono text-fg-2">{{ f.projeto.nome }}</span>&ngsp;
          @if (!ultimo) {
            <ng-icon name="lucideArrowRight" size="14" aria-hidden="true" />&ngsp;
          }
        }
        <span class="rounded-md border border-line px-2 py-px text-2xs">do cadastro</span>
      </div>
    }
  `,
})
export class AberturaFluxosComponent {
  readonly fluxos = input.required<FluxoDaAbertura[]>();
  readonly alternarMajor = output<string>();
}
