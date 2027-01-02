import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AvisosDaTela } from './avisos-da-tela';
import { AVISO_CURTO_MS, AVISO_LONGO_MS, PopComponent } from './pop.component';
import { SinoDeAvisosComponent } from './sino-de-avisos.component';

@Component({
  selector: 'est-tela-de-teste',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PopComponent, SinoDeAvisosComponent],
  providers: [AvisosDaTela],
  template: `
    <est-sino-de-avisos />
    @if (ativo()) {
      <est-pop chave="a"><div class="faixa bad"><div><strong>Falhou</strong><p>{{ texto() }}</p><button type="button" data-testid="ver" (click)="vezes = vezes + 1">Ver o erro</button></div></div></est-pop>
    }
  `,
})
class TelaDeTeste {
  readonly ativo = signal(true);
  readonly texto = signal('curto');
  vezes = 0;
}

describe('avisos em pop-up com sino', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const montar = () => {
    const fx = TestBed.createComponent(TelaDeTeste);
    fx.detectChanges();
    const q = <T extends HTMLElement = HTMLElement>(s: string) => (fx.nativeElement as HTMLElement).querySelector<T>(s);
    const passar = (ms: number) => { vi.advanceTimersByTime(ms); fx.detectChanges(); };
    const clicar = (s: string) => { q(s)!.click(); fx.detectChanges(); };
    return { fx, q, passar, clicar, fora: () => q('est-pop')!.classList.contains('fora') };
  };

  it('some em 15 s e continua no sino, com o botão que ainda funciona', () => {
    const { fx, q, passar, clicar, fora } = montar();
    passar(AVISO_CURTO_MS - 1);
    expect(fora()).toBe(false);
    passar(1);
    expect(fora()).toBe(true);
    clicar('[data-testid="sino-de-avisos"]');
    expect(q('[data-testid="aviso-guardado"]')!.textContent).toContain('Falhou');
    clicar('[data-testid="aviso-guardado"] .btn');
    expect(fx.componentInstance.vezes).toBe(1);
    expect(q('[data-testid="sino-de-avisos"]')).toBeNull();
  });

  it('texto grande fica 30 s, e o tempo para com o mouse em cima', () => {
    const fx = TestBed.createComponent(TelaDeTeste);
    fx.componentInstance.texto.set('x'.repeat(200));
    fx.detectChanges();
    const pop = (fx.nativeElement as HTMLElement).querySelector('est-pop')!;
    vi.advanceTimersByTime(AVISO_LONGO_MS - 1000);
    pop.dispatchEvent(new Event('mouseenter'));
    vi.advanceTimersByTime(AVISO_LONGO_MS);
    fx.detectChanges();
    expect(pop.classList.contains('fora')).toBe(false);
    pop.dispatchEvent(new Event('mouseleave'));
    vi.advanceTimersByTime(1000);
    fx.detectChanges();
    expect(pop.classList.contains('fora')).toBe(true);
  });

  it('o X e o botão do próprio pop-up tratam o aviso: nada fica no sino', () => {
    const a = montar();
    a.clicar('[data-testid="fechar-aviso"]');
    expect(a.q('[data-testid="sino-de-avisos"]')).toBeNull();
    const b = montar();
    b.clicar('[data-testid="ver"]');
    expect(b.q('[data-testid="sino-de-avisos"]')).toBeNull();
    expect(b.fora()).toBe(true);
  });

  it('condição que acaba sem a pessoa tratar fica no sino como terminada', () => {
    const { fx, q, clicar } = montar();
    fx.componentInstance.ativo.set(false);
    fx.detectChanges();
    clicar('[data-testid="sino-de-avisos"]');
    expect(q('[data-testid="aviso-terminou"]')).not.toBeNull();
    expect(q('[data-testid="aviso-guardado"] .btn')).toBeNull();
  });

  it('mensagem diferente no mesmo lugar volta a aparecer', () => {
    const { fx, clicar, fora } = montar();
    clicar('[data-testid="fechar-aviso"]');
    fx.componentInstance.texto.set('outro erro');
    fx.detectChanges();
    expect(fora()).toBe(false);
  });
});

@Component({
  selector: 'est-tela-com-andamento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PopComponent, SinoDeAvisosComponent],
  providers: [AvisosDaTela],
  template: `
    <est-sino-de-avisos />
    @if (ativo()) {
      <est-pop andamento chave="flag"><div class="faixa run"><p>Ligando o flag em produção</p></div></est-pop>
    }
  `,
})
class TelaComAndamento {
  readonly ativo = signal(true);
}

describe('aviso de andamento', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('fica no sino enquanto anda e sai sozinho quando termina', () => {
    const fx = TestBed.createComponent(TelaComAndamento);
    fx.detectChanges();
    const sino = () => (fx.nativeElement as HTMLElement).querySelector('[data-testid="sino-de-avisos"]');
    vi.advanceTimersByTime(AVISO_CURTO_MS);
    fx.detectChanges();
    expect(sino()).not.toBeNull();
    fx.componentInstance.ativo.set(false);
    fx.detectChanges();
    expect(sino()).toBeNull();
  });
});
