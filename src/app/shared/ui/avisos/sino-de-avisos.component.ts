import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBell, lucideCircleAlert, lucideClock, lucideExternalLink, lucideInfo, lucideX } from '@ng-icons/lucide';
import { AvisosDaTela, type AvisoGuardado } from './avisos-da-tela';

/** O sino ao lado do título: guarda os avisos da tela até a pessoa tratar cada um. Sem aviso, não aparece. */
@Component({
  selector: 'est-sino-de-avisos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideBell, lucideCircleAlert, lucideClock, lucideExternalLink, lucideInfo, lucideX })],
  host: { class: 'sino-dos-avisos', '(document:click)': 'aoClicarFora($event)', '(keydown.escape)': 'aberto.set(false)' },
  template: `
    @if (tela.guardados(); as avisos) {
      @if (avisos.length) {
        <div class="sino-wrap">
          <button type="button" class="sino" data-testid="sino-de-avisos" [attr.aria-label]="'Avisos desta tela: ' + avisos.length" [attr.aria-expanded]="aberto()" (click)="aberto.set(!aberto())">
            <ng-icon name="lucideBell" size="16" aria-hidden="true" /><span class="bolinha" aria-hidden="true">{{ avisos.length }}</span>
          </button>
          @if (aberto()) {
            <div class="avisos" data-testid="avisos-guardados">
              <div class="av-h">Avisos desta tela</div>
              @for (a of avisos; track a.chave) {
                <div class="av-i" [class]="'tom-' + a.tom" data-testid="aviso-guardado">
                  <ng-icon [name]="a.tom === 'bad' ? 'lucideCircleAlert' : a.tom === 'run' && !a.terminou ? 'lucideClock' : 'lucideInfo'" class="i" aria-hidden="true" />
                  <div class="av-texto">
                    <strong>{{ a.titulo }}</strong>
                    @if (a.texto) { <p>{{ a.texto }}</p> }
                    @if (a.terminou) { <p data-testid="aviso-terminou">Já terminou.</p> }
                    @if (a.link) {
                      <a class="btn g sm" [href]="a.link" target="_blank" rel="noopener noreferrer" (click)="tela.tirar(a.chave)">{{ a.acao }}<ng-icon name="lucideExternalLink" class="i" aria-hidden="true" /></a>
                    } @else if (a.agir) {
                      <button type="button" class="btn g sm" (click)="agir(a)">{{ a.acao }}</button>
                    }
                  </div>
                  <button type="button" class="pop-x" [attr.aria-label]="'Tirar o aviso: ' + a.titulo" (click)="tirar($event, a.chave)"><ng-icon name="lucideX" size="14" aria-hidden="true" /></button>
                </div>
              }
            </div>
          }
        </div>
      }
    }
  `,
})
export class SinoDeAvisosComponent {
  protected readonly tela = inject(AvisosDaTela);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly aberto = signal(false);

  protected agir(aviso: AvisoGuardado): void {
    this.aberto.set(false);
    aviso.agir?.();
    this.tela.tirar(aviso.chave);
  }

  protected tirar(evento: Event, chave: string): void {
    // O item some antes de o clique chegar ao documento: sem isto, a lista fecharia.
    evento.stopPropagation();
    this.tela.tirar(chave);
  }

  protected aoClicarFora(evento: Event): void {
    if (this.aberto() && !this.elemento.contains(evento.target as Node)) this.aberto.set(false);
  }
}
