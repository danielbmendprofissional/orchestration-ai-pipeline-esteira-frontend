import { AvisosDaTela } from '../../../shared/ui/avisos/avisos-da-tela';
import { SinoDeAvisosComponent } from '../../../shared/ui/avisos/sino-de-avisos.component';
import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLayers, lucideLayoutGrid, lucideList, lucidePlus, lucideSearch, lucideTriangleAlert } from '@ng-icons/lucide';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { FiltroAplicacoesComponent } from '../../fatias/components/filtro-aplicacoes.component';
import { HotfixesPedidosComponent, type DecisaoPedida } from '../components/hotfixes-pedidos.component';
import { EntregasListaComponent } from '../components/entregas-lista.component';
import { PainelEntregasComponent } from '../components/painel-entregas.component';
import { mensagemDoErroDeHotfix } from '../hotfixes-pedidos.apresentacao';
import { HotfixesPedidosService } from '../hotfixes-pedidos.service';
import { ListaDeEntregasService } from '../lista-entregas.service';
import type { GrupoDeEntrega } from '../lista-entregas.tipos';
import { CONSULTA_PADRAO, lerConsulta, lerVisao, paraParams, visaoParaParams, type ConsultaDaLista } from '../lista-entregas.url';
import { PainelDeEntregasService } from '../painel-entregas.service';
import type { VisaoDasEntregas } from '../painel-entregas.tipos';

const ABAS: { id: GrupoDeEntrega; rotulo: string }[] = [
  { id: 'abertas', rotulo: 'Abertas' },
  { id: 'concluidas', rotulo: 'Concluídas' },
  { id: 'canceladas', rotulo: 'Canceladas' },
  { id: 'rollback', rotulo: 'Rollback' },
  { id: 'hotfix', rotulo: 'Hotfix' },
  { id: 'todas', rotulo: 'Todas' },
];

const MAXIMO_RECENTES = 5;
const VISOES: { id: VisaoDasEntregas; rotulo: string }[] = [
  { id: 'lista', rotulo: 'Lista' },
  { id: 'painel', rotulo: 'Painel' },
];

/**
 * Lista de Entregas (E1c, `/entregas`): abas com contagem, busca, filtro de Aplicações, páginas e uma linha por Entrega das
 * Aplicações em que a pessoa tem papel. A URL é a fonte: os gestos só navegam, e a mudança da URL é que carrega.
 */
