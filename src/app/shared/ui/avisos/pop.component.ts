import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterEveryRender, booleanAttribute, computed, inject, input, signal, untracked } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { AvisosDaTela, type AvisoGuardado } from './avisos-da-tela';

export const AVISO_CURTO_MS = 15_000;
export const AVISO_LONGO_MS = 30_000;
const TEXTO_LONGO = 110;

/**
 * Um aviso em pop-up: some sozinho (15 s; 30 s se o texto é grande), o tempo para com o mouse ou o teclado em cima.
 * Quem interage (X ou o botão do aviso) resolve o aviso; quem só deixa o tempo passar o encontra no sino.
 */
@Component({
  selector: 'est-pop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideX })],
  host: {
    class: 'pop',
    '[class.fora]': 'fora()',
    '(mouseenter)': 'pausar()',
    '(mouseleave)': 'retomar()',
    '(focusin)': 'pausar()',
    '(focusout)': 'retomar()',
    '(click)': 'aoClicar($event)',
  },
  template: `
    <div class="pop-corpo"><ng-content /></div>
    <button type="button" class="pop-x" data-testid="fechar-aviso" aria-label="Fechar aviso" (click)="resolver()"><ng-icon name="lucideX" size="14" aria-hidden="true" /></button>
    <div class="tempo" aria-hidden="true"><i [style.animation-duration.ms]="duracao()" [style.animation-play-state]="parado() ? 'paused' : 'running'"></i></div>
  `,
})
export class PopComponent {
  /** Identifica o aviso no sino: o mesmo aviso de novo não duplica. */
  readonly chave = input.required<string>();
  /** Aviso de algo em andamento: quando termina, sai também do sino (ADR-0023). */
  readonly andamento = input(false, { transform: booleanAttribute });

  private readonly tela = inject(AvisosDaTela, { optional: true });
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly dispensado = signal(false);
  protected readonly parado = signal(false);
  private readonly longo = signal(false);
  protected readonly duracao = computed(() => (this.longo() ? AVISO_LONGO_MS : AVISO_CURTO_MS));
  protected readonly fora = computed(() => this.dispensado());

  private relogio: ReturnType<typeof setTimeout> | undefined;
  private resta: number | null = null;
  private desde = 0;
  private resolvido = false;
  private ultimo = '';
  private dito = '';

  constructor() {
    afterEveryRender(() => untracked(() => this.ler()));
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.relogio);
      if (this.resolvido || !this.ultimo) return;
      if (this.andamento()) this.tela?.tirar(this.chave());
      else this.tela?.encerrar(this.chave());
    });
  }

  /** Lê o aviso como está na tela: é o que o sino mostra. */
  private ler(): void {
    const corpo = this.elemento.querySelector<HTMLElement>('.pop-corpo');
    if (!corpo) return;
    const copia = corpo.cloneNode(true) as HTMLElement;
    const forte = copia.querySelector('strong, b');
    const titulo = limpo(forte?.textContent);
    forte?.remove();
    copia.querySelectorAll('button, a, .sr-only').forEach((n) => n.remove());
    copia.querySelectorAll('li').forEach((n) => n.append('. '));
    const texto = limpo(copia.textContent);
    if (!titulo && !texto) return;
    // Mensagem diferente no mesmo lugar é aviso novo: volta a aparecer, com o tempo cheio.
    if (this.dito && this.dito !== titulo + texto) {
      this.resolvido = false;
      this.resta = null;
      this.dispensado.set(false);
    }
    this.dito = titulo + texto;
    if (this.resta === null) {
      this.longo.set((titulo + texto).length > TEXTO_LONGO);
      this.resta = this.duracao();
      this.contar();
    }
    if (this.resolvido) return;
    const botao = corpo.querySelector<HTMLElement>('button, a[href]');
    const link = botao instanceof HTMLAnchorElement ? botao.getAttribute('href') : null;
    const tom: AvisoGuardado['tom'] = corpo.querySelector('.bad') ? 'bad' : corpo.querySelector('.run') ? 'run' : 'cinza';
    const acao = botao ? limpo(semLeitura(botao)) : null;
    const assinatura = JSON.stringify([this.chave(), titulo, texto, tom, acao, link]);
    if (assinatura === this.ultimo) return;
    this.ultimo = assinatura;
    this.tela?.guardar({
      chave: this.chave(), titulo: titulo || texto, texto: titulo ? texto : '', tom, acao, link, terminou: false,
      agir: botao && !link ? () => botao.click() : null,
    });
  }

  private contar(): void {
    clearTimeout(this.relogio);
    this.desde = Date.now();
    this.relogio = setTimeout(() => this.dispensado.set(true), this.resta ?? AVISO_CURTO_MS);
  }

  protected pausar(): void {
    if (this.parado() || this.resta === null) return;
    this.parado.set(true);
    clearTimeout(this.relogio);
    this.resta = Math.max(0, this.resta - (Date.now() - this.desde));
  }

  protected retomar(): void {
    if (!this.parado()) return;
    this.parado.set(false);
    this.contar();
  }

  protected resolver(): void {
    this.resolvido = true;
    clearTimeout(this.relogio);
    this.dispensado.set(true);
    this.tela?.tirar(this.chave());
  }

  protected aoClicar(evento: Event): void {
    const alvo = (evento.target as HTMLElement).closest('.pop-corpo button, .pop-corpo a[href]');
    if (alvo) this.resolver();
  }
}

function limpo(texto: string | null | undefined): string {
  return (texto ?? '').replace(/\s+/g, ' ').trim();
}

function semLeitura(no: HTMLElement): string {
  const copia = no.cloneNode(true) as HTMLElement;
  copia.querySelectorAll('.sr-only').forEach((n) => n.remove());
  return copia.textContent ?? '';
}
