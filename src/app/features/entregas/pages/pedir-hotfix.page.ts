import { AvisosDaTela } from '../../../shared/ui/avisos/avisos-da-tela';
import { SinoDeAvisosComponent } from '../../../shared/ui/avisos/sino-de-avisos.component';
import { PopComponent } from '../../../shared/ui/avisos/pop.component';
import { ChangeDetectionStrategy, Component, ViewEncapsulation, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideChevronRight, lucideCircleCheck, lucideCode, lucideCopy, lucideExternalLink, lucideLayers, lucidePlay, lucideTriangleAlert, lucideUserCheck } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { Notificador } from '../../../core/notificacao/notificador.service';
import { fraseParaOAgente, passosDoHotfix } from '../pedir-hotfix.apresentacao';
import { PedirHotfixService } from '../pedir-hotfix.service';

/**
 * Pedir hotfix (E3c, ADR-0027): Aplicação, Projeto, motivo e quem executa. A Esteira cria a issue; com executor `agente` a tela
 * devolve a frase pronta para colar no Claude Code, com `humano` os passos da correção.
 */
@Component({
  selector: 'est-pedir-hotfix-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/pedir-hotfix.css',
  imports: [SinoDeAvisosComponent, PopComponent, RouterLink, NgIcon, HlmButtonImports],
  providers: [AvisosDaTela, PedirHotfixService, provideIcons({ lucideCheck, lucideChevronRight, lucideCircleCheck, lucideCode, lucideCopy, lucideExternalLink, lucideLayers, lucidePlay, lucideTriangleAlert, lucideUserCheck })],
  template: `
    <section data-testid="pedir-hotfix-page" class="pg-hotfix">
      <div class="crumb"><ng-icon class="i" name="lucideLayers" size="16" aria-hidden="true" /><a routerLink="/entregas">Entregas</a> <ng-icon class="i" name="lucideChevronRight" size="16" aria-hidden="true" /> Pedir hotfix</div>
      <div class="head"><div class="titulo-e-sino"><h1 data-testid="titulo">Pedir hotfix</h1><est-sino-de-avisos /></div></div>
      <p class="lead">O hotfix só nasce por pedido de uma pessoa. A Esteira cria a issue no GitLab; a Entrega só abre depois da correção mergeada na <span class="mono">main</span>.</p>

      @if (hotfix.criado(); as pedido) {
        <section data-testid="pedido-registrado" class="panel" aria-labelledby="t-feito">
          <div class="ph"><h2 id="t-feito"><span class="ib"><ng-icon class="i" name="lucideCheck" size="16" aria-hidden="true" /></span>Pedido registrado</h2><span class="pill ok"><ng-icon class="i" name="lucideCircleCheck" size="13" aria-hidden="true" />Aguardando a correção</span></div>
          <p class="txt">
            A Esteira criou a issue
            @if (pedido.linkIssue) {
              <a data-testid="link-issue" class="linkr" [href]="pedido.linkIssue" target="_blank" rel="noopener noreferrer">#{{ pedido.issue }}<ng-icon class="i" name="lucideExternalLink" size="14" aria-hidden="true" /><span class="sr-only">(abre em outra aba)</span></a>
            } @else {
              <span data-testid="link-issue" class="mono">#{{ pedido.issue }}</span>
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
          <ol data-testid="passos" class="passos2">
            @for (p of passos(); track p.texto; let i = $index) {
              <li><ng-icon [name]="p.icone" size="16" class="i" aria-hidden="true" /><span>{{ i + 1 }}. {{ p.texto }}</span></li>
            }
          </ol>
          </section>
        <div class="barra-acao"><a class="btn g" routerLink="/entregas">Voltar às Entregas</a></div>
      } @else if (hotfix.carregando() && !hotfix.aplicacaoId()) {
        <p class="text-fg-muted" data-testid="carregando" role="status">Carregando as Aplicações…</p>
      } @else if (hotfix.falhou()) {
        <div data-testid="erro" role="alert" class="rounded-xl border border-bad-line bg-bad-soft p-5">
          <h2 class="flex items-center gap-2 text-lg font-semibold text-bad-fg"><ng-icon name="lucideTriangleAlert" size="18" aria-hidden="true" />Não foi possível carregar os Projetos</h2>
          <p class="mt-1 text-sm text-fg-2">Tente de novo em instantes.</p>
          <button hlmBtn variant="outline" size="sm" type="button" class="mt-3" data-testid="tentar-de-novo" (click)="tentarDeNovo()">Tentar de novo</button>
        </div>
      } @else {
        <div class="pops">
          @if (hotfix.semPermissao()) {
            <est-pop chave="sem-permissao"><div data-testid="sem-permissao" role="status" class="faixa cinza">
              <p>Só Membro da Aplicação ou MOR pede hotfix. Você não tem esse papel nesta Aplicação.</p>
            </div></est-pop>
          }
          @if (hotfix.erro(); as mensagem) {
            <est-pop chave="erro-do-pedido"><div data-testid="erro-dominio" role="alert" class="faixa bad"><ng-icon class="i" name="lucideTriangleAlert" size="16" aria-hidden="true" /><div><b>Não deu para pedir o hotfix</b><p>{{ mensagem }}</p><p>O formulário continua como estava.</p></div></div></est-pop>
          }
        </div>
        <section class="panel" aria-labelledby="t-form">
          <div class="ph"><h2 id="t-form"><span class="ib"><ng-icon class="i" name="lucideTriangleAlert" size="16" aria-hidden="true" /></span>O que precisa de correção</h2></div>
          <div class="form2">
            <div class="fld">
              <label for="aplicacao">Aplicação</label>
              <select id="aplicacao" data-testid="aplicacao" class="sel" (change)="trocarAplicacao($any($event.target).value)">
                @for (a of hotfix.aplicacoes(); track a.id) {
                  <option [value]="a.id" [selected]="a.id === hotfix.aplicacaoId()">{{ a.nome }}</option>
                }
              </select>
            </div>
            <div class="fld">
              <label for="projeto">Projeto</label>
              <select id="projeto" data-testid="projeto" class="sel" aria-describedby="versao-prevista" (change)="hotfix.projetoId.set($any($event.target).value)">
                @for (p of hotfix.projetos(); track p.id) {
                  <option [value]="p.id" [selected]="p.id === hotfix.projetoId()">{{ p.nome }}</option>
                }
              </select>
              <small id="versao-prevista" data-testid="versao-prevista">
                @if (hotfix.versaoEmProducao(); as atual) {
                  Em produção v{{ atual }}
                  @if (hotfix.versaoPrevista(); as prevista) { · a correção sai como patch, v{{ prevista }} (prevista) }
                } @else if (hotfix.projeto()) {
                  Sem versão em produção ainda.
                }
              </small>
            </div>
          </div>
          <div class="fld">
            <label for="motivo">Motivo</label>
            <textarea id="motivo" data-testid="motivo" class="inp" placeholder="ex.: extrato de contas encerradas devolve erro 500 desde a v3.7.0" aria-describedby="motivo-dica" [value]="hotfix.motivo()" (input)="hotfix.motivo.set($any($event.target).value)"></textarea>
            <small id="motivo-dica">Obrigatório. Vira o título e o corpo da issue <span class="mono">Hotfix: &lt;motivo&gt;</span> e é repetido no Atalho, se for usado.</small>
          </div>
          <fieldset>
            <legend class="rot-campo">Quem executa a correção</legend>
            <div class="tipos">
              <label class="opc">
                <input type="radio" name="exe" value="agente" data-testid="executor-agente" [checked]="hotfix.executor() === 'agente'" (change)="hotfix.executor.set('agente')" />
                <span><b>O agente</b><span class="desc">Você pede a ele, numa sessão do Claude Code, que implemente a issue. Ele cria a branch <span class="mono">hotfix/*</span> a partir da <span class="mono">main</span>, implementa com TDD, passa pelo <span class="mono">/code-review</span> e abre a MR. <b>Para aí.</b></span></span>
              </label>
              <label class="opc">
                <input type="radio" name="exe" value="humano" data-testid="executor-humano" [checked]="hotfix.executor() === 'humano'" (change)="hotfix.executor.set('humano')" />
                <span><b>Eu mesmo</b><span class="desc">Você escreve o código numa branch <span class="mono">hotfix/*</span> a partir da <span class="mono">main</span> e abre a MR citando a issue. A issue existe do mesmo jeito: o template recusa MR sem ela.</span></span>
              </label>
            </div>
          </fieldset>
        </section>
        <div class="barra-acao">
          <a class="btn g" routerLink="/entregas">Cancelar</a>
          <button type="button" class="btn p" data-testid="pedir" [disabled]="!hotfix.podeEnviar()" [attr.title]="titulo()" (click)="pedir()"><ng-icon class="i" name="lucideTriangleAlert" size="16" aria-hidden="true" />Pedir hotfix</button>
        </div>
      }
    </section>
  `,
})
export class PedirHotfixPage implements OnInit {
  protected readonly hotfix = inject(PedirHotfixService);
  private readonly notificador = inject(Notificador);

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
