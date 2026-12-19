import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideExternalLink, lucideFileText, lucidePencil, lucideRotateCcw, lucideSparkles, lucideTriangleAlert } from '@ng-icons/lucide';
import { LIMITE_DO_TEXTO_DA_NOTA } from '../notas.service';
import { MOTIVO_DAS_NOTAS_SEM_PERMISSAO, TEXTO_DE_ESPERA_DAS_NOTAS, agruparPorMudanca, urlHttps } from '../notas.apresentacao';
import type { VisaoDasNotas } from '../notas.tipos';

const BOTAO = 'inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-1 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';
const BOTAO_PRIMARIO = 'inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3 text-2xs font-semibold text-brand-ink shadow-edge hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';

let contadorDeNotas = 0;

/**
 * Seção "Notas de entrega" do Fluxo (E5), só apresentação: o estado vem de `visao` e as ações saem por `output`.
 * Nota, insumo e URL entram por interpolação (texto escapado), nunca innerHTML; só link `https` abre, com `noopener noreferrer`.
 */
@Component({
  selector: 'est-notas-de-entrega',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, NgIcon],
  providers: [provideIcons({ lucideExternalLink, lucideFileText, lucidePencil, lucideRotateCcw, lucideSparkles, lucideTriangleAlert })],
  template: `
    <section class="mt-4 rounded-lg border border-line bg-surface-2 p-4 shadow-edge" [attr.aria-labelledby]="tituloId" data-testid="notas-de-entrega">
      <h4 [id]="tituloId"class="flex items-center gap-2 text-2xs font-semibold uppercase tracking-wide text-fg-muted">
        <ng-icon name="lucideFileText" size="14" aria-hidden="true" />Notas de entrega
      </h4>

      <p data-testid="notas-status" aria-live="polite" role="status" class="mt-2 text-2xs text-fg-muted">{{ visao().ocupado ? 'Aguarde, processando…' : '' }}</p>

      @if (visao().aviso; as aviso) {
        <p data-testid="aviso-notas" role="status" class="mt-2 rounded-lg border border-run-line bg-run-soft px-3.5 py-2.5 text-sm text-fg-2">{{ aviso }}</p>
      }
      @if (visao().erroDaAcao; as mensagem) {
        <p data-testid="erro-da-acao-notas" role="alert" class="mt-2 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
      }

      @if (visao().carregando && !visao().dados) {
        <p data-testid="notas-carregando" role="status" class="mt-2 text-sm text-fg-muted">Carregando as Notas…</p>
      } @else if (visao().erro; as erro) {
        <div data-testid="notas-erro" role="alert" class="mt-2 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5">
          <p class="flex items-center gap-2 text-sm text-fg-2"><ng-icon name="lucideTriangleAlert" size="16" aria-hidden="true" />{{ erro }}</p>
          <button type="button" data-testid="tentar-de-novo-notas" class="mt-2" [class]="botao" (click)="tentarDeNovo.emit()">Tentar de novo</button>
        </div>
      } @else if (visao().dados; as d) {
        @if (d.estado === 'indisponivel') {
          <p data-testid="notas-espera" class="mt-2 text-sm text-fg-muted">{{ textoDeEspera }}</p>
        } @else if (d.estado === 'pendente') {
          <p data-testid="notas-pendentes" class="mt-2 text-sm text-fg-2">As Notas ainda não foram geradas para este Fluxo.</p>
          @if (!somenteLeitura()) {
            <button
              type="button"
              data-testid="gerar-notas"
              class="mt-2"
              [class]="botaoPrimario"
              [disabled]="!d.permissoes.podeGerar || visao().ocupado"
              [attr.title]="d.permissoes.podeGerar ? null : motivoSemPermissao"
              (click)="gerar.emit()"
            ><ng-icon name="lucideSparkles" size="14" aria-hidden="true" />Gerar notas</button>
          }
        } @else {
          @if (!d.notas.length) {
            <p class="mt-2 text-sm text-fg-muted">Este Fluxo não tem Notas.</p>
          }
          <ul class="mt-2 flex flex-col gap-3">
            @for (n of d.notas; track n.codigoFatia) {
              <li data-testid="nota" class="rounded-lg border border-line bg-surface-1 p-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h5 class="text-sm font-semibold text-fg [overflow-wrap:anywhere]">
                    <span class="font-mono text-2xs text-fg-muted">{{ n.codigoFatia }}</span>
                    <span data-testid="nota-titulo" class="ml-2">{{ n.titulo }}</span>
                  </h5>
                  @if (n.origem === 'editada') {
                    <span data-testid="nota-editada-por" class="text-2xs text-fg-muted">
                      editada por {{ n.editadaPor ?? 'não informado' }}@if (n.editadaEm; as quando) { em <time [attr.datetime]="quando">{{ quando | date: 'dd/MM/yyyy HH:mm' }}</time> }
                    </span>
                  }
                </div>

                @if (editando()?.codigo === n.codigoFatia) {
                  <label [for]="'texto-' + n.codigoFatia" class="mt-2 block text-sm font-semibold text-fg">Texto da Nota de {{ n.codigoFatia }}</label>
                  <textarea
                    #campo
                    [id]="'texto-' + n.codigoFatia"
                    data-testid="nota-textarea"
                    rows="5"
                    [attr.maxlength]="limite"
                    class="mt-1.5 w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                    [value]="rascunho()"
                    (input)="rascunho.set($any($event.target).value)"
                  ></textarea>
                  <div class="mt-2 flex flex-wrap items-center gap-2">
                    <span data-testid="nota-contador" class="font-mono text-2xs" [class]="rascunho().length > limite ? 'text-bad-fg' : 'text-fg-muted'">{{ rascunho().length }}/{{ limite }}</span>
                    <span class="grow"></span>
                    <button type="button" data-testid="cancelar-edicao" [class]="botao" (click)="cancelarEdicao()">Cancelar</button>
                    <button type="button" data-testid="salvar-nota" [class]="botaoPrimario" [disabled]="!podeSalvar(n.texto) || visao().ocupado" (click)="salvarNota(n.codigoFatia, n.versao)">Salvar</button>
                  </div>
                } @else {
                  <p data-testid="nota-texto" class="mt-2 whitespace-pre-line text-sm text-fg-2 [overflow-wrap:anywhere]">{{ n.texto }}</p>
                  @if (!somenteLeitura()) {
                  <div class="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="editar-nota"
                      [class]="botao"
                      [disabled]="!d.permissoes.podeEditar || visao().ocupado"
                      [attr.title]="d.permissoes.podeEditar ? null : motivoSemPermissao"
                      (click)="editar(n.codigoFatia, n.texto, n.versao)"
                    ><ng-icon name="lucidePencil" size="14" aria-hidden="true" />Editar</button>
                    <button
                      type="button"
                      data-testid="regenerar-nota"
                      [class]="botao"
                      [disabled]="!d.permissoes.podeEditar || visao().ocupado"
                      [attr.title]="d.permissoes.podeEditar ? null : motivoSemPermissao"
                      (click)="confirmando.set(n.codigoFatia)"
                    ><ng-icon name="lucideRotateCcw" size="14" aria-hidden="true" />Regenerar</button>
                  </div>
                  }
                  @if (confirmando() === n.codigoFatia) {
                    <div class="mt-2 rounded-lg border border-run-line bg-run-soft p-3" role="group" [attr.aria-label]="'Confirmar a regeneração da Nota de ' + n.codigoFatia">
                      <p data-testid="confirmar-regenerar-aviso" class="text-sm text-fg-2">Regenerar descarta a edição e volta ao texto montado pela Esteira.</p>
                      <div class="mt-2 flex gap-2">
                        <button type="button" data-testid="cancelar-regenerar" [class]="botao" (click)="confirmando.set(null)">Cancelar</button>
                        <button type="button" data-testid="confirmar-regenerar" [class]="botaoPrimario" [disabled]="visao().ocupado" (click)="regenerarNota(n.codigoFatia)">Regenerar e descartar a edição</button>
                      </div>
                    </div>
                  }
                }
              </li>
            }
          </ul>

          @if (d.mudancasTecnicas; as m) {
            <div data-testid="mudancas-tecnicas" class="mt-4">
              <h5 class="text-2xs font-semibold uppercase tracking-wide text-fg-muted">Mudanças técnicas</h5>
              @if (m.endpoints.length) {
                <h6 class="mt-2 text-sm font-semibold text-fg">Endpoints</h6>
                @for (g of endpoints(); track g.mudanca) {
                  <p class="mt-1 text-2xs font-semibold text-fg-muted">{{ g.mudanca }}</p>
                  <ul class="mt-1 flex flex-col gap-1">
                    @for (e of g.itens; track $index) {
                      <li data-testid="endpoint" class="text-sm text-fg-2 [overflow-wrap:anywhere]">
                        <span class="font-mono text-2xs">{{ e.metodo }} {{ e.caminho }}</span>@if (e.resumo) { — {{ e.resumo }} }
                      </li>
                    }
                  </ul>
                }
              }
              @if (m.rotas.length) {
                <h6 class="mt-3 text-sm font-semibold text-fg">Rotas</h6>
                @for (g of rotas(); track g.mudanca) {
                  <p class="mt-1 text-2xs font-semibold text-fg-muted">{{ g.mudanca }}</p>
                  <ul class="mt-1 flex flex-col gap-1">
                    @for (r of g.itens; track $index) {
                      <li data-testid="rota" class="font-mono text-2xs text-fg-2 [overflow-wrap:anywhere]">{{ r.caminho }}</li>
                    }
                  </ul>
                }
              }
              @if (m.screenshots.length) {
                <h6 class="mt-3 text-sm font-semibold text-fg">Screenshots</h6>
                <ul class="mt-1 flex flex-col gap-1">
                  @for (s of m.screenshots; track $index) {
                    <li data-testid="screenshot" class="text-sm text-fg-2 [overflow-wrap:anywhere]">
                      <span class="font-mono text-2xs">{{ s.rota }}</span> —
                      @if (ehHttps(s.url)) {
                        <a data-testid="screenshot-link" [href]="s.url" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-brand-fg underline underline-offset-4 hover:text-fg focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg">
                          Abrir captura<ng-icon name="lucideExternalLink" size="14" aria-hidden="true" /><span class="sr-only"> (abre em nova aba)</span>
                        </a>
                      } @else {
                        <span class="font-mono text-2xs">{{ s.url }}</span>
                      }
                    </li>
                  }
                </ul>
              }
              <p class="mt-3 text-2xs text-fg-muted">Recebido do CI em <time [attr.datetime]="m.recebidoEm">{{ m.recebidoEm | date: 'dd/MM/yyyy HH:mm' }}</time>.</p>
            </div>
          }
        }
      }
    </section>
  `,
})
export class NotasDeEntregaComponent {
  readonly visao = input.required<VisaoDasNotas>();
  /** E7c: dentro da seção Liberação as Notas só se leem (sem Gerar, Editar nem Regenerar). */
  readonly somenteLeitura = input(false);
  protected readonly tituloId = `titulo-notas-${++contadorDeNotas}`;
  readonly salvar = output<{ codigoFatia: string; texto: string; versao: number }>();
  readonly regenerar = output<string>();
  readonly gerar = output<void>();
  readonly tentarDeNovo = output<void>();

