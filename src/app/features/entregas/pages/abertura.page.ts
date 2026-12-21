import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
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

const NOME_MAXIMO = 80;
const ETAPAS = ['Abertura', 'QA', 'HML', 'PRD', 'Liberação'];
const MOTIVO_DO_HOTFIX = 'Hotfix é aberto pela tela de Entregas, quando a MR chega à main (E3c).';

/** Abrir Entrega (E1a): escolhe as Fatias Prontas, nomeia, marca o tipo da mudança por Fluxo e abre. A API confere tudo de novo. */
@Component({
  selector: 'est-abertura-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgIcon, HlmButtonImports, HlmInputImports, HlmLabelImports, AberturaFatiasComponent, AberturaFluxosComponent, AberturaConferenciaComponent],
  providers: [AberturaService, provideIcons({ lucideArrowRight, lucideCheck, lucideCircleDashed, lucideLayers, lucideLock, lucideTriangleAlert })],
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
        @for (b of abertura.bloqueios(); track b.codigo + b.mensagem) {
          <div data-testid="faixa-bloqueio" class="flex items-start gap-3 rounded-xl border border-bad-line bg-bad-soft p-4">
            <ng-icon name="lucideLock" size="18" class="mt-0.5 shrink-0 text-bad-fg" aria-hidden="true" />
            <div>
              <p class="font-semibold text-bad-fg">Não dá para abrir</p>
              <p class="mt-0.5 text-sm text-fg-2">{{ b.mensagem }}</p>
            </div>
          </div>
        }
        @for (a of abertura.avisosSemBloqueio(); track a.codigo + a.texto) {
          <div data-testid="faixa-aviso" class="flex items-start gap-3 rounded-xl border border-run-line bg-run-soft p-4">
            <ng-icon name="lucideTriangleAlert" size="18" class="mt-0.5 shrink-0 text-run-fg" aria-hidden="true" />
            <p class="text-sm text-fg-2">{{ a.texto }}</p>
          </div>
        }
        @if (abertura.ignoradas().length) {
          <p data-testid="ignoradas" class="text-sm text-fg-muted" role="status">
            {{ abertura.ignoradas().join(', ') }}: não {{ abertura.ignoradas().length > 1 ? 'estão Prontas' : 'está Pronta' }} para Entrega nesta Aplicação e ficou de fora.
          </p>
        }

        <section class="rounded-xl border border-line bg-surface-1 p-5" aria-labelledby="t-tipo">
          <h2 id="t-tipo" class="mb-4 text-lg font-semibold text-fg">Tipo e nome</h2>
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
          </div>
          <fieldset class="grid gap-3 md:grid-cols-2">
            <legend class="mb-2 text-sm font-semibold text-fg-2">Tipo</legend>
            <label class="flex cursor-pointer gap-3 rounded-lg border border-brand bg-brand-soft p-4">
              <input type="radio" name="tipo" value="normal" data-testid="tipo-normal" checked class="mt-0.5 size-4 accent-brand" />
              <span>
                <b class="text-fg">Normal</b>
                <span class="mt-0.5 block text-sm text-fg-muted">Fatias Prontas para Entrega, de qualquer mistura (API, front ou as duas). Passa por todas as etapas.</span>
              </span>
            </label>
            <label class="flex gap-3 rounded-lg border border-line p-4 opacity-70">
              <input type="radio" name="tipo" value="hotfix" data-testid="tipo-hotfix" disabled aria-describedby="motivo-hotfix" class="mt-0.5 size-4" />
              <span>
                <b class="text-fg">Hotfix</b>
                <span class="mt-0.5 block text-sm text-fg-muted">Correção sobre o que está em produção. Um Projeto só, versão PATCH.</span>
                <span id="motivo-hotfix" data-testid="motivo-hotfix" class="mt-1 block text-xs text-fg-dim">{{ motivoDoHotfix }}</span>
              </span>
            </label>
          </fieldset>
        </section>

        <section class="rounded-xl border border-line bg-surface-1 p-5" aria-labelledby="t-fatias">
          <h2 id="t-fatias" class="mb-4 text-lg font-semibold text-fg">Fatias da Entrega <span class="ml-1 rounded-md border border-line px-1.5 text-2xs font-normal text-fg-muted" data-testid="qtd-fatias">{{ abertura.fatiasSelecionadas().length }}</span></h2>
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
          <h2 id="t-fluxos" class="mb-4 text-lg font-semibold text-fg">Fluxos e tipo da mudança</h2>
          <est-abertura-fluxos [fluxos]="abertura.fluxos()" (alternarMajor)="abertura.alternarMajor($event)" />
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

        <div class="flex items-center justify-end gap-3 border-t border-line pt-4">
          <a hlmBtn variant="ghost" routerLink="/fatias">Cancelar</a>
          <button
            hlmBtn
            type="button"
            data-testid="abrir"
            [disabled]="abertura.faltas().length > 0 || abertura.enviando() || abertura.carregando()"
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
  protected readonly motivoDoHotfix = MOTIVO_DO_HOTFIX;

  ngOnInit(): void {
    const consulta = this.rota.snapshot.queryParamMap;
    const fatias = (consulta.get('fatias') ?? '').split(',').map((c) => c.trim()).filter(Boolean);
    void this.abertura.iniciar(consulta.get('aplicacao'), fatias);
  }

  protected nomeDaAplicacao(): string {
    return this.abertura.aplicacoes().find((a) => a.id === this.abertura.aplicacaoId())?.nome ?? '—';
  }

  protected titulo(): string | null {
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
    const id = await this.abertura.abrir();
    if (id) await this.router.navigate(['/entregas', id]);
    else if (this.abertura.abriuSemId()) {
      this.notificador.aviso('A Entrega foi aberta. Procure por ela na lista de Entregas.');
      await this.router.navigate(['/entregas']);
    }
  }
}
