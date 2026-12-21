import { TestBed } from '@angular/core/testing';
import { AberturaConferenciaComponent } from './abertura-conferencia.component';

describe('[E8] AberturaConferenciaComponent trava por limpeza pendente', () => {
  const montar = (limpezas: unknown[], base: string | null) => {
    const f = TestBed.createComponent(AberturaConferenciaComponent);
    f.componentRef.setInput('vaoJunto', []);
    f.componentRef.setInput('limpezas', limpezas);
    f.componentRef.setInput('gitlabBase', base);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  };

  it('limpeza que bloqueia linka a issue pela base do GitLab', () => {
    const el = montar([{ projeto: 'valuto-api', codigo: 'V16-L', fatia: 'V16', bloqueia: true, issue: { numero: 9, link: '/ws/-/issues/9' } }], 'https://gl.local');
    const a = el.querySelector<HTMLAnchorElement>('[data-testid="limpeza-issue-V16-L-valuto-api"]')!;
    expect(a.getAttribute('href')).toBe('https://gl.local/ws/-/issues/9');
    expect(a.textContent).toContain('#9');
    expect(el.textContent).toContain('bloqueia nova Entrega do Projeto');
  });

  it('sem base ou sem issue não há link; sem pendência não há trava', () => {
    const semBase = montar([{ projeto: 'valuto-api', codigo: 'V16-L', fatia: 'V16', bloqueia: true, issue: { numero: 9, link: '/ws/-/issues/9' } }], null);
    expect(semBase.querySelector('a')).toBeNull();
    expect(semBase.querySelector('[data-testid="limpeza-issue-V16-L-valuto-api"]')?.textContent).toContain('#9');
    const semIssue = montar([{ projeto: 'valuto-api', codigo: 'V16-L', fatia: 'V16', bloqueia: true }], 'https://gl.local');
    expect(semIssue.querySelector('[data-testid="limpeza-issue-V16-L-valuto-api"]')).toBeNull();
    expect(montar([], 'https://gl.local').querySelector('[data-testid="conferencia-limpezas"]')).toBeNull();
  });
});
