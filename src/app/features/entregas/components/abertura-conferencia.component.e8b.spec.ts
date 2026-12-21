import { TestBed } from '@angular/core/testing';
import { AberturaConferenciaComponent } from './abertura-conferencia.component';

describe('[E8b] AberturaConferenciaComponent mostra idade e Vencida nas limpezas', () => {
  const montar = (limpezas: unknown[]) => {
    const f = TestBed.createComponent(AberturaConferenciaComponent);
    f.componentRef.setInput('vaoJunto', []);
    f.componentRef.setInput('limpezas', limpezas);
    f.componentRef.setInput('gitlabBase', null);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  };
  const item = { projeto: 'valuto-api', codigo: 'V16-L', fatia: 'V16', bloqueia: true };

  it('mostra "há N dias" e o badge Vencida com ícone e texto', () => {
    const el = montar([{ ...item, idadeDias: 41, vencida: true }]);
    const li = el.querySelector('[data-testid="limpeza-V16-L-valuto-api"]')!;
    expect(li.textContent).toContain('há 41 dias');
    expect(li.querySelector('[data-testid="limpeza-vencida-V16-L-valuto-api"]')?.textContent).toContain('Vencida');
  });

  it('dentro do prazo mostra só a idade; sem idadeDias (flag off) não mostra nada novo', () => {
    const dentro = montar([{ ...item, idadeDias: 1, vencida: false }]);
    expect(dentro.textContent).toContain('há 1 dia');
    expect(dentro.querySelector('[data-testid="limpeza-vencida-V16-L-valuto-api"]')).toBeNull();
    const off = montar([item]);
    expect(off.textContent).not.toContain('há ');
    expect(off.textContent).not.toContain('Vencida');
  });
});
