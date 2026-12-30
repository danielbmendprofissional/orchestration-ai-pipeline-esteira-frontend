import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideClock, lucideLock, lucideShield } from '@ng-icons/lucide';
import type { ResultadoComando } from '../aplicacoes.service';
import type { AlterarPoliticaRequest, Politica } from '../aplicacoes.tipos';

type Severidade = 'critica' | 'alta' | 'media' | 'baixa';

const AMBIENTES = [
  { id: 'review', rotulo: 'Review' },
  { id: 'qa', rotulo: 'QA' },
  { id: 'hml', rotulo: 'HML' },
  { id: 'producao', rotulo: 'PRD' },
] as const;
const SEVERIDADES: { id: Severidade; rotulo: string; cor: string }[] = [
  { id: 'critica', rotulo: 'Crítica', cor: 'var(--bad)' },
  { id: 'alta', rotulo: 'Alta', cor: 'var(--run)' },
  { id: 'media', rotulo: 'Média', cor: 'var(--color-sev-media)' },
  { id: 'baixa', rotulo: 'Baixa', cor: 'var(--low)' },
];

interface Linha {
  critica: string;
  alta: string;
  media: string;
  baixa: string;
  modo: string;
}

/**
 * Aba Política de segurança: limites de achados por severidade e o modo (avisa/bloqueia) de cada Ambiente.
 * Em `qa`, `hml` e `producao` o modo é sempre `bloqueia` e Crítica e Alta nascem em 0; só o admin (MOR) muda esses
 * dois limites. Quem recusa o que não pode é a API.
 */
@Component({
  selector: 'est-politica-aba',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, RouterLink],
  providers: [provideIcons({ lucideChevronRight, lucideClock, lucideLock, lucideShield })],
  template: `
    @if (!podeEditar()) {
      <div class="so-leitura"><ng-icon class="i" name="lucideLock" aria-hidden="true" />Somente leitura · quem altera: Aprovador técnico ou MOR</div>
    }
    @if (erro(); as mensagem) {
      <p class="erro-tx" role="alert">{{ mensagem }}</p>
    }
    <div class="box tw">
      <table class="pol">
        <thead>
          <tr>
            <th><span class="dic" title="Número = quantas passam sem exceção (0 = nenhuma). Vazio = sem limite.">Máximo sem exceção</span></th>
            @for (a of ambientes; track a.id) {
              <th>{{ a.rotulo }}<small [class.endu]="alterada(a.id)">{{ afrouxada(a.id) ? 'afrouxada' : alterada(a.id) ? 'endurecida' : 'padrão' }}</small></th>
            }
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Modo</td>
            @for (a of ambientes; track a.id) {
              <td>
                @if (a.id === 'review') {
                  <span class="seg" role="group" aria-label="Modo no review">
                    @for (m of ['avisa', 'bloqueia']; track m) {
                      <button type="button" [class.on]="valor('review', 'modo') === m" [attr.aria-pressed]="valor('review', 'modo') === m" [disabled]="!podeEditar()" (click)="definirModo(m)">{{ m === 'avisa' ? 'Avisa' : 'Bloqueia' }}</button>
                    }
                  </span>
                } @else {
                  <span class="travado" style="font-family:inherit;font-size:13px" [title]="'Piso fixo: em ' + a.rotulo + ' sempre bloqueia'">Bloqueia <ng-icon class="i" name="lucideLock" aria-hidden="true" /></span>
                }
              </td>
            }
          </tr>
          @for (s of severidades; track s.id) {
            <tr>
              <td><span class="sevn"><i class="dotc" [style.--c]="s.cor"></i>{{ s.rotulo }}</span></td>
              @for (a of ambientes; track a.id) {
                <td>
                  @if (travado(a.id, s.id)) {
                    <span class="travado" [title]="'Só o admin muda o limite de ' + s.rotulo + ' em ' + a.rotulo">{{ valor(a.id, s.id) || 'sem limite' }} <ng-icon class="i" name="lucideLock" aria-hidden="true" /></span>
                  } @else {
                    <input
                      class="inp"
                      type="number"
                      min="0"
                      [placeholder]="valor(a.id, 'modo') === 'avisa' ? 'só avisa' : 'sem limite'"
                      [attr.aria-label]="'Máximo de ' + s.rotulo + ' sem exceção em ' + a.rotulo"
                      [value]="valor(a.id, s.id)"
                      [disabled]="!podeEditar() || valor(a.id, 'modo') === 'avisa'"
                      (input)="digitar(a.id, s.id, $any($event.target).value)"
                    />
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <div class="links">
      <p class="obs"><ng-icon class="i" name="lucideLock" aria-hidden="true" /><span class="dic" title="Em QA, HML e produção o padrão é nenhuma crítica nem alta sem exceção; no review só avisa.">Limites de crítica e alta</span>: qualquer um com acesso endurece; só o admin aumenta crítica e alta.</p>
      @if (excecoes()) {
        <a class="link-aud" routerLink="/excecoes"><ng-icon class="i" name="lucideShield" aria-hidden="true" />Exceções<ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></a>
      }
      @if (auditoria()) {
        <a class="link-aud" routerLink="/auditoria" [queryParams]="{ app: aplicacaoId(), cat: 'politica' }"><ng-icon class="i" name="lucideClock" aria-hidden="true" />Quem mudou a política: ver na auditoria<ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></a>
      }
    </div>
  `,
})
export class PoliticaAbaComponent {
  readonly politicas = input.required<Politica[]>();
  readonly podeEditar = input(false);
  readonly ehAdmin = input(false);
  readonly erro = input<string | null>(null);
  readonly salvar = input.required<(ambiente: string, pedido: AlterarPoliticaRequest) => Promise<ResultadoComando>>();
  /** Links da tela; ausentes quando a área está desligada. */
  readonly aplicacaoId = input('');
  readonly auditoria = input(false);
  readonly excecoes = input(false);

