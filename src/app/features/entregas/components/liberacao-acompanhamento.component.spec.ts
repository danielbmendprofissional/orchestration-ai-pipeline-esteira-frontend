import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LiberacaoAcompanhamentoComponent, type FlagEmAcompanhamento } from './liberacao-acompanhamento.component';

const flag = (fatia: string, parcial: Partial<FlagEmAcompanhamento> = {}): FlagEmAcompanhamento => ({ fatia, projeto: 'valuto-api', ligado: true, estado: 'aplicado', pipeline: null, ...parcial });

describe('[ADR-0029] LiberacaoAcompanhamentoComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  const montar = (flags: FlagEmAcompanhamento[]) => {
    const fixture = TestBed.createComponent(LiberacaoAcompanhamentoComponent);
    fixture.componentRef.setInput('flags', flags);
    fixture.componentRef.setInput('aplicacaoId', 'a1');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };
  const linhas = (raiz: HTMLElement) => Array.from(raiz.querySelectorAll('[data-testid="flag-linha"]'));

  it('uma linha por Fatia e Projeto, com o link da pipeline quando há', () => {
    const raiz = montar([flag('B5', { pipeline: 'https://gitlab.com/g/p/-/pipelines/7' }), flag('B5', { projeto: 'valuto-web' })]);
    expect(linhas(raiz).length).toBe(2);
    expect(linhas(raiz)[0].querySelector('a.link-aud')!.getAttribute('href')).toBe('https://gitlab.com/g/p/-/pipelines/7');
    expect(linhas(raiz)[1].querySelector('a.link-aud')).toBeNull();
  });

  it('cada linha tem Abrir Fatia, para o Painel com a Fatia aberta', () => {
    const link = montar([flag('B5')]).querySelector('[data-testid="abrir-fatia"]')!;
    expect(link.getAttribute('href')).toBe('/fatias?aplicacao=a1&fatia=B5');
  });

  it('Desligar na espera: a linha sem pipeline diz quem está esperando, sem link', () => {
    const raiz = montar([flag('B5', { ligado: false, estado: 'aplicando', projeto: 'valuto-web', pipeline: 'https://gitlab.com/g/p/-/pipelines/9' }), flag('B5', { ligado: false, estado: 'aplicando' })]);
    expect(linhas(raiz)[1].textContent).toContain('Aguardando o valuto-web para desligar');
    expect(linhas(raiz)[1].querySelector('a.link-aud')).toBeNull();
  });

  it('pagina de 5 em 5', () => {
    const raiz = montar(Array.from({ length: 7 }, (_, i) => flag(`B${i}`)));
    expect(linhas(raiz).length).toBe(5);
  });
});