@Component({
  selector: 'est-entregas-lista-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/entregas.css',
  providers: [AvisosDaTela, provideIcons({ lucideLayers, lucideLayoutGrid, lucideList, lucidePlus, lucideSearch, lucideTriangleAlert })],
  imports: [SinoDeAvisosComponent, RouterLink, NgIcon, EntregasListaComponent, HotfixesPedidosComponent, FiltroAplicacoesComponent, PaginacaoComponent, PainelEntregasComponent],
  template: `
    <section data-testid="entregas-page" class="pg-entregas">
      <div class="crumb"><ng-icon class="i" name="lucideLayers" size="16" aria-hidden="true" />Entregas</div>
      <div class="topo">
        <div class="titulo-e-sino"><h1>Entregas</h1><est-sino-de-avisos /></div>
        @if (comPainel) {
          <div role="group" aria-label="Visão das Entregas" class="alterna">
            @for (v of visoes; track v.id) {
              <button type="button" data-testid="visao" [class.on]="visao() === v.id" [attr.aria-pressed]="visao() === v.id" (click)="irParaVisao(v.id)"><ng-icon class="i" [name]="v.id === 'lista' ? 'lucideList' : 'lucideLayoutGrid'" size="16" aria-hidden="true" />{{ v.rotulo }}</button>
            }
          </div>
        }
        @if (comHotfixes) {
          <a class="btn g" data-testid="pedir-hotfix" routerLink="/entregas/pedir-hotfix" title="O hotfix nasce de um pedido: a Esteira cria a issue e a Entrega só abre depois da MR na main"><ng-icon class="i" name="lucideTriangleAlert" size="16" aria-hidden="true" />Pedir hotfix</a>
        }
        @if (comAbertura) {
          <a class="btn" [class]="temPainelDeFatias ? 'g' : 'p'" data-testid="abrir-entrega" routerLink="/entregas/abrir"><ng-icon class="i" name="lucidePlus" size="16" aria-hidden="true" />Abrir Entrega</a>
        }
        @if (temPainelDeFatias) {
          <a class="btn p" data-testid="escolher-fatias" routerLink="/fatias" title="A Entrega nasce da seleção de Fatias Prontas para Entrega"><ng-icon class="i" name="lucideLayers" size="16" aria-hidden="true" />Escolher Fatias</a>
        }
      </div>

      @if (comHotfixes) {
        <est-hotfixes-pedidos
          [itens]="hotfixes.itens()"
          [avisos]="hotfixes.avisos()"
          [carregando]="hotfixes.carregando()"
          [falhou]="hotfixes.falhou()"
          [ocupados]="hotfixes.decidindo()"
          [erro]="erroDeHotfix()"
          (decidir)="decidirHotfix($event)"
          (tentarDeNovo)="hotfixes.carregar()"
        />
      }

      <div role="search" aria-label="Filtros das Entregas" class="filtrobar">
        @if (visao() === 'lista') {
          <label class="campo"><ng-icon class="i" name="lucideSearch" size="16" aria-hidden="true" /><input type="search" aria-label="Buscar Entrega" placeholder="Buscar por nome, Fatia ou versão" [value]="entregas.consulta().busca" (change)="ir({ busca: $any($event.target).value.trim() })" /></label>
        }
        <est-filtro-aplicacoes
          [aplicacoes]="entregas.aplicacoes()"
          [selecionadas]="entregas.consulta().aplicacaoIds"
          [recentes]="recentes()"
          (mudou)="escolherAplicacoes($event)"
        />
        @if (visao() === 'lista') {
          <div role="group" aria-label="Situação da Entrega" class="abas">
            @for (a of abas; track a.id) {
              <button type="button" data-testid="aba" class="f" [class.on]="entregas.grupo() === a.id" [attr.aria-pressed]="entregas.grupo() === a.id" (click)="ir({ grupo: a.id })">
                {{ a.rotulo }}
                @if (entregas.contagens(); as c) { <span class="n">{{ c[a.id] }}</span> }
              </button>
            }
          </div>
        }
        @if (comFiltro()) {
          <button type="button" class="btn g sm" data-testid="limpar-filtros" (click)="ir({ busca: '', aplicacaoIds: [] })">Limpar filtros</button>
        }
        @if (entregas.falhouAplicacoes()) {
          <span role="alert" data-testid="aplicacoes-falhou" class="text-sm text-bad-fg">Não foi possível carregar as Aplicações.</span>
        }
      </div>

      @if (visao() === 'lista') {
        <est-entregas-lista
          [itens]="entregas.itens()"
          [grupo]="entregas.grupo()"
          [carregando]="entregas.carregando()"
          [falhou]="entregas.falhou()"
          [vazio]="entregas.vazio()"
          [comFiltro]="entregas.comFiltro()"
          (tentarDeNovo)="entregas.carregar()"
          [ordem]="entregas.ordem()"
          (ordenar)="entregas.ordenarPor($event)"
        />
        <div class="pagl-w">
          <est-paginacao
            [pagina]="entregas.consulta().pagina"
            [totalPaginas]="entregas.totalPaginas()"
            [total]="entregas.total()"
            [tamanho]="entregas.tamanho()"
            (mudarTamanho)="entregas.mudarTamanho($event)"
            (irPara)="ir({ pagina: $event })"
          />
        </div>
      } @else {
        <est-painel-entregas [estado]="painel.estado()" [dados]="painel.dados()" [filtrado]="comFiltro()" (atualizar)="recarregarPainel()" (tentarDeNovo)="recarregarPainel()" />
      }
    </section>
  
  `,
})
export class EntregasListaPage {
  protected readonly entregas = inject(ListaDeEntregasService);
  private readonly flags = inject(FeatureFlagsService);
  protected readonly hotfixes = inject(HotfixesPedidosService);
  protected readonly painel = inject(PainelDeEntregasService);
  protected readonly temPainelDeFatias = this.flags.isEnabled('P1');
  /** X2: sem a flag não há alternância, e `?visao=painel` cai na Lista. */
  protected readonly comPainel = this.flags.isEnabled('X2');
  /** E1a: o menu não tem "Abrir Entrega"; o botão é daqui. Quem pode abrir em cada Aplicação a tela da Abertura diz (API). */
  protected readonly comAbertura = this.flags.isEnabled('E1a');
  protected readonly visao = signal<VisaoDasEntregas>('lista');
  /** E3c: sem a flag não há pedido de leitura nem bloco. */
  protected readonly comHotfixes = this.flags.isEnabled('E3c');
  /** "Limpar filtros" só conta o que a visão atual usa: o Painel não usa busca. */
  protected readonly comFiltro = computed(() => (this.visao() === 'painel' ? this.entregas.consulta().aplicacaoIds.length > 0 : this.entregas.comFiltro()));
  protected readonly erroDeHotfix = computed(() => {
    const chave = this.hotfixes.erroEm();
    return chave ? { chave, mensagem: mensagemDoErroDeHotfix(this.hotfixes.erroDaDecisao()) } : null;
  });
  /** Rollback e Hotfix seguem as flags de cada um (E6 e E3c). */
  protected readonly abas = ABAS.filter((a) => (a.id !== 'rollback' || this.flags.isEnabled('E6')) && (a.id !== 'hotfix' || this.flags.isEnabled('E3c')));
  protected readonly visoes = VISOES;
  /** Aplicações escolhidas há pouco, só nesta visita (nada no navegador). */
  protected readonly recentes = signal<string[]>([]);