  private readonly injector = inject(Injector);
  private readonly campo = viewChild<ElementRef<HTMLTextAreaElement>>('campo');

  protected readonly botao = BOTAO;
  protected readonly botaoPrimario = BOTAO_PRIMARIO;
  protected readonly limite = LIMITE_DO_TEXTO_DA_NOTA;
  protected readonly motivoSemPermissao = MOTIVO_DAS_NOTAS_SEM_PERMISSAO;
  protected readonly textoDeEspera = TEXTO_DE_ESPERA_DAS_NOTAS;
  protected readonly ehHttps = urlHttps;

  protected readonly editando = signal<{ codigo: string; versao: number } | null>(null);
  protected readonly rascunho = signal('');
  protected readonly confirmando = signal<string | null>(null);

  protected readonly endpoints = computed(() => agruparPorMudanca(this.visao().dados?.mudancasTecnicas?.endpoints ?? []));
  protected readonly rotas = computed(() => agruparPorMudanca(this.visao().dados?.mudancasTecnicas?.rotas ?? []));

  constructor() {
    // A leitura refeita traz outra versão (salvou, ou outra pessoa editou): a edição e a confirmação fecham.
    effect(() => {
      const notas = this.visao().dados?.notas ?? [];
      untracked(() => {
        const ed = this.editando();
        if (ed && notas.find((n) => n.codigoFatia === ed.codigo)?.versao !== ed.versao) this.editando.set(null);
        const c = this.confirmando();
        if (c && !notas.some((n) => n.codigoFatia === c)) this.confirmando.set(null);
      });
    });
  }

  protected podeSalvar(textoAtual: string): boolean {
    const t = this.rascunho();
    return t.trim().length > 0 && t.length <= this.limite && t !== textoAtual;
  }

  protected editar(codigo: string, texto: string, versao: number): void {
    this.confirmando.set(null);
    this.rascunho.set(texto);
    this.editando.set({ codigo, versao });
    afterNextRender(() => this.campo()?.nativeElement.focus(), { injector: this.injector });
  }

  protected cancelarEdicao(): void {
    this.editando.set(null);
  }

  protected salvarNota(codigoFatia: string, versao: number): void {
    this.salvar.emit({ codigoFatia, texto: this.rascunho(), versao });
  }

  protected regenerarNota(codigo: string): void {
    this.confirmando.set(null);
    this.regenerar.emit(codigo);
  }
}
