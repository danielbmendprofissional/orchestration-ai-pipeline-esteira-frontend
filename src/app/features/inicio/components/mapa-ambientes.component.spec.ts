import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ProjetoDoPainel } from '../../entregas/painel-entregas.tipos';
import { MapaAmbientesComponent } from './mapa-ambientes.component';

const projeto = (app: string, nome: string, extra: Partial<ProjetoDoPainel> = {}): ProjetoDoPainel => ({
  projeto: { id: nome, nome }, aplicacao: { id: app, nome: app }, qa: { estado: 'livre' }, hml: { estado: 'livre' }, prd: { estado: 'livre', versao: '1.0.0' }, ...extra,
});

describe('MapaAmbientesComponent', () => {
  function montar(projetos: ProjetoDoPainel[]) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fx = TestBed.createComponent(MapaAmbientesComponent);
    fx.componentRef.setInput('projetos', projetos);
    fx.detectChanges();
    const el = fx.nativeElement as HTMLElement;
    const clicar = (seletor: string) => {
      el.querySelector<HTMLElement>(seletor)!.click();
      fx.detectChanges();
    };
    const nomes = () => Array.from(el.querySelectorAll('[role="rowheader"]')).map((n) => n.textContent!.trim());
    return { fx, el, clicar, nomes };
  }

  const PROJETOS = [
    projeto('Agenda', 'agenda-api'),
    projeto('Cobrança', 'cobranca-api', { qa: { estado: 'ocupado', entregaId: 'e1', entregaNome: 'Extrato' } }),
    projeto('Cobrança', 'cobranca-web', { qa: { estado: 'bloqueado', entregaId: 'e2', entregaNome: 'Boleto' } }),
    projeto('Portal', 'portal-api', { hml: undefined }),
  ];

  it('mostra só quem tem algo, uma linha por Aplicação, com o pior estado dos Projetos e o link da Entrega', () => {
    const { el, nomes } = montar(PROJETOS);

    expect(el.querySelector('[data-testid="mapa-total"]')!.textContent).toContain('3 aplicações: 1 com algo acontecendo, 2 paradas.');
    expect(nomes()).toEqual(['Cobrança']);
    const celula = el.querySelector<HTMLAnchorElement>('a.m-cel')!;
    expect(celula.textContent!.trim()).toBe('Com problema');
    expect(celula.getAttribute('href')).toBe('/entregas/e2');
  });

  it('as paradas aparecem pelo botão, depois das movimentadas; sem HML diz "não tem"', () => {
    const { el, clicar, nomes } = montar(PROJETOS);

    clicar('[data-testid="mapa-todas"]');

    expect(nomes()).toEqual(['Cobrança', 'Agenda', 'Portal']);
    expect(el.textContent).toContain('não tem');
    expect(el.textContent).toContain('v1.0.0');
  });

  it('a busca acha uma Aplicação parada; o trecho da barra filtra por ambiente e estado', () => {
    const { fx, el, clicar, nomes } = montar(PROJETOS);
    const busca = el.querySelector<HTMLInputElement>('[data-testid="mapa-busca"]')!;

    busca.value = 'age';
    busca.dispatchEvent(new Event('input'));
    fx.detectChanges();
    expect(nomes()).toEqual(['Agenda']);

    clicar('[aria-label="QA: 2 Nada em andamento"]');
    expect(nomes()).toEqual(['Agenda', 'Portal']);
    expect(el.querySelector('[data-testid="mapa-limpar"]')!.textContent).toContain('QA, Nada em andamento');
  });

  it('passar o mouse mostra cada Projeto da Aplicação com a Entrega', () => {
    const { fx, el } = montar(PROJETOS);

    el.querySelector('a.m-cel')!.dispatchEvent(new Event('mouseenter'));
    fx.detectChanges();

    const dica = el.querySelector('[role="tooltip"]')!.textContent!;
    expect(dica).toContain('cobranca-api · Publicando ou esperando aprovação · Extrato');
    expect(dica).toContain('cobranca-web · Com problema · Boleto');
  });
});
