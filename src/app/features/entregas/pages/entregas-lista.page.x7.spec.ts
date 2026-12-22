import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { EntregasListaPage } from './entregas-lista.page';

const VALUTO = '019a0000-0000-7000-8000-000000000001';
const PORTAL = '019a0000-0000-7000-8000-000000000002';
const pagina = (p: string, total: string, paginas: string) => ({ headers: new HttpHeaders({ 'X-Total-Count': total, 'X-Total-Pages': paginas, 'X-Page': p, 'X-Page-Size': '10' }) });

describe('[X7] voltar do Painel restaura a consulta da Lista', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const el = () => harness.fixture.nativeElement as HTMLElement;
  const q = <T extends Element = HTMLElement>(s: string) => el().querySelector<T>(s);
  const todos = (s: string) => Array.from(el().querySelectorAll<HTMLElement>(s));
  const texto = (n: Element) => n.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const url = () => TestBed.inject(Router).url;
  const estavel = async () => {
    await new Promise((r) => setTimeout(r));
    await harness.fixture.whenStable();
  };
  const visao = (nome: string) => todos('[data-testid="visao"]').find((b) => texto(b) === nome)!;
  const abaPressionada = () => todos('[data-testid="aba"]').filter((b) => b.getAttribute('aria-pressed') === 'true').map(texto);
  const busca = () => q<HTMLInputElement>('input[type="search"]')!.value;

  async function abrir(endereco: string) {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        provideRouter([{ path: 'entregas', component: EntregasListaPage }]),
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => ['E1b', 'E1c', 'X2'].includes(c) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create(endereco);
    await estavel();
    for (const r of http.match((r) => r.url === '/api/v1/aplicacoes')) {
      r.flush([{ id: VALUTO, nome: 'Valuto', sigla: 'VLT' }, { id: PORTAL, nome: 'Portal', sigla: 'PRT' }], { headers: new HttpHeaders({ 'X-Page': '1', 'X-Page-Size': '100', 'X-Total-Count': '2', 'X-Total-Pages': '1' }) });
    }
    await estavel();
  }

  /** Responde a lista pendente (3 páginas) e devolve os parâmetros do pedido. */
  async function responderLista() {
    const reqs = http.match((r) => r.url === '/api/v1/entregas');
    for (const r of reqs) r.flush([], pagina(r.request.headers.get('X-Page')!, '25', '3'));
    for (const r of http.match((r) => r.url === '/api/v1/entregas/contagens')) r.flush({ abertas: 25, concluidas: 25, canceladas: 25, todas: 25 });
    await estavel();
    expect(reqs.length).toBe(1);
    return { params: reqs[0].request.params, pagina: reqs[0].request.headers.get('X-Page') };
  }

  async function irAoPainel() {
    visao('Painel').click();
    await estavel();
  }

  async function voltarALista() {
    visao('Lista').click();
    await estavel();
  }

  async function marcarNoFiltro(id: string) {
    q<HTMLButtonElement>('[data-testid="filtro-aplicacao"]')!.click();
    await estavel();
    q<HTMLInputElement>(`[data-testid="opcao-aplicacao"][value="${id}"]`)!.click();
    await estavel();
  }

  it('critério 8: ida e volta pela alternância restaura busca, aba e página', async () => {
    await abrir(`/entregas?aba=todas&busca=pix&aplicacaoId=${VALUTO}&pagina=2`);
    await responderLista();
    await irAoPainel();
    expect(url()).toBe(`/entregas?aplicacaoId=${VALUTO}&visao=painel`);
    await voltarALista();

    expect(url()).toBe(`/entregas?aba=todas&busca=pix&aplicacaoId=${VALUTO}&pagina=2`);
    const pedido = await responderLista();
    expect(pedido.params.get('grupo')).toBe('todas');
    expect(pedido.params.get('busca')).toBe('pix');
    expect(pedido.pagina).toBe('2');
    expect(busca()).toBe('pix');
    expect(abaPressionada()).toEqual(['Todas 25']);
  });

  it('critério 9: filtro de Aplicação trocado no Painel volta na Lista com busca e aba, na página 1', async () => {
    await abrir('/entregas?aba=concluidas&busca=pix&pagina=3');
    await responderLista();
    await irAoPainel();
    await marcarNoFiltro(PORTAL);
    await voltarALista();

    expect(url()).toBe(`/entregas?aba=concluidas&busca=pix&aplicacaoId=${PORTAL}`);
    const pedido = await responderLista();
    expect(pedido.params.getAll('aplicacaoId')).toEqual([PORTAL]);
    expect(pedido.params.get('busca')).toBe('pix');
    expect(pedido.pagina).toBe('1');
    expect(busca()).toBe('pix');
    expect(abaPressionada()).toEqual(['Concluídas 25']);
  });

  it('critério 9: "Limpar filtros" no Painel tira só a Aplicação; a Lista volta com busca e aba, na página 1', async () => {
    await abrir(`/entregas?aba=todas&busca=pix&aplicacaoId=${VALUTO}&pagina=2`);
    await responderLista();
    await irAoPainel();
    q<HTMLButtonElement>('[data-testid="limpar-filtros"]')!.click();
    await estavel();
    await voltarALista();

    expect(url()).toBe('/entregas?aba=todas&busca=pix');
  });
});
