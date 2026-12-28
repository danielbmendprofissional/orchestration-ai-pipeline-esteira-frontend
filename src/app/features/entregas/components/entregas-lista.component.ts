import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBan, lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoaderCircle, lucideLock, lucidePackage, lucideSkipForward } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { rotuloDaEntrega, rotuloDaVez, type TomDoEstado, focoDoMapa, nomeDaEtapa } from '../entregas.apresentacao';
import { haQuanto, passosDoFluxo } from '../lista-entregas.apresentacao';
import type { EntregaNaLista, GrupoDeEntrega } from '../lista-entregas.tipos';
import { EstadoPillComponent } from './estado-pill.component';

const VAZIO: Record<GrupoDeEntrega, string> = {
  abertas: 'Nenhuma Entrega aberta',
  concluidas: 'Nenhuma Entrega concluída',
  canceladas: 'Nenhuma Entrega cancelada',
  todas: 'Nenhuma Entrega por aqui',
};

const COR_DO_PASSO: Record<TomDoEstado, string> = {
  neutro: 'text-fg-dim',
  azul: 'text-brand-fg',
  ambar: 'text-run-fg',
  verde: 'text-ok-fg',
  vermelho: 'text-bad-fg',
};

const COLUNAS = 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_13rem_10rem_1rem]';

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
  imports: [NgIcon, RouterLink, HlmButtonImports, EstadoPillComponent],
  providers: [provideIcons({ lucideBan, lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoaderCircle, lucideLock, lucidePackage, lucideSkipForward })],
  template: `
    <div class="overflow-hidden rounded-xl border border-line bg-surface-1 shadow-edge">
      @if (carregando()) {
        <p data-testid="carregando" role="status" class="px-5 py-8 text-center text-sm text-fg-muted">Carregando as Entregas…</p>
      } @else if (falhou()) {
        <div role="alert" class="m-4 flex flex-wrap items-center gap-3 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
          <span>Não foi possível carregar as Entregas.</span>
          <button hlmBtn type="button" variant="outline" size="sm" data-testid="tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
        </div>
      } @else if (vazio()) {
        <div data-testid="vazio" class="flex flex-col items-center gap-2 px-5 py-12 text-center text-sm text-fg-muted">
          <ng-icon name="lucidePackage" size="28" aria-hidden="true" />
          <p class="font-semibold text-fg">{{ textoVazio() }}</p>
        </div>
      } @else {
        <div aria-hidden="true" class="hidden gap-x-4 border-b border-line bg-surface-2 px-5 py-2 text-2xs font-semibold text-fg-muted lg:grid" [class]="colunas">
          <span>Entrega</span><span>Projetos e etapas</span><span>Estado</span><span>Vez</span><span></span>
        </div>
        <ul>
          @for (l of linhas(); track l.id) {
            <li class="border-b border-line last:border-b-0">
              <a
                data-testid="entrega"
                class="grid grid-cols-1 items-center gap-x-4 gap-y-2 px-5 py-3 text-sm hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-fg"
                [class]="colunas"
                [routerLink]="['/entregas', l.id]"
              >
                <span class="flex min-w-0 flex-col gap-0.5">
                  <span class="flex flex-wrap items-center gap-2">
                    <span data-testid="nome" class="font-semibold text-fg [overflow-wrap:anywhere]">{{ l.nome }}</span>
                    @if (l.hotfix) {
                      <span data-testid="marca-hotfix" class="inline-flex items-center rounded-full border border-line-strong bg-surface-2 px-2 py-0.5 text-2xs font-semibold text-fg-2">hotfix</span>
                    }
                  </span>
                  <span data-testid="aplicacao" class="text-xs text-fg-muted [overflow-wrap:anywhere]"><span class="sr-only">Aplicação: </span>{{ l.aplicacao }}</span>
                </span>
                <span class="flex min-w-0 flex-col gap-1.5">
                  @for (f of l.fluxos; track f.projeto.id) {
                    <span data-testid="fluxo" class="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span class="min-w-0 basis-52 font-mono text-xs text-fg-2 [overflow-wrap:anywhere]">
                        <span data-testid="projeto">{{ f.projeto.nome }}</span>
                        @if (f.versao) { <span data-testid="versao" class="ml-1.5 text-fg-dim">v{{ f.versao }}</span> }
                      </span>
                      <span class="flex items-center gap-1.5">
                        @for (p of f.passos; track p.etapa) {
                          <span data-testid="etapa" class="inline-flex" [class]="cor[p.tom]" [title]="p.nome + ': ' + p.texto">
                            <ng-icon [name]="p.icone" size="16" aria-hidden="true" [class.motion-safe:animate-spin]="p.gira" />
                            <span class="sr-only">{{ p.nome }}: {{ p.texto }}</span>
                          </span>
                        }
                      </span>
                    </span>
                  }
                </span>
                <span class="flex flex-col items-start gap-1">
                  <span data-testid="estado"><span class="sr-only">Estado: </span><est-estado-pill [rotulo]="l.estado" /></span>
                  @if (l.etapaAtual; as etapa) { <span data-testid="etapa-atual" class="text-2xs text-fg-muted"><span class="sr-only">Etapa: </span>{{ etapa }}</span> }
                </span>
                <span class="flex flex-col text-xs text-fg-muted">
                  <span data-testid="vez"><span class="sr-only">Vez: </span>{{ l.vez }}</span>
                  <span data-testid="quando">{{ l.quando }}</span>
                </span>
                <ng-icon class="hidden text-fg-dim lg:inline-flex" name="lucideChevronRight" size="16" aria-hidden="true" />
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

  protected readonly colunas = COLUNAS;
  protected readonly cor = COR_DO_PASSO;
  protected readonly textoVazio = computed(() => (this.comFiltro() ? 'Nenhuma Entrega com esses filtros' : VAZIO[this.grupo()]));

  protected readonly linhas = computed(() => {
    const agora = new Date();
    return this.itens().map((e) => ({
      id: e.id,
      hotfix: e.tipo === 'hotfix',
      nome: e.nome || e.fatias.join(', '),
      aplicacao: e.aplicacao.nome,
      fluxos: e.fluxos.map((f) => ({ projeto: f.projeto, versao: f.versao, passos: passosDoFluxo(f, e.liberacao) })),
      estado: rotuloDaEntrega(e.estado),
      etapaAtual: etapaAtualDe(e),
      vez: e.vezDe ? rotuloDaVez(e.vezDe) : '—',
      quando: haQuanto(e.atualizadaEm, agora),
    }));
  });
}
