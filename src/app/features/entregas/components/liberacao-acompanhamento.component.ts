import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

/** O flag de uma Fatia num Projeto, como está em produção. */
import { OrdenarColuna, ordenar } from '../../../shared/ui/ordenar/ordenar';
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
  imports: [OrdenarColuna, PaginacaoComponent, RouterLink],
  template: `
    <div id="acompanhar-liberacao" data-testid="liberacao-acompanhamento" tabindex="-1">
      @if (flags().length) {
        <div class="tb">
          <table aria-label="Flags em produção">
            <thead><tr><th scope="col" [attr.aria-sort]="ordem.aria('fatia')"><est-ordenar [sentido]="ordem.sentido('fatia')" (alternar)="ordem.por('fatia')">Fatia</est-ordenar></th><th scope="col" [attr.aria-sort]="ordem.aria('projeto')"><est-ordenar [sentido]="ordem.sentido('projeto')" (alternar)="ordem.por('projeto')">Projeto</est-ordenar></th><th scope="col" [attr.aria-sort]="ordem.aria('flag')"><est-ordenar [sentido]="ordem.sentido('flag')" (alternar)="ordem.por('flag')">Flag em produção</est-ordenar></th><th scope="col" [attr.aria-sort]="ordem.aria('pipeline')"><est-ordenar [sentido]="ordem.sentido('pipeline')" (alternar)="ordem.por('pipeline')">Pipeline</est-ordenar></th><th scope="col">Ações</th></tr></thead>
            <tbody>
              @for (l of pag.visiveis(); track l.fatia + l.projeto) {
                <tr data-testid="flag-linha">
                  <td data-l="Fatia"><span class="mono">{{ l.fatia }}</span></td>
                  <td data-l="Projeto">{{ l.projeto }}</td>
                  <td data-l="Flag em produção"><span class="stat {{ l.situacao.tom }}">{{ l.situacao.texto }}</span></td>
                  <td data-l="Pipeline">
                    @if (l.pipeline) { <a class="link-aud" style="margin:0" [href]="l.pipeline" target="_blank" rel="noopener noreferrer">Abrir no GitLab<span class="sr-only"> (abre em nova aba)</span></a> } @else { <span class="text-fg-muted">{{ l.espera ?? 'sem pipeline' }}</span> }
                  </td>
                  <td data-l="Ações">
                    <span class="acoes-l">
                      <a class="btn g sm" data-testid="abrir-fatia" routerLink="/fatias" [queryParams]="{ aplicacao: aplicacaoId(), fatia: l.fatia }" [attr.aria-label]="'Abrir Fatia ' + l.fatia + ' no Painel de Fatias'">Abrir Fatia</a>
                      @if (l.estado === 'aplicando') {
                        <button type="button" data-testid="desligar-flag" class="btn d sm" disabled title="Aguarde a pipeline terminar." [attr.aria-label]="'Desligar o flag da Fatia ' + l.fatia">Desligar o flag</button>
                      } @else if (l.ligado && desligaveis().includes(l.fatia)) {
                        <button type="button" data-testid="desligar-flag" class="btn d sm" [attr.aria-label]="'Desligar o flag da Fatia ' + l.fatia" (click)="desligar.emit(l.fatia)">Desligar o flag</button>
                      }
                    </span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <est-paginacao [pagina]="pag.pagina()" [totalPaginas]="pag.totalPaginas()" [total]="pag.total()" [tamanho]="pag.tamanho()" (irPara)="pag.irPara($event)" (mudarTamanho)="pag.mudarTamanho($event)" />
      } @else {
        <p class="txt">Nada desta Entrega está em produção ainda.</p>
      }
    </div>
  `,
})
export class LiberacaoAcompanhamentoComponent {
  readonly flags = input.required<FlagEmAcompanhamento[]>();
  readonly aplicacaoId = input.required<string>();
  readonly desligaveis = input<readonly string[]>([]);
  /** Código da Fatia: a página abre a confirmação, que mostra os Projetos. */
  readonly desligar = output<string>();
  protected readonly ordem = ordenar(
    computed(() => this.flags().map((f) => ({ ...f, situacao: situacaoDoFlag(f), espera: esperaDe(f, this.flags()) }))),
    { fatia: (f) => f.fatia, projeto: (f) => f.projeto, flag: (f) => f.situacao.texto, pipeline: (f) => f.pipeline },
    { coluna: 'fatia', sentido: 'desc' },
  );
  protected readonly pag = paginar(this.ordem.linhas);
}