  protected readonly ambientes = AMBIENTES;
  protected readonly severidades = SEVERIDADES;
  readonly salvando = signal(false);
  private readonly edicoes = signal<Record<string, Partial<Linha>>>({});

  /** Há algo digitado diferente do que veio da API. */
  readonly sujo = computed(() => this.alterados().length > 0);

  private alterados(): string[] {
    return Object.entries(this.edicoes())
      .filter(([ambiente, linha]) => Object.entries(linha).some(([campo, texto]) => texto !== this.original(ambiente, campo as keyof Linha)))
      .map(([ambiente]) => ambiente);
  }

  /** Fora de `review`, só o admin muda Crítica e Alta. */
  protected travado(ambiente: string, severidade: Severidade): boolean {
    return !this.ehAdmin() && ambiente !== 'review' && (severidade === 'critica' || severidade === 'alta');
  }

  private original(ambiente: string, campo: keyof Linha): string {
    const bruto = this.politicas().find((p) => p.ambiente === ambiente)?.[campo];
    return bruto === null || bruto === undefined ? '' : String(bruto);
  }

  protected valor(ambiente: string, campo: keyof Linha): string {
    return this.edicoes()[ambiente]?.[campo] ?? this.original(ambiente, campo);
  }

  /** Crítica ou Alta acima do padrão fora do review. */
  protected afrouxada(ambiente: string): boolean {
    return ambiente !== 'review' && (['critica', 'alta'] as const).some((c) => this.valor(ambiente, c) !== '0');
  }

  /** Qualquer diferença do padrão da Esteira. */
  protected alterada(ambiente: string): boolean {
    const review = ambiente === 'review';
    const padrao: Linha = { modo: review ? 'avisa' : 'bloqueia', critica: review ? '' : '0', alta: review ? '' : '0', media: '', baixa: '' };
    return (Object.keys(padrao) as (keyof Linha)[]).some((c) => this.valor(ambiente, c) !== padrao[c]);
  }

  protected digitar(ambiente: string, campo: keyof Linha, texto: string): void {
    this.edicoes.update((e) => ({ ...e, [ambiente]: { ...e[ambiente], [campo]: texto } }));
  }

  /** Só o review escolhe o modo; "avisa" não tem limite. */
  protected definirModo(modo: string): void {
    this.digitar('review', 'modo', modo);
    if (modo === 'avisa') for (const s of SEVERIDADES) this.digitar('review', s.id, '');
  }

  descartar(): void {
    this.edicoes.set({});
  }

  private limite(ambiente: string, severidade: Severidade): number | null {
    const texto = this.valor(ambiente, severidade).trim();
    return texto === '' ? null : Number(texto);
  }

  /** Grava só os ambientes alterados, um a um; para no primeiro que a API recusar. */
  async gravar(): Promise<void> {
    this.salvando.set(true);
    try {
      for (const ambiente of this.alterados()) {
        const resultado = await this.salvar()(ambiente, {
          critica: this.limite(ambiente, 'critica'),
          alta: this.limite(ambiente, 'alta'),
          media: this.limite(ambiente, 'media'),
          baixa: this.limite(ambiente, 'baixa'),
          modo: this.valor(ambiente, 'modo'),
        });
        if (!resultado.ok) return;
        this.edicoes.update((e) => Object.fromEntries(Object.entries(e).filter(([chave]) => chave !== ambiente)));
      }
    } finally {
      this.salvando.set(false);
    }
  }
}
