import { TestBed } from '@angular/core/testing';
import { LiberacaoAcompanhamentoComponent, type FlagEmAcompanhamento } from './liberacao-acompanhamento.component';

const flag = (fatia: string, parcial: Partial<FlagEmAcompanhamento> = {}): FlagEmAcompanhamento => ({ fatia, projeto: 'valuto-api', ligado: true, estado: 'aplicado', pipeline: null, ...parcial });

describe('[ADR-0029] LiberacaoAcompanhamentoComponent', () => {
  const montar = (flags: FlagEmAcompanhamento[]) => {
    const fixture = TestBed.createComponent(LiberacaoAcompanhamentoComponent);
    fixture.componentRef.setInput('flags', flags);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };
  const linhas = (raiz: HTMLElement) => Array.from(raiz.querySelectorAll('[data-testid="flag-linha"]'));

  it('uma linha por Fatia e Projeto, com o link da pipeline quando há', () => {
    const raiz = montar([flag('B5', { pipeline: 'https://gitlab.com/g/p/-/pipelines/7' }), flag('B5', { projeto: 'valuto-web' })]);
    expect(linhas(raiz).length).toBe(2);
    expect(linhas(raiz)[0].querySelector('a')!.getAttribute('href')).toBe('https://gitlab.com/g/p/-/pipelines/7');
    expect(linhas(raiz)[1].querySelector('a')).toBeNull();
  });

  it('pagina de 5 em 5', () => {
    const raiz = montar(Array.from({ length: 7 }, (_, i) => flag(`B${i}`)));
    expect(linhas(raiz).length).toBe(5);
  });
});
