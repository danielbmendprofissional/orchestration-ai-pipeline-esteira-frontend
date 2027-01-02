import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBan, lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoader, lucideLayers, lucideLock, lucideUndo2, lucideSkipForward } from '@ng-icons/lucide';
import { rotuloDaEntrega, rotuloDoFlagEmExecucao, rotuloDaVez, type TomDoEstado, focoDoMapa, nomeDaEtapa } from '../entregas.apresentacao';
import { OrdenarColuna, sentidoDe, type Ordem } from '../../../shared/ui/ordenar/ordenar';
import { haQuanto, passosDoFluxo } from '../lista-entregas.apresentacao';
import type { EntregaNaLista, GrupoDeEntrega } from '../lista-entregas.tipos';

const VAZIO: Record<GrupoDeEntrega, string> = {
  abertas: 'Nenhuma Entrega aberta',
  concluidas: 'Nenhuma Entrega concluída',
  canceladas: 'Nenhuma Entrega cancelada',
  rollback: 'Nenhuma Entrega com rollback',
  hotfix: 'Nenhum hotfix',
  todas: 'Nenhuma Entrega por aqui',
};

const STAT: Record<TomDoEstado, string> = { neutro: 'none', azul: 'run', ambar: 'run', verde: 'ok', vermelho: 'bad' };
const PASSO: Record<TomDoEstado, string> = { neutro: '', azul: 'run', ambar: 'run', verde: 'ok', vermelho: 'bad' };

/** A Etapa em que a Entrega está: a Liberação quando é o que falta; senão a mesma escolha do mapa de etapas. */
function etapaAtualDe(e: EntregaNaLista): string | null {
  if (e.estado === 'publicada-aguardando-liberacao') return 'Liberação';
  const foco = focoDoMapa(e.fluxos.map((f) => ({ id: f.projeto.id, cancelamento: f.cancelado || null, etapas: f.etapas })));
  return foco ? nomeDaEtapa(foco.etapa) : null;
}

/** Linhas da lista de Entregas (E1c), só a visão Lista: cada linha é um link para a Entrega. Só `input()`/`output()`. */
@Component({
  selector: 'est-entregas-lista',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, RouterLink, OrdenarColuna],
  providers: [provideIcons({ lucideBan, lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoader, lucideLayers, lucideLock, lucideUndo2, lucideSkipForward })],
  template: `
    <div class="lista">
      @if (carregando()) {
        <p data-testid="carregando" role="status" class="lista-msg">Carregando as Entregas…</p>
      } @else if (falhou()) {
        <div role="alert" class="faixa bad" style="margin:18px">
          <div><p>Não foi possível carregar as Entregas.</p><button type="button" class="btn g sm" data-testid="tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button></div>
        </div>
      } @else if (vazio()) {
        <div data-testid="vazio" class="lista-msg"><ng-icon class="i lg" name="lucideLayers" size="20" aria-hidden="true" /><p class="nome" style="justify-content:center">{{ textoVazio() }}</p></div>
      } @else {
        <div class="cab"><span><est-ordenar rotulo="Entrega" [sentido]="sentido(ordem(), 'abertaEm')" (alternar)="ordenar.emit('abertaEm')">Entrega</est-ordenar></span><span>Fatias</span><span>Projetos e etapas</span><span>Estado</span><span>Vez</span><span></span></div>
        <ul>
          @for (l of linhas(); track l.id) {
            <li>
              <a data-testid="entrega" class="ent" [routerLink]="['/entregas', l.id]" [title]="l.estado.texto + ' · ' + l.quando">
                <span>
                  <span class="nome">
                    <span class="stat" [class]="statDe[l.estado.tom]" aria-hidden="true"><ng-icon class="i" [name]="l.estado.icone" size="16" [class.spin]="l.estado.gira" /></span>
                    <span data-testid="nome" class="[overflow-wrap:anywhere]">{{ l.nome }}</span>
                    @if (l.hotfix) { <span data-testid="marca-hotfix" class="pill">hotfix</span> }
                  </span>
                  <span data-testid="aplicacao" class="sub2 block"><span class="sr-only">Aplicação: </span>{{ l.aplicacao }}</span>
                </span>
                <span data-testid="fatias" class="fats">
                  <span class="sr-only">Fatias: </span>
                  @for (c of l.fatias; track c) { <span class="chip mono">{{ c }}</span> } @empty { <span class="sub2">—</span> }
                </span>
                <span class="faixas">
                  @for (f of l.fluxos; track f.projeto.id) {
                    <span data-testid="fluxo" class="fx">
                      <span class="proj mono"><span data-testid="projeto">{{ f.projeto.nome }}</span>@if (f.versao) { <span data-testid="versao" class="text-fg-dim">&ngsp;v{{ f.versao }}</span> }</span>
                      <span class="passos">
                        @for (p of f.passos; track p.etapa) {
                          <span data-testid="etapa" class="ps" [class]="passoDe[p.tom]" [title]="p.nome + ': ' + p.texto">
                            <ng-icon class="i" [name]="p.icone" size="15" aria-hidden="true" [class.spin]="p.gira" />
                            <span class="sr-only">{{ p.nome }}: {{ p.texto }}</span>
                          </span>
                        }
                      </span>
                    </span>
                  }
                </span>
                <span class="etapa">
                  <span data-testid="estado"><span class="sr-only">Estado: </span>{{ l.estado.texto }}</span>
                  @if (l.etapaAtual; as etapa) { <span data-testid="etapa-atual" class="sub2 block font-normal"><span class="sr-only">Etapa: </span>{{ etapa }}</span> }
                </span>
                <span class="vez">
                  <span data-testid="vez"><span class="sr-only">Vez: </span>{{ l.vez }}</span>
                  <span data-testid="quando">{{ l.quando }}</span>
                </span>
                <ng-icon class="i" name="lucideChevronRight" size="16" aria-hidden="true" />
              </a>
            </li>
          }
        </ul>
      }
    </div>
  
  `,
})
export class EntregasListaComponent {
  readonly itens = input.required<EntregaNaLista[]>();
  readonly grupo = input.required<GrupoDeEntrega>();
  readonly carregando = input(false);
  readonly falhou = input(false);
  readonly vazio = input(false);
  readonly comFiltro = input(false);
  readonly tentarDeNovo = output<void>();
  readonly ordem = input<Ordem | null>(null);
  readonly ordenar = output<string>();
  protected readonly sentido = sentidoDe;

  protected readonly statDe = STAT;
  protected readonly passoDe = PASSO;
  protected readonly textoVazio = computed(() => (this.comFiltro() ? 'Nenhuma Entrega com esses filtros' : VAZIO[this.grupo()]));

  protected readonly linhas = computed(() => {
    const agora = new Date();
    return this.itens().map((e) => ({
      id: e.id,
      hotfix: e.tipo === 'hotfix',
      nome: e.nome || e.fatias.join(', '),
      aplicacao: e.aplicacao.nome,
      fatias: e.fatias,
      fluxos: e.fluxos.map((f) => ({ projeto: f.projeto, versao: f.versao, passos: passosDoFluxo(f, e.liberacao) })),
      estado: rotuloDoFlagEmExecucao(e.flag) ?? rotuloDaEntrega(e.estado),
      etapaAtual: etapaAtualDe(e),
      vez: e.vezDe ? rotuloDaVez(e.vezDe) : '—',
      quando: haQuanto(e.atualizadaEm, agora),
    }));
  });
}
