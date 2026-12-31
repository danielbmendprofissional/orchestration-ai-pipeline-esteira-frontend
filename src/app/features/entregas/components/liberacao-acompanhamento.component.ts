import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

/** O flag de uma Fatia num Projeto, como está em produção. */
export interface FlagEmAcompanhamento {
  fatia: string;
  projeto: string;
  ligado: boolean;
  estado: string;
  pipeline: string | null;
}

export function situacaoDoFlag(f: Pick<FlagEmAcompanhamento, 'ligado' | 'estado'>): { texto: string; tom: 'ok' | 'run' | 'bad' | 'none' } {
  if (f.estado === 'falhou') return { texto: f.ligado ? 'Falhou ao ligar' : 'Falhou ao desligar', tom: 'bad' };
  if (f.estado === 'aplicando') return { texto: f.ligado ? 'Ligando' : 'Desligando', tom: 'run' };
  return f.ligado ? { texto: 'Ligado', tom: 'ok' } : { texto: 'Desligado', tom: 'none' };
}

/** Sem pipeline porque a do outro Projeto da mesma Fatia ainda está rodando (ela é a primeira da fila). */
function esperaDe(f: FlagEmAcompanhamento, todos: readonly FlagEmAcompanhamento[]): string | null {
  if (f.estado !== 'aplicando' || f.pipeline) return null;
  const antes = todos.find((o) => o.fatia === f.fatia && o.estado === 'aplicando' && !!o.pipeline);
  return antes ? `Aguardando o ${antes.projeto} para ${f.ligado ? 'ligar' : 'desligar'}` : null;
}

/** Quadro que acompanha a Liberação: a situação e a pipeline de cada Fatia em cada Projeto. */
@Component({
  selector: 'est-liberacao-acompanhamento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PaginacaoComponent, RouterLink],
  template: `
    <section id="acompanhar-liberacao" data-testid="liberacao-acompanhamento" aria-labelledby="t-acompanhar" class="panel" tabindex="-1">
      <div class="ph"><h2 id="t-acompanhar">Flags em produção</h2></div>
      <div class="box overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="text-fg-muted">
            <tr>
              <th scope="col" class="px-4 py-3 font-semibold">Fatia</th>
              <th scope="col" class="px-4 py-3 font-semibold">Projeto</th>
              <th scope="col" class="px-4 py-3 font-semibold">Situação</th>
              <th scope="col" class="px-4 py-3 font-semibold">Pipeline</th>
              <th scope="col" class="px-4 py-3"><span class="sr-only">Painel de Fatias</span></th>
            </tr>
          </thead>
          <tbody>
            @for (l of pag.visiveis(); track l.fatia + l.projeto) {
              <tr data-testid="flag-linha" class="border-t border-line">
                <td class="px-4 py-3 font-mono">{{ l.fatia }}</td>
                <td class="px-4 py-3">{{ l.projeto }}</td>
                <td class="px-4 py-3"><span class="stat {{ l.situacao.tom }}">{{ l.situacao.texto }}</span></td>
                <td class="px-4 py-3">
                  @if (l.pipeline) { <a class="lk" [href]="l.pipeline" target="_blank" rel="noopener noreferrer">ver no GitLab</a> } @else { <span class="text-fg-muted">{{ l.espera ?? 'sem pipeline' }}</span> }
                </td>
                <td class="px-4 py-3 text-right">
                  <a class="btn g sm" data-testid="abrir-fatia" routerLink="/fatias" [queryParams]="{ aplicacao: aplicacaoId(), fatia: l.fatia }" [attr.aria-label]="'Abrir Fatia ' + l.fatia + ' no Painel de Fatias'">Abrir Fatia</a>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (pag.total() > 5) {
        <est-paginacao [pagina]="pag.pagina()" [totalPaginas]="pag.totalPaginas()" [total]="pag.total()" [tamanho]="pag.tamanho()" (irPara)="pag.irPara($event)" (mudarTamanho)="pag.mudarTamanho($event)" />
      }
    </section>
  `,
})
export class LiberacaoAcompanhamentoComponent {
  readonly flags = input.required<FlagEmAcompanhamento[]>();
  readonly aplicacaoId = input.required<string>();
  protected readonly pag = paginar(computed(() => this.flags().map((f) => ({ ...f, situacao: situacaoDoFlag(f), espera: esperaDe(f, this.flags()) }))));
}
