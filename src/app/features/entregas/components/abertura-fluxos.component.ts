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
    <div class="box">
      @for (f of fluxos(); track f.projeto.id) {
        <div class="fx" [attr.data-testid]="'fluxo-' + f.projeto.nome">
          <div>
            <div class="pnome">{{ f.projeto.nome }}</div>
            @if (f.projeto.emRollback) {
              <span class="pill bad" [attr.data-testid]="'em-rollback-' + f.projeto.nome" title="A correção precisa ser publicada antes de uma Entrega nova tocar este Projeto">em rollback</span>
            }
            @if (f.projeto.repositorio) {
              <div class="sub2">{{ f.projeto.repositorio === 'api' ? 'API' : 'Front' }}</div>
            }
          </div>
          <div class="fxc" title="Fatias que este Fluxo leva">
            @for (x of f.fatias; track x.codigo) {
              <span class="chip"><span class="mono">{{ x.codigo }}</span></span>
            }
          </div>
          <div class="hoje">em produção<br /><span class="vers">{{ f.projeto.versaoEmProducao ? 'v' + f.projeto.versaoEmProducao : 'sem versão' }}</span></div>
          <div>
            <label class="major">
              <input type="checkbox" [attr.data-testid]="'major-' + f.projeto.nome" [checked]="f.major" (change)="alternarMajor.emit(f.projeto.id)" />
              <span>Esta mudança quebra a compatibilidade com a versão anterior?</span>
            </label>
            <div class="vers" style="margin-top:8px" [attr.data-testid]="'versao-prevista-' + f.projeto.nome">
              {{ f.major ? 'major' : 'minor' }} → v{{ f.versaoPrevista }}
              <small>prevista: o número definitivo só nasce na confirmação em produção</small>
            </div>
          </div>
        </div>
      } @empty {
        <div class="empty"><ng-icon class="i lg" name="lucideLayers" size="20" aria-hidden="true" />Escolha as Fatias para ver os Fluxos</div>
      }
    </div>
    @if (fluxos().length > 1) {
      <div class="ordem" data-testid="ordem" title="Os Fluxos andam e liberam nessa ordem; num rollback, voltam na ordem inversa">
        <ng-icon class="i" name="lucideGitBranch" size="16" aria-hidden="true" />
        <span>Ordem</span>&ngsp;
        @for (f of fluxos(); track f.projeto.id; let ultimo = $last) {
          <span class="cad">{{ f.projeto.nome }}</span>&ngsp;
          @if (!ultimo) {
            <ng-icon class="i" name="lucideArrowRight" size="14" aria-hidden="true" />&ngsp;
          }
        }
        <span class="pill">do cadastro</span>
      </div>
    }
  
  `,
})
export class AberturaFluxosComponent {
  readonly fluxos = input.required<FluxoDaAbertura[]>();
  readonly alternarMajor = output<string>();
}
