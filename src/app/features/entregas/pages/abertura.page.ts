import { PopComponent } from '../../../shared/ui/avisos/pop.component';
import { ChangeDetectionStrategy, Component, ViewEncapsulation, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { Notificador } from '../../../core/notificacao/notificador.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowRight, lucideCheck, lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideFileText, lucideGitBranch, lucideLayers, lucideLayoutGrid, lucideList, lucideLock, lucidePackage, lucideTag, lucideTriangleAlert } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { AberturaConferenciaComponent } from '../components/abertura-conferencia.component';
import { AberturaFatiasComponent } from '../components/abertura-fatias.component';
import { AberturaFluxosComponent } from '../components/abertura-fluxos.component';
import { AvisoDaMainComponent } from '../components/aviso-da-main.component';
import { RollbackDialogoComponent } from '../components/rollback-dialogo.component';
import { AberturaService } from '../abertura.service';
import { versaoPatch } from '../abertura.apresentacao';
import { AberturaDeHotfixService } from '../abertura-hotfix.service';
import type { HotfixPedido } from '../hotfixes-pedidos.tipos';

const NOME_MAXIMO = 80;
const ETAPAS = ['Abertura', 'QA', 'HML', 'PRD', 'Liberação'];
const MOTIVO_DO_HOTFIX = 'Hotfix é aberto pela tela de Entregas, quando a MR chega à main (E3c).';

/** Abrir Entrega (E1a): escolhe as Fatias Prontas, nomeia, marca o tipo da mudança por Fluxo e abre. A API confere tudo de novo. */
import { AvisosDaTela } from '../../../shared/ui/avisos/avisos-da-tela';
import { SinoDeAvisosComponent } from '../../../shared/ui/avisos/sino-de-avisos.component';
@Component({
  selector: 'est-abertura-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/abrir-entrega.css',
  imports: [PopComponent, SinoDeAvisosComponent, RouterLink, NgIcon, HlmButtonImports, AberturaFatiasComponent, AberturaFluxosComponent, AberturaConferenciaComponent, AvisoDaMainComponent, RollbackDialogoComponent],
  providers: [AvisosDaTela, AberturaService, AberturaDeHotfixService, provideIcons({ lucideArrowRight, lucideCheck, lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideFileText, lucideGitBranch, lucideLayers, lucideLayoutGrid, lucideList, lucideLock, lucidePackage, lucideTag, lucideTriangleAlert })],
  template: `
    <section data-testid="abertura-page" class="pg-abrir">
      <div class="crumb"><ng-icon class="i" name="lucideList" size="16" aria-hidden="true" /><a routerLink="/fatias">Painel de Fatias</a> <ng-icon class="i" name="lucideChevronRight" size="16" aria-hidden="true" /> Abrir Entrega</div>
      <div class="head"><div class="titulo-e-sino"><h1>Abrir Entrega</h1><est-sino-de-avisos /></div></div>
      <p class="lead">{{ tipo() === 'hotfix' ? 'Hotfix sobre produção, de um Projeto só. A correção já está na main.' : 'Uma Entrega é de uma Aplicação só. Depois de aberta, a Esteira cria um Fluxo por Projeto tocado e gera o Artefato sobre o último SHA verde da main.' }}</p>

      @if (abertura.carregando() && !abertura.abertura()) {
        <p class="text-fg-muted" data-testid="carregando" role="status">Carregando as Fatias Prontas…</p>
      } @else if (abertura.erro() === 'nao-encontrada') {
        <div data-testid="nao-encontrada">
          <h2 class="text-lg font-semibold text-fg">Aplicação não encontrada ou sem acesso</h2>
          <p class="mt-1 text-fg-muted">O endereço não existe, mudou de lugar ou você não tem papel nesta Aplicação.</p>
          <a routerLink="/fatias" class="mt-3 inline-block text-brand-fg underline underline-offset-4 hover:text-fg">Voltar ao Painel de Fatias</a>
        </div>
      } @else if (abertura.erro() === 'falha') {
        <div data-testid="erro" role="alert" class="rounded-xl border border-bad-line bg-bad-soft p-5">
          <h2 class="flex items-center gap-2 text-lg font-semibold text-bad-fg"><ng-icon name="lucideTriangleAlert" size="18" aria-hidden="true" />Não foi possível carregar a Abertura</h2>
          <p class="mt-1 text-sm text-fg-2">Tente de novo em instantes.</p>
          <button hlmBtn variant="outline" size="sm" type="button" class="mt-3" data-testid="tentar-de-novo" (click)="abertura.tentarDeNovo()">Tentar de novo</button>
        </div>
      } @else if (abertura.abertura()) {
        <div class="pops">
          @if (abertura.aplicacaoId(); as aplicacao) {
            <est-aviso-da-main [aplicacoes]="[aplicacao]" [projetos]="projetosDaEntrega()" />
          }
          @if (abertura.erroDeDominio(); as mensagem) {
            <est-pop chave="erro-da-abertura"><div data-testid="erro-dominio" role="alert" class="faixa bad"><ng-icon class="i" name="lucideTriangleAlert" size="16" aria-hidden="true" /><div><b>Não deu para abrir a Entrega</b><p>{{ mensagem }}</p><p>O formulário continua como estava.</p></div></div></est-pop>
          }
          @for (b of (tipo() === 'normal' ? abertura.bloqueios() : []); track b.codigo + b.mensagem) {
            <est-pop [chave]="'bloqueio|' + b.codigo + b.mensagem"><div data-testid="faixa-bloqueio" class="faixa bad"><ng-icon class="i" name="lucideLock" size="16" aria-hidden="true" /><div><b>Não dá para abrir</b><p>{{ b.mensagem }}</p></div></div></est-pop>
          }
          @for (a of (tipo() === 'normal' ? abertura.avisosSemBloqueio() : []); track a.codigo + a.texto) {
            <est-pop [chave]="'aviso|' + a.codigo + a.texto"><div data-testid="faixa-aviso" class="faixa run"><ng-icon class="i" name="lucideTriangleAlert" size="16" aria-hidden="true" /><div><p>{{ a.texto }}</p></div></div></est-pop>
          }
          @if (tipo() === 'normal' && abertura.ignoradas().length) {
            <est-pop chave="ignoradas"><div data-testid="ignoradas" class="faixa cinza" role="status"><p>{{ abertura.ignoradas().join(', ') }}: não {{ abertura.ignoradas().length > 1 ? 'estão Prontas' : 'está Pronta' }} para Entrega nesta Aplicação e ficou de fora.</p></div></est-pop>
          }
          @if (tipo() === 'hotfix') {
            @for (a of hotfix.avisos(); track a.codigo + a.mensagem) {
              <est-pop [chave]="'hotfix|' + a.codigo + a.mensagem"><div data-testid="hotfix-aviso" role="status" class="faixa run"><ng-icon class="i" name="lucideTriangleAlert" size="16" aria-hidden="true" /><div><p>{{ a.mensagem }}</p></div></div></est-pop>
            }
          }
        </div>

        <section class="panel" aria-labelledby="t-tipo">
          <div class="ph">
            <h2 id="t-tipo"><span aria-hidden="true" class="num" [class.ok]="tipoCompleto()">@if (tipoCompleto()) { <ng-icon class="i" name="lucideCheck" size="14" /> } @else { 1 }</span>Tipo e nome</h2>
            <span class="stat" [class]="tipoCompleto() ? 'ok' : 'none'"><ng-icon class="i" [name]="tipoCompleto() ? 'lucideCircleCheck' : 'lucideCircleDashed'" size="16" aria-hidden="true" />{{ tipoCompleto() ? 'Completo' : 'Pendente' }}</span>
          </div>
          <div class="form2">
            <div class="fld">
              <label for="aplicacao">Aplicação</label>
              <select id="aplicacao" data-testid="aplicacao" class="sel" (change)="trocarAplicacao($any($event.target).value)">
                @for (a of abertura.aplicacoes(); track a.id) {
                  <option [value]="a.id" [selected]="a.id === abertura.aplicacaoId()">{{ a.nome }}</option>
                }
              </select>
            </div>
            @if (tipo() === 'normal') {
              <div class="fld">
                <label for="nome-da-entrega">Nome da Entrega</label>
                <input id="nome-da-entrega" class="inp" data-testid="nome" placeholder="ex.: Cartões e exportação" [attr.maxlength]="nomeMaximo" [value]="abertura.nome()" aria-describedby="nome-dica" (input)="abertura.definirNome($any($event.target).value)" />
                <small id="nome-dica">Em linguagem de produto: é assim que ela aparece na lista, nos avisos e para o aprovador de negócio.</small>
              </div>
            }
          </div>
          <fieldset>
            <legend class="rot-campo">Tipo</legend>
            <div class="tipos">
              <label class="opc">
                <input type="radio" name="tipo" value="normal" data-testid="tipo-normal" [checked]="tipo() === 'normal'" (change)="escolherTipo('normal')" />
                <span><b>Normal</b><span class="desc">Fatias Prontas para Entrega, de qualquer mistura (API, front ou as duas). Passa por todas as etapas.</span><span class="trilha">
                  @for (e of etapas(); track e; let ultima = $last) {
                    <span>{{ e }}</span>
                    @if (!ultima) { <ng-icon class="i" name="lucideChevronRight" size="12" aria-hidden="true" /> }
                  }
                </span></span>
              </label>
              <label class="opc" [class.off]="!comHotfix">
                <input type="radio" name="tipo" value="hotfix" data-testid="tipo-hotfix" [disabled]="!comHotfix" [checked]="tipo() === 'hotfix'" (change)="escolherTipo('hotfix')" [attr.aria-describedby]="comHotfix ? null : 'motivo-hotfix'" />
                <span><b>Hotfix</b><span class="desc">Correção sobre o que está em produção. Um Projeto só, versão PATCH. {{ textoDoHotfix() }}; o Atalho é opcional.</span><span class="trilha">
                  @for (e of etapas(); track e; let ultima = $last) {
                    <span>{{ e }}</span>
                    @if (!ultima) { <ng-icon class="i" name="lucideChevronRight" size="12" aria-hidden="true" /> }
                  }
                </span>
                  @if (!comHotfix) { <span id="motivo-hotfix" data-testid="motivo-hotfix" class="sub2 block">{{ motivoDoHotfix }}</span> }
                </span>
              </label>
            </div>
          </fieldset>
        </section>

        @if (tipo() === 'hotfix') {
          <section data-testid="hotfix-prontos" class="panel" aria-labelledby="t-hotfix">
            <div class="ph"><h2 id="t-hotfix"><span aria-hidden="true" class="num" [class.ok]="!!hotfix.escolhido()">@if (hotfix.escolhido()) { <ng-icon class="i" name="lucideCheck" size="14" /> } @else { 2 }</span>Hotfix pronto para Entrega</h2></div>
            <p class="mb-4 text-sm text-fg-muted">Só aparecem pedidos com a MR <span class="font-mono">hotfix/*</span> já mergeada na <span class="font-mono">main</span>. A Entrega leva um Projeto, sem Fatias.</p>
            @if (hotfix.carregando() && !hotfix.prontos().length) {
              <p data-testid="hotfix-carregando" role="status" class="text-sm text-fg-muted">Carregando os pedidos de hotfix…</p>
            } @else if (hotfix.falhou()) {
              <div data-testid="hotfix-erro-carga" role="alert" class="flex flex-wrap items-center gap-3 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
                <span>Não foi possível carregar os pedidos de hotfix.</span>
                <button hlmBtn type="button" variant="outline" size="sm" data-testid="hotfix-tentar-de-novo" (click)="hotfix.carregar()">Tentar de novo</button>
              </div>
            } @else if (hotfix.vazio()) {
              <p data-testid="hotfix-vazio" class="text-sm text-fg-muted">Nenhum hotfix com a MR na main. <a routerLink="/entregas/pedir-hotfix" class="text-brand-fg underline-offset-4 hover:underline">Peça um na tela Entregas</a>.</p>
            } @else {
              <fieldset class="box">
                <legend class="sr-only">Pedido de hotfix</legend>
                @for (h of hotfix.prontos(); track h.issue) {
                  <label data-testid="hotfix-opcao" class="fx hf" [class.on]="selecionado(h)">
                    <input type="radio" name="hotfix-pedido" [attr.data-testid]="'hotfix-escolher-' + h.issue" [checked]="selecionado(h)" (change)="hotfix.escolher(h.issue)" />
                    <span class="min-w-0">
                      <span class="pnome block">@if (h.projeto) { {{ h.projeto.nome }} · }issue #{{ h.issue }}</span>
                      <b class="sub2 block [overflow-wrap:anywhere]">{{ h.motivo }}</b>
                      <span class="sub2 block">@if (h.mr) { MR !{{ h.mr.iid }} mergeada }@if (h.executor) { · executa: {{ h.executor }} }</span>
                    </span>
                    <span [attr.data-testid]="'hotfix-versao-' + h.issue" class="vers">patch → v{{ versaoDo(h) }}</span>
                  </label>
                }
              </fieldset>
            }
            @if (hotfix.erro(); as mensagem) {
              <p data-testid="hotfix-erro" role="alert" class="mt-3 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
            }
            <p class="mt-3 text-xs text-fg-dim">O hotfix abre mesmo com limpeza pendente ou Fluxo parado no Projeto; a main vermelha continua bloqueando (a API confere).</p>
          </section>
        } @else {
        <section class="panel" aria-labelledby="t-fatias">
          <div class="ph">
            <h2 id="t-fatias"><span aria-hidden="true" class="num" [class.ok]="abertura.fatiasSelecionadas().length > 0">@if (abertura.fatiasSelecionadas().length > 0) { <ng-icon class="i" name="lucideCheck" size="14" /> } @else { 2 }</span>Fatias da Entrega <span class="n" data-testid="qtd-fatias">{{ abertura.fatiasSelecionadas().length }}</span></h2>
            <span class="stat" [class]="abertura.fatiasSelecionadas().length > 0 ? 'ok' : 'none'"><ng-icon class="i" [name]="abertura.fatiasSelecionadas().length > 0 ? 'lucideCircleCheck' : 'lucideCircleDashed'" size="16" aria-hidden="true" />{{ abertura.fatiasSelecionadas().length > 0 ? 'Completo' : 'Pendente' }}</span>
          </div>
          <est-abertura-fatias [fatias]="abertura.fatiasSelecionadas()" [projetos]="abertura.abertura()!.projetos" [travadas]="abertura.travadas()" (remover)="abertura.remover($event)" />
          @if (abertura.disponiveis().length) {
            <div class="acrescentar">
              <label for="acrescentar">Acrescentar outra Fatia Pronta</label>
              <select id="acrescentar" data-testid="acrescentar" class="sel" (change)="acrescentar($any($event.target))">
                <option value="">Escolher…</option>
                @for (f of abertura.disponiveis(); track f.codigo) {
                  <option [value]="f.codigo">{{ f.codigo }} · {{ f.titulo }}</option>
                }
              </select>
            </div>
          }
          <p class="txt" style="margin-top:10px"><a class="lk" routerLink="/fatias">Escolher outras no Painel de Fatias</a></p>
        </section>

        <section class="panel" aria-labelledby="t-fluxos">
          <div class="ph">
            <h2 id="t-fluxos"><span aria-hidden="true" class="num" [class.ok]="abertura.fluxos().length > 0">@if (abertura.fluxos().length > 0) { <ng-icon class="i" name="lucideCheck" size="14" /> } @else { 3 }</span>Fluxos e tipo da mudança</h2>
            <span class="stat" [class]="abertura.fluxos().length > 0 ? 'ok' : 'none'"><ng-icon class="i" [name]="abertura.fluxos().length > 0 ? 'lucideCircleCheck' : 'lucideCircleDashed'" size="16" aria-hidden="true" />{{ abertura.fluxos().length > 0 ? 'Completo' : 'Pendente' }}</span>
          </div>
          <est-abertura-fluxos [fluxos]="abertura.fluxos()" [jaEmProducao]="abertura.jaEmProducao()" (alternarMajor)="abertura.alternarMajor($event)" />
        </section>

        <section id="resumo" class="panel" aria-labelledby="t-resumo" data-testid="resumo">
          <div class="ph"><h2 id="t-resumo"><span class="ib"><ng-icon class="i" name="lucideFileText" size="16" aria-hidden="true" /></span>Resumo</h2></div>
          <dl class="resumo">
            <div class="linha"><dt class="rot"><ng-icon class="i" name="lucideLayoutGrid" size="16" aria-hidden="true" />Aplicação</dt><dd class="val">{{ nomeDaAplicacao() }}</dd></div>
            <div class="linha"><dt class="rot"><ng-icon class="i" name="lucideLayers" size="16" aria-hidden="true" />Entrega</dt><dd class="val">
              @if (abertura.nome().trim(); as nome) { {{ nome }} } @else { <span class="stat none"><ng-icon class="i" name="lucideCircleDashed" size="16" aria-hidden="true" />sem nome</span> }
            </dd></div>
            <div class="linha"><dt class="rot"><ng-icon class="i" name="lucideTag" size="16" aria-hidden="true" />Tipo</dt><dd class="val"><span class="pill">Normal</span></dd></div>
            <div class="linha"><dt class="rot"><ng-icon class="i" name="lucideList" size="16" aria-hidden="true" />Fatias</dt><dd class="val mono">
              @for (f of abertura.fatiasSelecionadas(); track f.codigo; let ultima = $last) { {{ f.codigo }}{{ ultima ? '' : ', ' }} } @empty { <span class="stat none">nenhuma</span> }
            </dd></div>
            <div class="linha"><dt class="rot"><ng-icon class="i" name="lucidePackage" size="16" aria-hidden="true" />Fluxos</dt><dd class="val">
              @for (f of abertura.fluxos(); track f.projeto.id; let ultimo = $last) {
                <span class="pill mono">{{ f.projeto.nome }} · {{ f.major ? 'major' : 'minor' }} → v{{ f.versaoPrevista }}</span>
                @if (!ultimo) { <ng-icon class="i" name="lucideArrowRight" size="14" aria-hidden="true" /> }
              } @empty { <span class="stat none">nenhum</span> }
            </dd></div>
            <div class="linha"><dt class="rot"><ng-icon class="i" name="lucideGitBranch" size="16" aria-hidden="true" />Etapas</dt><dd class="val"><span class="trilha">
                  @for (e of etapas(); track e; let ultima = $last) {
                    <span>{{ e }}</span>
                    @if (!ultima) { <ng-icon class="i" name="lucideChevronRight" size="12" aria-hidden="true" /> }
                  }
                </span></dd></div>
          </dl>
          <est-abertura-conferencia [vaoJunto]="abertura.vaoJunto()" [limpezas]="abertura.limpezas()" [gitlabBase]="abertura.gitlabBase()" />
        </section>
        }

        <est-rollback-dialogo [aberto]="confirmandoRollback()" [projetos]="abertura.rollbacksNoAr()" (voltar)="confirmandoRollback.set(false)" (confirmar)="abrir(true)" />

        <div class="barra-acao">
          <a class="btn g" routerLink="/fatias">Cancelar</a>
          <button
            type="button"
            class="btn p"
            data-testid="abrir"
            [disabled]="tipo() === 'hotfix' ? !hotfix.escolhido() || hotfix.enviando() : abertura.faltas().length > 0 || abertura.enviando() || abertura.carregando()"
            [attr.title]="titulo()"
            (click)="aoClicarEmAbrir()"
          ><ng-icon class="i" name="lucideLayers" size="16" aria-hidden="true" />Abrir Entrega</button>
        </div>
      }
    </section>
  `,
})
export class AberturaPage implements OnInit {
  protected readonly abertura = inject(AberturaService);
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notificador = inject(Notificador);

  protected readonly nomeMaximo = NOME_MAXIMO;
  /** Sem HML em nenhum Projeto da Aplicação, a trilha não o mostra. */
  protected readonly etapas = computed(() => {
    const projetos = this.abertura.abertura()?.projetos ?? [];
    const semHml = projetos.length > 0 && projetos.every((p) => p.temHml === false);
    return semHml ? ETAPAS.filter((e) => e !== 'HML') : ETAPAS;
  });
  protected readonly textoDoHotfix = computed(() => (this.etapas().includes('HML') ? 'QA e HML normais' : 'QA normal'));
  /** Passo 1: a Entrega normal pede nome; o hotfix só o tipo. */
  protected tipoCompleto(): boolean {
    return this.tipo() === 'hotfix' || !!this.abertura.nome().trim();
  }
  protected readonly motivoDoHotfix = MOTIVO_DO_HOTFIX;
  protected readonly hotfix = inject(AberturaDeHotfixService);
  /** Sem `Features:E3c` o radio Hotfix fica desabilitado e a Abertura segue como antes. */
  protected readonly comHotfix = inject(FeatureFlagsService).isEnabled('E3c');
  protected readonly tipo = signal<'normal' | 'hotfix'>('normal');
  private carregouHotfix = false;

  /** Projetos que a Entrega vai tocar; antes de haver algum (e no hotfix), todos. */
  protected readonly projetosDaEntrega = computed(() => {
    const ids = this.tipo() === 'normal' ? this.abertura.fluxos().map((f) => f.projeto.id) : [];
    return ids.length ? ids : null;
  });

  constructor() {
    effect(() => this.hotfix.aplicacaoId.set(this.abertura.aplicacaoId()));
  }

  ngOnInit(): void {
    const consulta = this.rota.snapshot.queryParamMap;
    const fatias = (consulta.get('fatias') ?? '').split(',').map((c) => c.trim()).filter(Boolean);
    void this.abertura.iniciar(consulta.get('aplicacao'), fatias);
    const pedido = consulta.get('hotfix');
    if (this.comHotfix && pedido) {
      this.escolherTipo('hotfix');
      this.hotfix.escolher(pedido);
    }
  }

  protected escolherTipo(tipo: 'normal' | 'hotfix'): void {
    this.tipo.set(tipo);
    if (tipo === 'hotfix' && !this.carregouHotfix) {
      this.carregouHotfix = true;
      void this.hotfix.carregar();
    }
  }

  protected selecionado(h: HotfixPedido): boolean {
    return Number(this.hotfix.escolhido()?.issue) === Number(h.issue);
  }

  /** `patch → X.Y.Z` sobre a versão em produção do Projeto do pedido. */
  protected versaoDo(h: HotfixPedido): string {
    const projeto = this.abertura.abertura()?.projetos.find((p) => p.id === h.projeto?.id);
    return versaoPatch(projeto?.versaoEmProducao ?? null);
  }

  protected nomeDaAplicacao(): string {
    return this.abertura.aplicacoes().find((a) => a.id === this.abertura.aplicacaoId())?.nome ?? '—';
  }

  protected titulo(): string | null {
    if (this.tipo() === 'hotfix') return this.hotfix.escolhido() ? '' : 'Falta: escolher um pedido de hotfix Pronto';
    const faltas = this.abertura.faltas();
    return faltas.length ? `Falta: ${faltas.join('; ')}` : '';
  }

  protected trocarAplicacao(id: string): void {
    void this.abertura.trocarAplicacao(id);
  }

  protected acrescentar(campo: HTMLSelectElement): void {
    if (campo.value) this.abertura.adicionar(campo.value);
    campo.value = '';
  }

  protected readonly confirmandoRollback = signal(false);

  protected aoClicarEmAbrir(): void {
    if (this.tipo() === 'normal' && this.abertura.rollbacksNoAr().length) this.confirmandoRollback.set(true);
    else void this.abrir();
  }

  protected async abrir(rollbackConfirmado = false): Promise<void> {
    this.confirmandoRollback.set(false);
    const id = this.tipo() === 'hotfix' ? await this.hotfix.abrir() : await this.abertura.abrir(rollbackConfirmado);
    if (id) await this.router.navigate(['/entregas', id]);
    else if (this.tipo() === 'normal' && this.abertura.abriuSemId()) {
      this.notificador.aviso('A Entrega foi aberta. Procure por ela na lista de Entregas.');
      await this.router.navigate(['/entregas']);
    }
  }
}
