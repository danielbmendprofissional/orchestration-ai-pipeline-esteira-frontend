import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MenuLateralComponent } from './menu-lateral.component';

describe('[E3b] MenuLateralComponent com contador', () => {
  function montar(contadores: Record<string, number>) {
    TestBed.configureTestingModule({ imports: [MenuLateralComponent], providers: [provideRouter([])] });
    const f = TestBed.createComponent(MenuLateralComponent);
    f.componentRef.setInput('itens', [{ rotulo: 'Início', icone: 'lucideHouse', caminho: '/' }, { rotulo: 'Aguardando você', icone: 'lucideInbox', caminho: '/aguardando' }]);
    f.componentRef.setInput('contadores', contadores);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it('mostra o número no item que tem contador e o anuncia por texto ("N decisões")', () => {
    const raiz = montar({ '/aguardando': 3 });
    const link = raiz.querySelector('a[href="/aguardando"]') as HTMLElement;
    expect(link.querySelector('[data-testid="contador-menu"]')?.textContent?.trim()).toBe('3');
    expect(link.textContent).toContain('3 decisões');
    expect(raiz.querySelector('a[href="/"] [data-testid="contador-menu"]')).toBeNull();
  });

  it('contador zero não aparece', () => {
    const raiz = montar({ '/aguardando': 0 });
    expect(raiz.querySelector('[data-testid="contador-menu"]')).toBeNull();
  });
});
