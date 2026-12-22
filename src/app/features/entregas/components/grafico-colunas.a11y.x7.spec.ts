import { TestBed } from '@angular/core/testing';
import { GraficoColunasComponent } from './grafico-colunas.component';

describe('[X7] nome acessível do gráfico de colunas', () => {
  const montar = () => {
    const fixture = TestBed.createComponent(GraficoColunasComponent);
    fixture.componentRef.setInput('titulo', 'Publicações por semana');
    fixture.componentRef.setInput('series', [{ nome: 'Publicações', cor: 'red' }]);
    fixture.componentRef.setInput('pontos', [{ semana: '2026-12-14', valores: [2] }, { semana: '2026-12-21', valores: [3] }]);
    fixture.componentRef.setInput('mensagemVazia', 'vazio');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('o nome do grupo é só o título; cada coluna mantém o seu e a tabela sr-only é o equivalente textual', () => {
    const el = montar();
    expect(el.querySelector('svg[role="group"]')!.getAttribute('aria-label')).toBe('Publicações por semana');
    expect(Array.from(el.querySelectorAll('[data-testid="coluna"]')).map((c) => c.getAttribute('aria-label'))).toEqual([
      'Semana de 14/12: Publicações 2',
      'Semana de 21/12: Publicações 3',
    ]);
    const linhas = Array.from(el.querySelectorAll('table.sr-only tbody tr')).map((tr) => Array.from(tr.children).map((c) => c.textContent!.trim()));
    expect(linhas).toEqual([['Semana de 14/12', '2'], ['Semana de 21/12', '3']]);
  });
});
