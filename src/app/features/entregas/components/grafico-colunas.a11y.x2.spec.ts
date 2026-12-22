import { TestBed } from '@angular/core/testing';
import { GraficoColunasComponent } from './grafico-colunas.component';

describe('[X2] estrutura ARIA do gráfico de colunas', () => {
  const montar = () => {
    const fixture = TestBed.createComponent(GraficoColunasComponent);
    fixture.componentRef.setInput('titulo', 'Publicações por semana');
    fixture.componentRef.setInput('series', [{ nome: 'Publicações', cor: 'red' }]);
    fixture.componentRef.setInput('pontos', [{ semana: '2026-12-14', valores: [2] }, { semana: '2026-12-21', valores: [3] }]);
    fixture.componentRef.setInput('mensagemVazia', 'vazio');
    fixture.detectChanges();
    return fixture;
  };

  it('o svg é um grupo (não role=img) e cada coluna é uma imagem rotulada e focável, sem foco aninhado em role=img', () => {
    const el = montar().nativeElement as HTMLElement;
    const svg = el.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('group');
    expect(svg.getAttribute('aria-label')).toContain('Publicações por semana');
    const colunas = Array.from(el.querySelectorAll('[data-testid="coluna"]'));
    expect(colunas).toHaveLength(2);
    for (const c of colunas) {
      expect(c.getAttribute('role')).toBe('img');
      expect(c.getAttribute('aria-label')).toContain('Semana de');
      expect(c.querySelector('[tabindex]')).toBeNull();
    }
    expect(el.querySelector('[role="img"] [role="img"]')).toBeNull();
  });

  it('o tooltip ativo é ligado à coluna por aria-describedby; sem tooltip não há referência solta', () => {
    const fixture = montar();
    const el = fixture.nativeElement as HTMLElement;
    const col = el.querySelector<SVGGElement>('[data-testid="coluna"]')!;
    expect(col.hasAttribute('aria-describedby')).toBe(false);
    col.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    const tip = el.querySelector('[role="tooltip"]')!;
    expect(tip.id).toBeTruthy();
    expect(col.getAttribute('aria-describedby')).toBe(tip.id);
  });
});
