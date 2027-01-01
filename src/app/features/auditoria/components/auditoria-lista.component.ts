import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBot, lucideChevronRight, lucideClock, lucideFlag, lucideGitBranch, lucideLayers, lucideLayoutGrid, lucideListChecks, lucideRocket, lucideShield,
  lucideShieldCheck, lucideUserCheck, lucideUsers,
} from '@ng-icons/lucide';
import type { GrupoDoDia } from '../auditoria.service';
import type { ColunaOrdenavel } from '../auditoria.tipos';
import { OrdenarColuna, sentidoDe, type Ordem } from '../../../shared/ui/ordenar/ordenar';
import { categoriaDe, horaDe, iconeDaOrigem } from '../auditoria.apresentacao';
import { codigoDoObjeto, descricaoDoObjeto, fraseDaAcao, resumoLegivel } from '../auditoria.textos';

/**
 * Linha do tempo da Auditoria, agrupada por dia (DESIGN.md, protótipo). Só `input()`/`output()`. Todo texto vem da API
 * e entra por interpolação. Cada linha é um botão: abre a gaveta do registro.
 */
@Component({
  selector: 'est-auditoria-lista',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, OrdenarColuna],
  providers: [
    provideIcons({
      lucideBot, lucideChevronRight, lucideClock, lucideFlag, lucideGitBranch, lucideLayers, lucideLayoutGrid, lucideListChecks, lucideRocket, lucideShield,
      lucideShieldCheck, lucideUserCheck, lucideUsers,
    }),
  ],
  template: `
    <div class="lista">
      @if (carregando() && !grupos().length) {
        <p role="status" class="vazio">Carregando os registros…</p>
      } @else if (falhou()) {
        <div role="alert" class="faixa bad" style="margin:16px">
          <span>Não foi possível carregar os registros.</span>
          <button type="button" class="btn g sm" data-testid="tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
        </div>
      } @else if (vazio()) {
        <div data-testid="vazio" class="vazio">
          <ng-icon name="lucideClock" size="20" aria-hidden="true" />
          <b class="text-fg">{{ comFiltro() ? 'Nenhum registro com esses filtros' : 'Nenhum registro por aqui' }}</b>
          @if (avisoDeEscopo()) {
            <span>Você só vê as aplicações em que tem papel.</span>
          }
        </div>
      } @else {
        <div class="cab-aud">
          @for (c of colunas; track c.coluna) {
            <span><est-ordenar [rotulo]="c.titulo" [sentido]="sentido(ordem(), c.coluna)" (alternar)="ordenar.emit(c.coluna)">{{ c.titulo }}</est-ordenar></span>
          }
          <span></span>
        </div>
        @for (g of grupos(); track $index) {
          <section [attr.aria-labelledby]="porDia() ? 'dia-' + g.dia : null" [attr.aria-busy]="carregando()">
            @if (porDia()) { <h2 data-testid="dia" [id]="'dia-' + g.dia" class="dia">{{ g.rotulo }}</h2> }
            <ul>
              @for (r of g.registros; track r.id) {
                <li>
                  <button type="button" data-testid="registro" class="ev" (click)="abrir.emit(r.id)">
                    <time class="hora" [attr.datetime]="r.quando">@if (!porDia()) { <span class="block">{{ g.rotulo }}</span> }{{ hora(r.quando) }}</time>
                    <span class="ci" [attr.title]="categoria(r.categoria).rotulo">
                      <ng-icon [name]="categoria(r.categoria).icone" size="14" aria-hidden="true" />
                      <span class="sr-only">{{ categoria(r.categoria).rotulo }}:</span>
                    </span>
                    <span class="quem ator-bot">
                      @if (iconeOrigem(r.quem.origem); as icone) {
                        <ng-icon [name]="icone" size="14" aria-hidden="true" />
                      }<strong>{{ r.quem.nome }}</strong>
                    </span>
                    <span class="corpo">
                      <span class="fr">
                        {{ frase(r.verbo, r.objeto) }}
                        @if (codigo(r.objeto); as cod) {
                          <span class="obj">{{ cod }}</span>
                        }
                        @if (r.autoaprovacao) {
                          <span class="pill run">autoaprovação</span>
                        }
                      </span>
                      <span class="mud">{{ descricao(r.objeto) }}@if (r.resumoMudancas) { · {{ resumo(r.resumoMudancas) }} }</span>
                    </span>
                    <span class="app">{{ r.aplicacao?.nome ?? '—' }}</span>
                    <ng-icon name="lucideChevronRight" size="16" class="seta" aria-hidden="true" />
                  </button>
                </li>
              }
            </ul>
          </section>
        }
      }
    </div>
  `,
})
export class AuditoriaListaComponent {
  readonly grupos = input.required<GrupoDoDia[]>();
  readonly carregando = input(false);
  readonly falhou = input(false);
  readonly vazio = input(false);
  /** Há filtro além do padrão: o vazio fala "com esses filtros". */
  readonly comFiltro = input(false);
  /** Quem não é MOR: o vazio lembra que só as Aplicações com papel aparecem. */
  readonly avisoDeEscopo = input(false);
  readonly ordem = input<Ordem | null>(null);
  readonly ordenar = output<ColunaOrdenavel>();
  readonly abrir = output<string>();
  readonly tentarDeNovo = output<void>();

  protected readonly colunas: { coluna: ColunaOrdenavel; titulo: string }[] = [
    { coluna: 'quando', titulo: 'Quando' }, { coluna: 'categoria', titulo: 'Tipo' }, { coluna: 'quemNome', titulo: 'Quem' },
    { coluna: 'objetoCodigo', titulo: 'O que fez' }, { coluna: 'aplicacaoNome', titulo: 'Aplicação' },
  ];
  /** O agrupamento por dia só faz sentido em ordem de data; nas outras, a data vai na própria linha. */
  protected readonly porDia = computed(() => (this.ordem()?.coluna ?? 'quando') === 'quando');
  protected readonly sentido = sentidoDe;
  protected readonly categoria = categoriaDe;
  protected readonly frase = fraseDaAcao;
  protected readonly codigo = codigoDoObjeto;
  protected readonly descricao = descricaoDoObjeto;
  protected readonly resumo = resumoLegivel;
  protected readonly hora = horaDe;
  protected readonly iconeOrigem = iconeDaOrigem;
}
