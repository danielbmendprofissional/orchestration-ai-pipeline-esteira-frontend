import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideFastForward, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { dataBr, dataEmDias, diasAte } from '../../excecoes/excecoes.apresentacao';
import { MOTIVO_MAXIMO_DO_ATALHO, MOTIVO_MINIMO_DO_ATALHO, NOME_MAXIMO_DO_ATALHO, PRAZO_MAXIMO_DO_ATALHO, type ProjetoDoAtalho } from '../entregas.apresentacao';
import type { OrdemDoAtalho } from '../entregas.tipos';


/**
 * Gaveta do Atalho: o que pular em cada Projeto da Entrega (vem tudo marcado), quem ordenou, motivo e, se a pessoa quiser,
 * aceitar de antemão os achados bloqueantes (Exceção em lote, validade de até 90 dias). Burra: não chama a API; emite a ordem
 * pronta. O erro da API chega pronto, em `role="alert"`. Pular o QA leva o HML junto: a imagem nasce no QA.
 */
@Component({
  selector: 'est-atalho-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports],
  providers: [provideIcons({ lucideFastForward, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="gaveta en-gaveta">
        <div data-testid="atalho" class="flex h-full min-h-0 flex-col">
          <div class="g-corpo">
            <header class="dh">
              <div class="min-w-0">
                <span class="pill run"><ng-icon name="lucideFastForward" class="i" aria-hidden="true" />Atalho</span>
                <h2 hlmSheetTitle>Pular etapas até a produção</h2>
              </div>
              <button type="button" class="x" data-testid="atalho-fechar" aria-label="Fechar" (click)="cancelar.emit()">
                <ng-icon name="lucideX" size="16" aria-hidden="true" />
              </button>
            </header>

            <div data-testid="atalho-avisos">
              <p hlmSheetDescription class="txt">
                O Atalho <b>não pula o gate de segurança</b> sem Exceção e <b>não pula a trava de dependência</b> da Liberação. Na produção a ordem continua: primeiro a API, depois quem depende dela. Ligar o flag é um segundo ato.
              </p>
            </div>

            <div class="box tw" style="margin-top:12px">
              <table data-testid="atalho-etapas">
                <thead><tr><th>Pular</th><th>QA</th>@if (temHml()) { <th>HML</th> }</tr></thead>
                <tbody>
                  @for (p of projetos(); track p.fluxoId) {
                    <tr>
                      <td>{{ p.nome }}</td>
                      <td>@if (p.qa) { <input type="checkbox" [attr.data-testid]="'atalho-qa-' + p.fluxoId" [attr.aria-label]="'Pular QA de ' + p.nome" [checked]="marcado(p.fluxoId, 'qa')" (change)="alternar(p, 'qa')" /> }</td>
                      @if (temHml()) { <td>@if (p.hml) { <input type="checkbox" [attr.data-testid]="'atalho-hml-' + p.fluxoId" [attr.aria-label]="'Pular HML de ' + p.nome" [checked]="marcado(p.fluxoId, 'hml')" (change)="alternar(p, 'hml')" /> }</td> }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            @if (temHml()) { <p class="cont">A imagem nasce no QA: quem pula o QA também pula o HML.</p> }
            @if (marcadas() < total()) {
              <button type="button" class="link-aud" data-testid="atalho-marcar-tudo" (click)="marcarTudo()">Marcar tudo de novo</button>
            }
            <div class="resumo" data-testid="atalho-resumo" style="margin-top:12px;padding:12px 14px">
              @for (l of resumo(); track l.nome) { <div class="txt" style="margin:0"><b>{{ l.nome }}</b>: {{ l.texto }}</div> }
            </div>

            <label class="rotc" for="atalho-ordenado-por">Quem ordenou (obrigatório)</label>
            <input id="atalho-ordenado-por" data-testid="atalho-ordenado-por" type="text" class="campo2" list="atalho-pessoas" [attr.maxlength]="nomeMaximo" placeholder="Escolha alguém da aplicação ou digite o nome" [value]="ordenadoPor()" (input)="ordenadoPor.set($any($event.target).value)" />
            <datalist id="atalho-pessoas">@for (p of pessoas(); track p) { <option [value]="p"></option> }</datalist>

            <label class="rotc" for="atalho-motivo">Motivo (obrigatório)</label>
            <textarea id="atalho-motivo" data-testid="atalho-motivo" rows="4" class="campo2" [attr.maxlength]="motivoMaximo" aria-describedby="atalho-contador" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
            <p id="atalho-contador" data-testid="atalho-contador" class="cont">
              {{ motivo().length }} / {{ motivoMaximo }}@if (faltamNoMotivo() > 0) { · faltam {{ faltamNoMotivo() }} para o mínimo de {{ motivoMinimo }} }
            </p>

            <label class="check" for="atalho-bloqueantes">
              <input id="atalho-bloqueantes" data-testid="atalho-bloqueantes" type="checkbox" [checked]="aceitar()" (change)="aceitar.set($any($event.target).checked)" />
              <span>Aceitar todos os achados bloqueantes de uma vez (Exceção em lote: cada tipo vira uma Exceção individual, com prazo, nome e motivo)</span>
            </label>

            @if (aceitar()) {
              <label class="rotc" for="atalho-validade">Exceções válidas até</label>
              <input id="atalho-validade" type="date" data-testid="atalho-validade" class="campo2 data" [attr.max]="dataMaxima()" [attr.aria-invalid]="erroDaData() ? 'true' : null" aria-describedby="atalho-validade-msg" [value]="validaAte()" (input)="validaAte.set($any($event.target).value)" />
              <p id="atalho-validade-msg" class="cont">
                @if (erroDaData()) {
                  <span data-testid="atalho-validade-erro" class="ruim">{{ erroDaData() }}</span>
                } @else {
                  No máximo {{ prazoMaximo }} dias; depois disso os achados voltam a bloquear.
                }
              </p>
            }

            <p class="txt">A Esteira posta o motivo e o nome na MR da Fatia.</p>

            @if (erro(); as mensagem) {
              <p data-testid="atalho-erro" role="alert" class="faixa bad mt-4">{{ mensagem }}</p>
            }
          </div>
          <div class="g-pe">
            <button type="button" class="btn g esq" data-testid="atalho-cancelar" (click)="cancelar.emit()">Cancelar</button>
            <button type="button" class="btn p" data-testid="atalho-confirmar" [disabled]="enviando() || faltam().length > 0" [attr.title]="faltam().length ? 'Falta: ' + faltam().join('; ') : null" (click)="confirmar()">
              <ng-icon name="lucideFastForward" class="i" aria-hidden="true" />{{ enviando() ? 'Pulando…' : rotuloDoBotao() }}
            </button>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class AtalhoGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** Os Projetos em que a pessoa pode pular alguma etapa. */
  readonly projetos = input<readonly ProjetoDoAtalho[]>([]);
  protected readonly temHml = computed(() => this.projetos().some((p) => p.hml));
  /** "fluxoId:etapa" marcadas. Só o que ainda está na tabela conta. */
  private readonly escolhas = signal<ReadonlySet<string>>(new Set());
  private readonly todas = computed(() => this.projetos().flatMap((p) => (['qa', 'hml'] as const).filter((e) => p[e]).map((e) => `${p.fluxoId}:${e}`)));
  protected readonly total = computed(() => this.todas().length);
  protected readonly marcadas = computed(() => this.todas().filter((k) => this.escolhas().has(k)).length);
  protected readonly rotuloDoBotao = computed(() => {
    const n = this.marcadas();
    if (!n) return 'Pular';
    return n === this.total() ? 'Pular tudo até a produção' : `Pular ${n} ${n === 1 ? 'etapa' : 'etapas'}`;
  });
  protected readonly resumo = computed(() => this.projetos().map((p) => {
    const ainda = (['qa', 'hml'] as const).filter((e) => p[e]);
    const fora = ainda.filter((e) => this.escolhas().has(`${p.fluxoId}:${e}`)).map((e) => e.toUpperCase());
    const roda = ainda.find((e) => !this.escolhas().has(`${p.fluxoId}:${e}`));
    return { nome: p.nome, texto: `${fora.length ? 'pula ' + fora.join(' e ') : 'não pula nada'}, ${roda ? 'roda ' + roda.toUpperCase() : 'vai para a produção'}` };
  }));

  protected marcado(fluxoId: string, etapa: 'qa' | 'hml'): boolean {
    return this.escolhas().has(`${fluxoId}:${etapa}`);
  }

  protected alternar(projeto: ProjetoDoAtalho, etapa: 'qa' | 'hml'): void {
    const novas = new Set(this.escolhas());
    const chave = `${projeto.fluxoId}:${etapa}`;
    if (novas.has(chave)) {
      novas.delete(chave);
      if (etapa === 'hml') novas.delete(`${projeto.fluxoId}:qa`);
    } else {
      novas.add(chave);
      if (etapa === 'qa' && projeto.hml) novas.add(`${projeto.fluxoId}:hml`);
    }
    this.escolhas.set(novas);
  }

  protected marcarTudo(): void {
    this.escolhas.set(new Set(this.todas()));
  }

  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);
  /** "Hoje" da tela (os prazos são de calendário); injetável para teste. */
  readonly hoje = input<Date>(new Date());

  readonly enviar = output<OrdemDoAtalho>();
  readonly cancelar = output<void>();

  protected readonly nomeMaximo = NOME_MAXIMO_DO_ATALHO;
  protected readonly motivoMinimo = MOTIVO_MINIMO_DO_ATALHO;
  protected readonly motivoMaximo = MOTIVO_MAXIMO_DO_ATALHO;
  protected readonly prazoMaximo = PRAZO_MAXIMO_DO_ATALHO;

  /** Nomes das pessoas com papel na aplicação: sugestão, o nome digitado também vale. */
  readonly pessoas = input<string[]>([]);
  protected readonly ordenadoPor = signal('');
  protected readonly motivo = signal('');
  protected readonly aceitar = signal(false);
  protected readonly validaAte = signal('');

  protected readonly dataMaxima = computed(() => dataEmDias(PRAZO_MAXIMO_DO_ATALHO, this.hoje()));
  protected readonly faltamNoMotivo = computed(() => Math.max(0, MOTIVO_MINIMO_DO_ATALHO - this.motivo().trim().length));
  protected readonly erroDaData = computed(() => {
    if (!this.aceitar()) return '';
    const v = this.validaAte();
    if (!v) return 'Escolha a data';
    const dias = diasAte(v, this.hoje());
    if (dias < 1) return 'Precisa ser depois de hoje';
    if (dias > PRAZO_MAXIMO_DO_ATALHO) return `No máximo ${PRAZO_MAXIMO_DO_ATALHO} dias (até ${dataBr(this.dataMaxima())})`;
    return '';
  });
  /** Para o botão desativado dizer o que falta. */
  protected readonly faltam = computed(() =>
    [
      !this.marcadas() && 'marque ao menos uma etapa',
      !this.ordenadoPor().trim() && 'informe quem ordenou',
      this.faltamNoMotivo() > 0 && `escreva o motivo (mínimo de ${MOTIVO_MINIMO_DO_ATALHO} caracteres)`,
      this.erroDaData() && 'ajuste a validade',
    ].filter((f): f is string => !!f),
  );

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (!this.aberta()) return;
      this.ordenadoPor.set('');
      this.motivo.set('');
      this.aceitar.set(false);
      this.validaAte.set('');
      // Vem tudo marcado: o padrão é pular até a produção. A tela atualizando não desfaz a escolha.
      untracked(() => this.marcarTudo());
    });
  }

  protected confirmar(): void {
    if (this.enviando() || this.faltam().length) return;
    const fluxos = this.projetos()
      .map((p) => ({ fluxoId: p.fluxoId, etapas: (['qa', 'hml'] as const).filter((e) => p[e] && this.marcado(p.fluxoId, e)) }))
      .filter((f) => f.etapas.length);
    const base = { ordenadoPor: this.ordenadoPor().trim(), motivo: this.motivo().trim(), aceitarBloqueantes: this.aceitar(), fluxos };
    this.enviar.emit(this.aceitar() ? { ...base, validaAte: this.validaAte() } : base);
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
