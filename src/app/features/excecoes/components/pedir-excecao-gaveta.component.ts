import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideShield, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { rotuloDaSeveridade } from '../../entregas/analises.apresentacao';
import { AMBIENTES, TIPOS, atalhosDePrazo, classeDaPilula, avaliarPedido, dataEmDias } from '../excecoes.apresentacao';
import type { AchadoParaPedido, PedidoDeExcecao } from '../excecoes.tipos';

const PRAZO_INICIAL: Record<string, number> = { 'falso-positivo': 90, 'risco-aceito': 30 };
const TODOS = AMBIENTES.map((a) => a.id);
const ERROS: Record<string, string> = {
  'excecao.pedido-pendente-existe': 'Já existe um pedido pendente para este tipo de achado nesta aplicação.',
};

/**
 * Gaveta "Pedir exceção": reutilizável (a lista a abre ao renovar; a tela da Entrega a abre com o Achado preenchido).
 * Componente burro: recebe o Achado e emite o pedido pronto no formato do contrato; quem chama a API é o serviço.
 * O botão desabilitado diz o que falta. Texto do Achado vem de terceiro: só interpolação.
 */
@Component({
  selector: 'est-pedir-excecao-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/excecoes.css',
  imports: [NgIcon, HlmSheetImports],
  providers: [provideIcons({ lucideShield, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="gap-0 border-line bg-surface-1 p-0 shadow-drawer data-[side=right]:w-[min(540px,100%)] data-[side=right]:sm:max-w-none">
        <div data-testid="pedido" class="gaveta exc-gav">
          <div class="dh">
            <div>
              <span class="pill"><ng-icon class="i" name="lucideShield" size="13" aria-hidden="true" />{{ achado()?.renova ? 'renovação' : 'novo pedido' }}</span>
              <h2 hlmSheetTitle>Pedir exceção</h2>
              <p hlmSheetDescription class="sr-only">Peça para o achado deixar de bloquear por um prazo, nos ambientes escolhidos.</p>
            </div>
            <button type="button" class="x" data-testid="pedido-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon class="i" name="lucideX" size="16" aria-hidden="true" />
            </button>
          </div>

          @if (achado(); as a) {
            <dl class="kv">
              <dt>Achado</dt>
              <dd><span [class]="pilula(a.severidade)">{{ rotuloSev(a.severidade) }}</span>{{ a.titulo }}</dd>
              <dt>Regra</dt>
              <dd>{{ a.fonte }}@if (a.regraId) { · <span class="mono">{{ a.regraId }}</span> }</dd>
              <dt>Aplicação</dt>
              <dd>{{ a.aplicacaoNome }}</dd>
            </dl>

            <fieldset class="fld" style="margin-top:14px">
              <legend>Tipo</legend>
              <div class="tipos">
                @for (t of tipos; track t.id) {
                  <label class="opc">
                    <input type="radio" name="tipo-da-excecao" [attr.data-testid]="'tipo-' + t.id" [value]="t.id" [checked]="tipo() === t.id" (change)="escolherTipo(t.id)" />
                    <span><strong>{{ t.rotulo }}</strong><small>até {{ t.maxDias }} dias</small></span>
                  </label>
                }
              </div>
            </fieldset>

            <fieldset class="fld">
              <legend>Vale em</legend>
              <div class="ambs-g">
                <label title="No review da Fatia a política só avisa: não há o que liberar">Review<input type="checkbox" disabled /></label>
                @for (amb of ambientes; track amb.id) {
                  <label>{{ amb.rotulo }}<input type="checkbox" data-testid="ambiente" [value]="amb.id" [checked]="marcados().includes(amb.id)" (change)="alternar(amb.id)" /></label>
                }
              </div>
              <small>Onde não marcar, o achado continua bloqueando.</small>
            </fieldset>

            <div class="fld">
              <span>Validade</span>
              <div class="prazo">
                <input
                  type="date"
                  data-testid="validade"
                  class="inp"
                  aria-label="Válida até"
                  aria-describedby="validade-msg"
                  [class.erro]="avaliacao().erroDaData"
                  [attr.aria-invalid]="avaliacao().erroDaData ? 'true' : null"
                  [value]="validaAte()"
                  (input)="validaAte.set($any($event.target).value)"
                />
                @for (dias of atalhos(); track dias) {
                  <button type="button" class="f" data-testid="atalho" (click)="validaAte.set(dataEm(dias))">{{ dias }} dias</button>
                }
              </div>
              @if (avaliacao().erroDaData) {
                <small id="validade-msg" data-testid="validade-erro" class="erro">{{ avaliacao().erroDaData }}</small>
              } @else {
                <small id="validade-msg" data-testid="validade-aviso">{{ avaliacao().avisoDaData }}</small>
              }
            </div>

            <label class="fld">
              <span>Motivo</span>
              <textarea data-testid="motivo" class="inp" [placeholder]="dicaDoMotivo()" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
              <small data-testid="motivo-contador">{{ contador() }}</small>
            </label>

            <p class="obs"><ng-icon class="i" name="lucideTriangleAlert" size="14" aria-hidden="true" />Até ser aprovada por outra pessoa, o achado continua bloqueando.</p>

            @if (erro(); as codigo) {
              <p role="alert" class="faixa bad" style="margin-top:14px">{{ textoDoErro(codigo) }}</p>
            }

            <div class="acoes dir">
              <button type="button" class="btn g" data-testid="cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button
                type="button"
                class="btn p"
                data-testid="enviar"
                [disabled]="enviando() || avaliacao().faltam.length > 0"
                [attr.title]="avaliacao().faltam.length ? 'Falta: ' + avaliacao().faltam.join('; ') : null"
                (click)="enviarPedido(a)"
              >
                <ng-icon class="i" name="lucideShield" size="16" aria-hidden="true" />{{ enviando() ? 'Enviando…' : 'Enviar pedido' }}
              </button>
            </div>
          }
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class PedirExcecaoGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** O Achado de onde nasce o pedido (ou a Exceção que se renova); ausente = nada a mostrar. */
  readonly achado = input<AchadoParaPedido | null>(null);
  readonly enviando = input(false);
  /** Código do erro do último envio (`excecao.pedido-pendente-existe`…); ausente = sem erro. */
  readonly erro = input<string | null>(null);
  /** "Hoje" da tela (os prazos são de calendário); injetável para teste. */
  readonly hoje = input<Date>(new Date());

  readonly enviar = output<PedidoDeExcecao>();
  readonly cancelar = output<void>();

  protected readonly tipos = TIPOS;
  protected readonly ambientes = AMBIENTES;
  protected readonly rotuloSev = rotuloDaSeveridade;
  protected readonly pilula = classeDaPilula;

  protected readonly tipo = signal('falso-positivo');
  protected readonly marcados = signal<string[]>(TODOS);
  protected readonly validaAte = signal('');
  protected readonly motivo = signal('');

  protected readonly avaliacao = computed(() =>
    avaliarPedido({ tipo: this.tipo(), ambientes: this.marcados(), validaAte: this.validaAte(), motivo: this.motivo() }, this.hoje()),
  );
  protected readonly atalhos = computed(() => atalhosDePrazo(this.tipo()));
  protected readonly dicaDoMotivo = computed(() => TIPOS.find((t) => t.id === this.tipo())?.dica ?? '');
  protected readonly contador = computed(() => {
    const faltam = this.avaliacao().faltamNoMotivo;
    if (faltam > 0) return `${faltam} ${faltam === 1 ? 'caractere' : 'caracteres'} a mais, no mínimo`;
    return '';
  });

  constructor() {
    // Cada Achado (ou renovação) abre um formulário novo.
    effect(() => {
      const a = this.achado();
      const renova = a?.renova;
      const tipo = TIPOS.find((t) => t.id === renova?.tipo) ?? TIPOS[0];
      this.tipo.set(tipo.id);
      this.marcados.set(renova ? TODOS.filter((id) => renova.ambientes.includes(id)) : TODOS);
      this.validaAte.set(dataEmDias(renova ? Math.min(90, tipo.maxDias) : PRAZO_INICIAL[tipo.id], this.hoje()));
      this.motivo.set('');
    });
  }

  protected dataEm(dias: number): string {
    return dataEmDias(dias, this.hoje());
  }

  /** Trocar o tipo refaz os padrões dele (Ambientes e prazo), como no protótipo. */
  protected escolherTipo(id: string): void {
    this.tipo.set(id);
    this.marcados.set(id === 'falso-positivo' ? TODOS : TODOS.filter((a) => a !== 'producao'));
    this.validaAte.set(dataEmDias(PRAZO_INICIAL[id], this.hoje()));
  }

  protected alternar(ambiente: string): void {
    this.marcados.update((m) => (m.includes(ambiente) ? m.filter((x) => x !== ambiente) : [...m, ambiente]));
  }

  protected textoDoErro(codigo: string): string {
    return ERROS[codigo] ?? 'Não foi possível enviar o pedido. Tente de novo.';
  }

  protected enviarPedido(a: AchadoParaPedido): void {
    if (this.enviando() || this.avaliacao().faltam.length) return;
    this.enviar.emit({
      aplicacaoId: a.aplicacaoId,
      entregaId: a.entregaId ?? null,
      fluxoId: a.fluxoId ?? null,
      achado: { chaveDoTipo: a.chaveDoTipo },
      tipo: this.tipo(),
      ambientes: TODOS.filter((id) => this.marcados().includes(id)),
      validaAte: this.validaAte(),
      motivo: this.motivo().trim(),
      renovaId: a.renova?.id ?? null,
    });
  }

  /** Esc e clique no véu fecham pelo diálogo. */
  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
