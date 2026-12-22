import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideCode, lucideCopy, lucideExternalLink, lucideLayers, lucidePlay, lucideTriangleAlert, lucideUserCheck } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { Notificador } from '../../../core/notificacao/notificador.service';
import { fraseParaOAgente, passosDoHotfix } from '../pedir-hotfix.apresentacao';
import { PedirHotfixService } from '../pedir-hotfix.service';

const CAMPO =
  'rounded-md border border-line-strong bg-surface-2 px-3 text-sm text-fg focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';

/**
 * Pedir hotfix (E3c, ADR-0027): Aplicação, Projeto, motivo e quem executa. A Esteira cria a issue; com executor `agente` a tela
 * devolve a frase pronta para colar no Claude Code, com `humano` os passos da correção.
 */
@Component({
  selector: 'est-pedir-hotfix-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgIcon, HlmButtonImports, HlmLabelImports],
  providers: [PedirHotfixService, provideIcons({ lucideCheck, lucideCode, lucideCopy, lucideExternalLink, lucideLayers, lucidePlay, lucideTriangleAlert, lucideUserCheck })],
  template: `
    <section data-testid="pedir-hotfix-page" class="mx-auto flex max-w-[980px] flex-col gap-5">
      <header>
        <h1 data-testid="titulo" class="text-3xl font-semibold tracking-tight text-fg">Pedir hotfix</h1>
        <p class="mt-1 text-sm text-fg-muted">O hotfix só nasce por pedido de uma pessoa. A Esteira cria a issue no GitLab; a Entrega só abre depois da correção mergeada na <span class="font-mono">main</span>.</p>
      </header>

      @if (hotfix.criado(); as pedido) {
        <section data-testid="pedido-registrado" class="rounded-xl border border-line bg-surface-1 p-5" aria-labelledby="t-feito">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="t-feito" class="flex items-center gap-2 text-lg font-semibold text-fg"><ng-icon name="lucideCheck" size="18" class="text-ok-fg" aria-hidden="true" />Pedido registrado</h2>
            <span class="rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-semibold text-fg-2">Aguardando a correção</span>
          </div>
          <p class="text-sm text-fg-2">
            A Esteira criou a issue
            @if (pedido.linkIssue) {
              <a data-testid="link-issue" class="inline-flex items-center gap-1 text-brand-fg underline underline-offset-4" [href]="pedido.linkIssue" target="_blank" rel="noopener noreferrer">#{{ pedido.issue }}<ng-icon name="lucideExternalLink" size="14" aria-hidden="true" /><span class="sr-only">(abre em outra aba)</span></a>
            } @else {
              <span data-testid="link-issue" class="font-mono">#{{ pedido.issue }}</span>
            }
            no GitLab. O pedido aparece em <b>Hotfixes pedidos</b>, na tela Entregas.
          </p>
          @if (pedido.executor === 'agente') {
            <div class="mt-4">
              <p id="rot-frase" class="mb-1.5 text-sm font-semibold text-fg-2">Cole no Claude Code, na raiz do workspace</p>
              <p data-testid="frase" aria-labelledby="rot-frase" class="rounded-lg border border-line bg-surface-2 p-3 font-mono text-sm text-fg">{{ frase() }}</p>
              <button hlmBtn variant="outline" size="sm" type="button" class="mt-2" data-testid="copiar" (click)="copiar()"><ng-icon name="lucideCopy" size="14" aria-hidden="true" />Copiar frase</button>
            </div>
          }
          <ol data-testid="passos" class="mt-4 divide-y divide-line overflow-hidden rounded-lg border border-line">
            @for (p of passos(); track p.texto; let i = $index) {
              <li class="flex items-start gap-3 px-4 py-2.5 text-sm text-fg-2"><ng-icon [name]="p.icone" size="16" class="mt-0.5 shrink-0 text-fg-muted" aria-hidden="true" /><span>{{ i + 1 }}. {{ p.texto }}</span></li>
            }
          </ol>
          <div class="mt-5 flex justify-end"><a hlmBtn variant="outline" routerLink="/entregas">Voltar às Entregas</a></div>
        </section>
      } @else if (hotfix.carregando() && !hotfix.aplicacaoId()) {
        <p class="text-fg-muted" data-testid="carregando" role="status">Carregando as Aplicações…</p>
      } @else if (hotfix.falhou()) {
        <div data-testid="erro" role="alert" class="rounded-xl border border-bad-line bg-bad-soft p-5">
          <h2 class="flex items-center gap-2 text-lg font-semibold text-bad-fg"><ng-icon name="lucideTriangleAlert" size="18" aria-hidden="true" />Não foi possível carregar os Projetos</h2>
          <p class="mt-1 text-sm text-fg-2">Tente de novo em instantes.</p>
          <button hlmBtn variant="outline" size="sm" type="button" class="mt-3" data-testid="tentar-de-novo" (click)="tentarDeNovo()">Tentar de novo</button>
        </div>
      } @else {
        @if (hotfix.semPermissao()) {
          <div data-testid="sem-permissao" role="status" class="rounded-xl border border-line bg-surface-1 p-4 text-sm text-fg-2">
            Só Membro da Aplicação ou MOR pede hotfix. Você não tem esse papel nesta Aplicação.
          </div>
        }
        @if (hotfix.erro(); as mensagem) {
          <div data-testid="erro-dominio" role="alert" class="flex items-start gap-3 rounded-xl border border-bad-line bg-bad-soft p-4">
            <ng-icon name="lucideTriangleAlert" size="18" class="mt-0.5 shrink-0 text-bad-fg" aria-hidden="true" />
            <div>
              <p class="font-semibold text-bad-fg">Não deu para pedir o hotfix</p>
              <p class="mt-0.5 text-sm text-fg-2">{{ mensagem }}</p>
              <p class="mt-1 text-xs text-fg-muted">O formulário continua como estava.</p>
            </div>
          </div>
        }
        <section class="rounded-xl border border-line bg-surface-1 p-5" aria-labelledby="t-form">
          <h2 id="t-form" class="mb-4 text-lg font-semibold text-fg">O que precisa de correção</h2>
          <div class="mb-4 grid gap-4 md:grid-cols-[minmax(220px,300px)_minmax(260px,1fr)]">
            <div class="flex flex-col gap-1.5">
              <label hlmLabel for="aplicacao">Aplicação</label>
              <select id="aplicacao" data-testid="aplicacao" class="h-9 {{ campo }}" (change)="trocarAplicacao($any($event.target).value)">
                @for (a of hotfix.aplicacoes(); track a.id) {
                  <option [value]="a.id" [selected]="a.id === hotfix.aplicacaoId()">{{ a.nome }}</option>
                }
              </select>
            </div>
            <div class="flex flex-col gap-1.5">
              <label hlmLabel for="projeto">Projeto</label>
              <select id="projeto" data-testid="projeto" class="h-9 {{ campo }}" aria-describedby="versao-prevista" (change)="hotfix.projetoId.set($any($event.target).value)">
                @for (p of hotfix.projetos(); track p.id) {
                  <option [value]="p.id" [selected]="p.id === hotfix.projetoId()">{{ p.nome }}</option>
                }
              </select>
              <p id="versao-prevista" data-testid="versao-prevista" class="text-xs text-fg-dim">
                @if (hotfix.versaoEmProducao(); as atual) {
                  Em produção v{{ atual }}
                  @if (hotfix.versaoPrevista(); as prevista) { · a correção sai como patch, v{{ prevista }} (prevista) }
                } @else if (hotfix.projeto()) {
                  Sem versão em produção ainda.
                }
              </p>
            </div>
          </div>
          <div class="mb-4 flex flex-col gap-1.5">
            <label hlmLabel for="motivo">Motivo</label>
            <textarea
              id="motivo"
              data-testid="motivo"
              class="min-h-20 resize-y py-2 {{ campo }}"
              placeholder="ex.: extrato de contas encerradas devolve erro 500 desde a v3.7.0"
              aria-describedby="motivo-dica"
              [value]="hotfix.motivo()"
              (input)="hotfix.motivo.set($any($event.target).value)"
            ></textarea>
            <p id="motivo-dica" class="text-xs text-fg-dim">Obrigatório. Vira o título e o corpo da issue <span class="font-mono">Hotfix: &lt;motivo&gt;</span> e é repetido no Atalho, se for usado.</p>
          </div>
          <fieldset class="grid gap-3 md:grid-cols-2">
            <legend class="mb-2 text-sm font-semibold text-fg-2">Quem executa a correção</legend>
            <label class="flex cursor-pointer gap-3 rounded-lg border p-4 has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-fg" [class.border-line]="hotfix.executor() !== 'agente'">
              <input type="radio" name="exe" value="agente" data-testid="executor-agente" class="mt-0.5 size-4 accent-brand" [checked]="hotfix.executor() === 'agente'" (change)="hotfix.executor.set('agente')" />
              <span><b class="text-fg">O agente</b><span class="mt-0.5 block text-sm text-fg-muted">Você pede a ele, numa sessão do Claude Code, que implemente a issue. Ele cria a branch <span class="font-mono">hotfix/*</span> a partir da <span class="font-mono">main</span>, implementa com TDD, passa pelo <span class="font-mono">/code-review</span> e abre a MR. <b>Para aí.</b></span></span>
            </label>
            <label class="flex cursor-pointer gap-3 rounded-lg border p-4 has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-fg" [class.border-line]="hotfix.executor() !== 'humano'">
              <input type="radio" name="exe" value="humano" data-testid="executor-humano" class="mt-0.5 size-4 accent-brand" [checked]="hotfix.executor() === 'humano'" (change)="hotfix.executor.set('humano')" />
              <span><b class="text-fg">Eu mesmo</b><span class="mt-0.5 block text-sm text-fg-muted">Você escreve o código numa branch <span class="font-mono">hotfix/*</span> a partir da <span class="font-mono">main</span> e abre a MR citando a issue. A issue existe do mesmo jeito: o template recusa MR sem ela.</span></span>
            </label>
          </fieldset>
        </section>
        <div class="flex items-center justify-end gap-3 border-t border-line pt-4">
          <a hlmBtn variant="ghost" routerLink="/entregas">Cancelar</a>
          <button hlmBtn type="button" data-testid="pedir" [disabled]="!hotfix.podeEnviar()" [attr.title]="titulo()" (click)="pedir()">Pedir hotfix</button>
        </div>
      }
    </section>
  `,
})
export class PedirHotfixPage implements OnInit {
  protected readonly hotfix = inject(PedirHotfixService);
  private readonly notificador = inject(Notificador);
  protected readonly campo = CAMPO;

  protected readonly frase = computed(() => {
    const pedido = this.hotfix.criado();
    return pedido ? fraseParaOAgente(pedido.issue, this.hotfix.nomeDaAplicacao(), pedido.linkIssue) : '';
  });
  protected readonly passos = computed(() => passosDoHotfix(this.hotfix.criado()?.executor === 'humano' ? 'humano' : 'agente'));

  ngOnInit(): void {
    void this.hotfix.iniciar();
  }

  protected titulo(): string | null {
    if (this.hotfix.semPermissao()) return 'Falta: papel de Membro ou MOR na Aplicação';
    const falta = this.hotfix.falta();
    return falta ? `Falta: ${falta}` : '';
  }

  protected tentarDeNovo(): void {
    void this.hotfix.iniciar();
  }

  protected trocarAplicacao(id: string): void {
    void this.hotfix.trocarAplicacao(id);
  }

  protected pedir(): void {
    void this.hotfix.pedir();
  }

  protected async copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.frase());
      this.notificador.aviso('Frase copiada.');
    } catch {
      this.notificador.erro('Não foi possível copiar. Selecione a frase e copie à mão.');
    }
  }
}
