import { ChangeDetectionStrategy, Component, OnInit, effect, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { Notificador } from '../../../core/notificacao/notificador.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowRight, lucideCheck, lucideCircleDashed, lucideLayers, lucideLock, lucideTriangleAlert } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { AberturaConferenciaComponent } from '../components/abertura-conferencia.component';
import { AberturaFatiasComponent } from '../components/abertura-fatias.component';
import { AberturaFluxosComponent } from '../components/abertura-fluxos.component';
import { AberturaService } from '../abertura.service';
import { versaoPatch } from '../abertura.apresentacao';
import { AberturaDeHotfixService } from '../abertura-hotfix.service';
import type { HotfixPedido } from '../hotfixes-pedidos.tipos';

const NOME_MAXIMO = 80;
const ETAPAS = ['Abertura', 'QA', 'HML', 'PRD', 'Liberação'];
const MOTIVO_DO_HOTFIX = 'Hotfix é aberto pela tela de Entregas, quando a MR chega à main (E3c).';

/** Abrir Entrega (E1a): escolhe as Fatias Prontas, nomeia, marca o tipo da mudança por Fluxo e abre. A API confere tudo de novo. */
@Component({
  selector: 'est-abertura-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgIcon, HlmButtonImports, HlmInputImports, HlmLabelImports, AberturaFatiasComponent, AberturaFluxosComponent, AberturaConferenciaComponent],
  providers: [AberturaService, AberturaDeHotfixService, provideIcons({ lucideArrowRight, lucideCheck, lucideCircleDashed, lucideLayers, lucideLock, lucideTriangleAlert })],
  template: `
    <section data-testid="abertura-page" class="mx-auto flex max-w-[1180px] flex-col gap-5">
      <header>
        <h1 class="text-3xl font-semibold tracking-tight text-fg">Abrir Entrega</h1>
        <p class="mt-1 text-sm text-fg-muted">Uma Entrega é de uma Aplicação só. Depois de aberta, a Esteira cria um Fluxo por Projeto tocado e gera o Artefato sobre o último SHA verde da main.</p>
      </header>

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
        @if (abertura.erroDeDominio(); as mensagem) {
          <div data-testid="erro-dominio" role="alert" class="flex items-start gap-3 rounded-xl border border-bad-line bg-bad-soft p-4">
            <ng-icon name="lucideTriangleAlert" size="18" class="mt-0.5 shrink-0 text-bad-fg" aria-hidden="true" />
            <div>
              <p class="font-semibold text-bad-fg">Não deu para abrir a Entrega</p>
              <p class="mt-0.5 text-sm text-fg-2">{{ mensagem }}</p>
              <p class="mt-1 text-xs text-fg-muted">O formulário continua como estava.</p>
            </div>
          </div>
        }
        @for (b of (tipo() === 'normal' ? abertura.bloqueios() : []); track b.codigo + b.mensagem) {
          <div data-testid="faixa-bloqueio" class="flex items-start gap-3 rounded-xl border border-bad-line bg-bad-soft p-4">
            <ng-icon name="lucideLock" size="18" class="mt-0.5 shrink-0 text-bad-fg" aria-hidden="true" />
            <div>
              <p class="font-semibold text-bad-fg">Não dá para abrir</p>
              <p class="mt-0.5 text-sm text-fg-2">{{ b.mensagem }}</p>
            </div>
          </div>
        }
        @for (a of (tipo() === 'normal' ? abertura.avisosSemBloqueio() : []); track a.codigo + a.texto) {
          <div data-testid="faixa-aviso" class="flex items-start gap-3 rounded-xl border border-run-line bg-run-soft p-4">
            <ng-icon name="lucideTriangleAlert" size="18" class="mt-0.5 shrink-0 text-run-fg" aria-hidden="true" />
            <p class="text-sm text-fg-2">{{ a.texto }}</p>
          </div>
        }
        @if (tipo() === 'normal' && abertura.ignoradas().length) {
          <p data-testid="ignoradas" class="text-sm text-fg-muted" role="status">
            {{ abertura.ignoradas().join(', ') }}: não {{ abertura.ignoradas().length > 1 ? 'estão Prontas' : 'está Pronta' }} para Entrega nesta Aplicação e ficou de fora.
          </p>
        }

        <section class="rounded-xl border border-line bg-surface-1 p-5" aria-labelledby="t-tipo">
          <div class="mb-4 flex items-center gap-3">
            <span aria-hidden="true" class="inline-flex size-7 shrink-0 items-center justify-center rounded-md border text-2xs font-semibold" [class]="tipoCompleto() ? 'border-ok-line bg-ok-soft text-ok-fg' : 'border-line-strong bg-surface-2 text-fg-2'">@if (tipoCompleto()) { <ng-icon name="lucideCheck" size="14" /> } @else { 1 }</span>
            <h2 id="t-tipo" class="text-lg font-semibold text-fg">Tipo e nome</h2>
            <span class="ml-auto inline-flex items-center gap-1.5 text-2xs font-semibold" [class]="tipoCompleto() ? 'text-ok-fg' : 'text-fg-muted'">{{ tipoCompleto() ? 'Completo' : 'Pendente' }}</span>
          </div>
          <div class="mb-5 grid gap-4 md:grid-cols-[minmax(220px,300px)_minmax(260px,1fr)]">
            <div class="flex flex-col gap-1.5">
              <label hlmLabel for="aplicacao">Aplicação</label>
              <select
                id="aplicacao"
                data-testid="aplicacao"
                class="h-9 rounded-md border border-line-strong bg-surface-2 px-3 text-sm text-fg focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                (change)="trocarAplicacao($any($event.target).value)"
              >
                @for (a of abertura.aplicacoes(); track a.id) {
                  <option [value]="a.id" [selected]="a.id === abertura.aplicacaoId()">{{ a.nome }}</option>
                }
              </select>
            </div>
            @if (tipo() === 'normal') {
            <div class="flex flex-col gap-1.5">
              <label hlmLabel for="nome-da-entrega">Nome da Entrega</label>
              <input
                hlmInput
                id="nome-da-entrega"
                data-testid="nome"
                placeholder="ex.: Cartões e exportação"
                [attr.maxlength]="nomeMaximo"
                [value]="abertura.nome()"
                aria-describedby="nome-dica"
                (input)="abertura.definirNome($any($event.target).value)"
              />
              <p id="nome-dica" class="text-xs text-fg-dim">Em linguagem de produto: é assim que ela aparece na lista, nos avisos e para o aprovador de negócio.</p>
            </div>
            }
          </div>
          <fieldset class="grid gap-3 md:grid-cols-2">
            <legend class="mb-2 text-sm font-semibold text-fg-2">Tipo</legend>
            <label class="flex cursor-pointer gap-3 rounded-lg border border-brand bg-brand-soft p-4">
              <input type="radio" name="tipo" value="normal" data-testid="tipo-normal" [checked]="tipo() === 'normal'" (change)="escolherTipo('normal')" class="mt-0.5 size-4 accent-brand" />
              <span>
                <b class="text-fg">Normal</b>
                <span class="mt-0.5 block text-sm text-fg-muted">Fatias Prontas para Entrega, de qualquer mistura (API, front ou as duas). Passa por todas as etapas.</span>
                <span class="mt-2 flex flex-wrap items-center gap-1 text-2xs text-fg-2">
                  @for (e of etapas; track e; let ultima = $last) {
                    <span class="rounded-md border border-line bg-surface-2 px-2 py-0.5">{{ e }}</span>
                    @if (!ultima) { <ng-icon name="lucideArrowRight" size="12" class="text-fg-dim" aria-hidden="true" /> }
                  }
                </span>
              </span>
            </label>
            <label class="flex gap-3 rounded-lg border p-4" [class]="comHotfix ? 'cursor-pointer border-line' : 'border-line opacity-70'" [class.border-brand]="tipo() === 'hotfix'" [class.bg-brand-soft]="tipo() === 'hotfix'">
              <input type="radio" name="tipo" value="hotfix" data-testid="tipo-hotfix" [disabled]="!comHotfix" [checked]="tipo() === 'hotfix'" (change)="escolherTipo('hotfix')" [attr.aria-describedby]="comHotfix ? null : 'motivo-hotfix'" class="mt-0.5 size-4 accent-brand" />
              <span>
                <b class="text-fg">Hotfix</b>
                <span class="mt-0.5 block text-sm text-fg-muted">Correção sobre o que está em produção. Um Projeto só, versão PATCH. QA e HML normais; o Atalho é opcional.</span>
                <span class="mt-2 flex flex-wrap items-center gap-1 text-2xs text-fg-2">
                  @for (e of etapas; track e; let ultima = $last) {
                    <span class="rounded-md border border-line bg-surface-2 px-2 py-0.5">{{ e }}</span>
                    @if (!ultima) { <ng-icon name="lucideArrowRight" size="12" class="text-fg-dim" aria-hidden="true" /> }
                  }
                </span>
                @if (!comHotfix) { <span id="motivo-hotfix" data-testid="motivo-hotfix" class="mt-1 block text-xs text-fg-dim">{{ motivoDoHotfix }}</span> }
              </span>
            </label>
          </fieldset>
        </section>

        @if (tipo() === 'hotfix') {
          <section data-testid="hotfix-prontos" class="rounded-xl border border-line bg-surface-1 p-5" aria-labelledby="t-hotfix">
            <h2 id="t-hotfix" class="mb-1 text-lg font-semibold text-fg">Hotfix pronto para Entrega</h2>
            <p class="mb-4 text-sm text-fg-muted">Só aparecem pedidos com a MR <span class="font-mono">hotfix/*</span> já mergeada na <span class="font-mono">main</span>. A Entrega leva um Projeto, sem Fatias.</p>
            @for (a of hotfix.avisos(); track a.codigo + a.mensagem) {
              <p data-testid="hotfix-aviso" role="status" class="mb-3 flex items-start gap-2 rounded-lg border border-run-line bg-run-soft px-3.5 py-2.5 text-sm text-fg-2">
                <ng-icon name="lucideTriangleAlert" size="16" class="mt-0.5 shrink-0 text-run-fg" aria-hidden="true" />{{ a.mensagem }}
              </p>
            }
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
              <fieldset class="flex flex-col gap-2">
                <legend class="sr-only">Pedido de hotfix</legend>
                @for (h of hotfix.prontos(); track h.issue) {
                  <label data-testid="hotfix-opcao" class="flex cursor-pointer items-start gap-3 rounded-lg border p-3" [class]="selecionado(h) ? 'border-brand bg-brand-soft' : 'border-line'">
                    <input type="radio" name="hotfix-pedido" class="mt-1 size-4 accent-brand" [attr.data-testid]="'hotfix-escolher-' + h.issue" [checked]="selecionado(h)" (change)="hotfix.escolher(h.issue)" />
                    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b class="text-fg [overflow-wrap:anywhere]">{{ h.motivo }}</b>
                      <span class="text-xs text-fg-muted">
                        @if (h.projeto) { <span class="font-mono">{{ h.projeto.nome }}</span> · }
                        issue #{{ h.issue }}@if (h.mr) { · MR !{{ h.mr.iid }} mergeada }
                        @if (h.executor) { · executa: {{ h.executor }} }
                      </span>
                    </span>
                    <span [attr.data-testid]="'hotfix-versao-' + h.issue" class="shrink-0 rounded-md border border-line px-2 py-0.5 font-mono text-xs text-fg">patch → v{{ versaoDo(h) }}</span>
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
        <section class="rounded-xl border border-line bg-surface-1 p-5" aria-labelledby="t-fatias">
          <div class="mb-4 flex items-center gap-3">
            <span aria-hidden="true" class="inline-flex size-7 shrink-0 items-center justify-center rounded-md border text-2xs font-semibold" [class]="abertura.fatiasSelecionadas().length > 0 ? 'border-ok-line bg-ok-soft text-ok-fg' : 'border-line-strong bg-surface-2 text-fg-2'">@if (abertura.fatiasSelecionadas().length > 0) { <ng-icon name="lucideCheck" size="14" /> } @else { 2 }</span>
            <h2 id="t-fatias" class="text-lg font-semibold text-fg">Fatias da Entrega <span class="ml-1 rounded-md border border-line px-1.5 text-2xs font-normal text-fg-muted" data-testid="qtd-fatias">{{ abertura.fatiasSelecionadas().length }}</span></h2>
            <span class="ml-auto inline-flex items-center gap-1.5 text-2xs font-semibold" [class]="abertura.fatiasSelecionadas().length > 0 ? 'text-ok-fg' : 'text-fg-muted'">{{ abertura.fatiasSelecionadas().length > 0 ? 'Completo' : 'Pendente' }}</span>
          </div>
          <est-abertura-fatias [fatias]="abertura.fatiasSelecionadas()" [projetos]="abertura.abertura()!.projetos" [travadas]="abertura.travadas()" (remover)="abertura.remover($event)" />
          @if (abertura.disponiveis().length) {
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <label hlmLabel for="acrescentar">Acrescentar outra Fatia Pronta</label>
              <select
                id="acrescentar"
                data-testid="acrescentar"
                class="h-9 rounded-md border border-line-strong bg-surface-2 px-3 text-sm text-fg focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                (change)="acrescentar($any($event.target))"
              >
                <option value="">Escolher…</option>
                @for (f of abertura.disponiveis(); track f.codigo) {
                  <option [value]="f.codigo">{{ f.codigo }} · {{ f.titulo }}</option>
                }
              </select>
            </div>
          }
          <p class="mt-3 text-sm"><a routerLink="/fatias" class="text-brand-fg underline-offset-4 hover:underline">Escolher outras no Painel de Fatias</a></p>
        </section>

        <section class="rounded-xl border border-line bg-surface-1 p-5" aria-labelledby="t-fluxos">
          <div class="mb-4 flex items-center gap-3">
            <span aria-hidden="true" class="inline-flex size-7 shrink-0 items-center justify-center rounded-md border text-2xs font-semibold" [class]="abertura.fluxos().length > 0 ? 'border-ok-line bg-ok-soft text-ok-fg' : 'border-line-strong bg-surface-2 text-fg-2'">@if (abertura.fluxos().length > 0) { <ng-icon name="lucideCheck" size="14" /> } @else { 3 }</span>
            <h2 id="t-fluxos" class="text-lg font-semibold text-fg">Fluxos e tipo da mudança</h2>
            <span class="ml-auto inline-flex items-center gap-1.5 text-2xs font-semibold" [class]="abertura.fluxos().length > 0 ? 'text-ok-fg' : 'text-fg-muted'">{{ abertura.fluxos().length > 0 ? 'Completo' : 'Pendente' }}</span>
          </div>
          <est-abertura-fluxos [fluxos]="abertura.fluxos()" (alternarMajor)="abertura.alternarMajor($event)" />
          @if (abertura.fluxos().length > 1) {
            <p data-testid="ordem-dos-fluxos" class="mt-3 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
              Ordem
              @for (f of abertura.fluxos(); track f.projeto.id; let ultimo = $last) {
                <span class="font-mono text-fg">{{ f.projeto.nome }}</span>
                @if (!ultimo) { <ng-icon name="lucideArrowRight" size="14" aria-hidden="true" /> }
              }
            </p>
          }
        </section>

        <section class="rounded-xl border border-line bg-surface-1 p-5" aria-labelledby="t-resumo" data-testid="resumo">
          <h2 id="t-resumo" class="mb-3 text-lg font-semibold text-fg">Resumo</h2>
          <dl class="divide-y divide-line text-sm">
            <div class="flex min-h-12 items-center gap-4 py-2"><dt class="w-28 shrink-0 text-fg-muted">Aplicação</dt><dd class="text-fg">{{ nomeDaAplicacao() }}</dd></div>
            <div class="flex min-h-12 items-center gap-4 py-2">
              <dt class="w-28 shrink-0 text-fg-muted">Entrega</dt>
              <dd class="text-fg">
                @if (abertura.nome().trim(); as nome) { {{ nome }} } @else { <span class="inline-flex items-center gap-1.5 text-fg-muted"><ng-icon name="lucideCircleDashed" size="14" aria-hidden="true" />sem nome</span> }
              </dd>
            </div>
            <div class="flex min-h-12 items-center gap-4 py-2"><dt class="w-28 shrink-0 text-fg-muted">Tipo</dt><dd class="text-fg">Normal</dd></div>
            <div class="flex min-h-12 items-center gap-4 py-2">
              <dt class="w-28 shrink-0 text-fg-muted">Fatias</dt>
              <dd class="font-mono text-fg">
                @for (f of abertura.fatiasSelecionadas(); track f.codigo; let ultima = $last) { {{ f.codigo }}{{ ultima ? '' : ', ' }} } @empty { <span class="font-sans text-fg-muted">nenhuma</span> }
              </dd>
            </div>
            <div class="flex min-h-12 flex-wrap items-center gap-4 py-2">
              <dt class="w-28 shrink-0 text-fg-muted">Fluxos</dt>
              <dd class="flex flex-wrap items-center gap-2 text-fg">
                @for (f of abertura.fluxos(); track f.projeto.id; let ultimo = $last) {
                  <span class="rounded-md border border-line px-2 py-0.5 font-mono text-xs">{{ f.projeto.nome }} · {{ f.major ? 'major' : 'minor' }} → v{{ f.versaoPrevista }}</span>
                  @if (!ultimo) { <ng-icon name="lucideArrowRight" size="14" class="text-fg-muted" aria-hidden="true" /> }
                } @empty { <span class="text-fg-muted">nenhum</span> }
              </dd>
            </div>
            <div class="flex min-h-12 flex-wrap items-center gap-4 py-2">
              <dt class="w-28 shrink-0 text-fg-muted">Etapas</dt>
              <dd class="flex flex-wrap items-center gap-1 text-xs text-fg-2">
                @for (e of etapas; track e) { <span class="rounded-md border border-line bg-surface-2 px-2 py-0.5">{{ e }}</span> }
              </dd>
            </div>
          </dl>
          <est-abertura-conferencia [vaoJunto]="abertura.vaoJunto()" [limpezas]="abertura.limpezas()" [gitlabBase]="abertura.gitlabBase()" />
        </section>
        }

        <div class="flex items-center justify-end gap-3 border-t border-line pt-4">
          <a hlmBtn variant="ghost" routerLink="/fatias">Cancelar</a>
          <button
            hlmBtn
            type="button"
            data-testid="abrir"
            [disabled]="tipo() === 'hotfix' ? !hotfix.escolhido() || hotfix.enviando() : abertura.faltas().length > 0 || abertura.enviando() || abertura.carregando()"
            [attr.title]="titulo()"
            (click)="abrir()"
          >Abrir Entrega</button>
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
  protected readonly etapas = ETAPAS;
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

  protected async abrir(): Promise<void> {
    const id = this.tipo() === 'hotfix' ? await this.hotfix.abrir() : await this.abertura.abrir();
    if (id) await this.router.navigate(['/entregas', id]);
    else if (this.tipo() === 'normal' && this.abertura.abriuSemId()) {
      this.notificador.aviso('A Entrega foi aberta. Procure por ela na lista de Entregas.');
      await this.router.navigate(['/entregas']);
    }
  }
}