  /** Visão e Aplicações da última carga do Painel; busca e página não recarregam. */
  private chaveDoPainel: string | null = null;
  /** X7: última consulta vista na Lista; o Painel sobrescreve a do serviço com a URL dele, que só tem as Aplicações. */
  private consultaDaLista: ConsultaDaLista | null = null;
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);

  constructor() {
    this.entregas.reiniciar();
    void this.entregas.carregarAplicacoes();
    if (this.comHotfixes) {
      this.hotfixes.reiniciar();
      void this.hotfixes.carregar();
    }
    this.painel.reiniciar();
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const consulta = lerConsulta(params);
      this.visao.set(this.comPainel ? lerVisao(params) : 'lista');
      if (this.visao() === 'painel') {
        // O painel usa só as Aplicações da consulta; a lista não é lida enquanto ele está aberto.
        this.entregas.definir(consulta);
        const chave = JSON.stringify(consulta.aplicacaoIds);
        if (chave !== this.chaveDoPainel) {
          this.chaveDoPainel = chave;
          void this.painel.carregar(consulta.aplicacaoIds);
        }
      } else {
        this.chaveDoPainel = null;
        this.consultaDaLista = consulta;
        void this.entregas.aplicar(consulta);
      }
    });
    // Link antigo ou lista que encolheu: a página além da última vai para a última, sem entrar no histórico.
    effect(() => {
      const ultima = this.entregas.totalPaginas();
      if (ultima > 0 && this.entregas.consulta().pagina > ultima) void this.ir({ pagina: ultima }, true);
    });
  }

  /** Põe a escolha na URL; o que não for pedir página volta à 1. */
  protected ir(mudanca: Partial<ConsultaDaLista>, replaceUrl = false): Promise<boolean> {
    const consulta = { ...this.entregas.consulta(), pagina: 1, ...mudanca };
    if (this.visao() === 'painel') {
      return this.router.navigate([], { relativeTo: this.rota, queryParams: { ...paraParams({ ...CONSULTA_PADRAO, aplicacaoIds: consulta.aplicacaoIds }), ...visaoParaParams('painel') }, replaceUrl });
    }
    return this.router.navigate([], { relativeTo: this.rota, queryParams: { ...paraParams(consulta), ...visaoParaParams(this.visao()) }, replaceUrl });
  }

  protected irParaVisao(visao: VisaoDasEntregas): Promise<boolean> {
    if (visao === this.visao()) return Promise.resolve(true);
    const consulta = visao === 'painel' ? { ...CONSULTA_PADRAO, aplicacaoIds: this.entregas.consulta().aplicacaoIds } : this.consultaAoVoltar();
    return this.router.navigate([], { relativeTo: this.rota, queryParams: { ...paraParams(consulta), ...visaoParaParams(visao) } });
  }

  /** Busca, aba e página de antes do Painel; com outro filtro de Aplicação, o filtro novo na página 1. */
  private consultaAoVoltar(): ConsultaDaLista {
    const atual = this.entregas.consulta();
    const antes = this.consultaDaLista;
    if (!antes) return atual; // o Painel foi aberto direto pela URL
    const mesmoFiltro = [...antes.aplicacaoIds].sort().join() === [...atual.aplicacaoIds].sort().join();
    return { ...antes, aplicacaoIds: atual.aplicacaoIds, pagina: mesmoFiltro ? antes.pagina : 1 };
  }

  protected recarregarPainel(): void {
    void this.painel.carregar(this.entregas.consulta().aplicacaoIds);
  }

  protected decidirHotfix({ hotfix, decisao, texto }: DecisaoPedida): void {
    void this.hotfixes.decidir(hotfix, decisao, texto);
  }

  protected escolherAplicacoes(ids: string[]): void {
    this.recentes.update((atuais) => [...new Set([...ids.filter((id) => !atuais.includes(id)), ...atuais])].slice(0, MAXIMO_RECENTES));
    void this.ir({ aplicacaoIds: ids });
  }
}
