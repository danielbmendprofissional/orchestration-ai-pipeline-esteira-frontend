import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import type { EntregaNaLista } from '../lista-entregas.tipos';
import { EntregasListaPage } from './entregas-lista.page';

@Component({ template: '' })
class Vazia {}

const VALUTO = '019a0000-0000-7000-8000-000000000001';
const PORTAL = '019a0000-0000-7000-8000-000000000002';
const entrega: EntregaNaLista = {
  id: 'e1', nome: 'Pix agendado', aplicacao: { id: VALUTO, nome: 'Valuto' }, situacao: 'aberta', estado: 'em-andamento', vezDe: null,
  atualizadaEm: new Date().toISOString(), liberacao: null, fatias: ['V11'], fluxos: [],
};

describe('[E1c] EntregasListaPage: busca, Aplicações, página e URL', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const el = () => harness.fixture.nativeElement as HTMLElement;
  const q = <T extends Element = HTMLElement>(s: string) => el().querySelector<T>(s);
  const todos = (s: string) => Array.from(el().querySelectorAll<HTMLElement>(s));
  const texto = (n: Element | null | undefined) => n?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const url = () => TestBed.inject(Router).url;
  const estavel = async () => {
    await new Promise((r) => setTimeout(r));
    await harness.fixture.whenStable();
  };

  async function abrir(endereco = '/entregas') {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        provideRouter([{ path: 'entregas', component: EntregasListaPage }, { path: 'entregas/:id', component: Vazia }]),
        { provide: FeatureFlagsService, useValue: { isEnabled: () => false } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create(endereco);
    await estavel();
  }

  const listas = () => http.match((r) => r.url === '/api/v1/entregas');
  const contagens = () => http.match((r) => r.url === '/api/v1/entregas/contagens');

  async function aplicacoes() {
    for (const r of http.match((r) => r.url === '/api/v1/aplicacoes')) {
      r.flush(
        [{ id: VALUTO, nome: 'Valuto', sigla: 'VLT' }, { id: PORTAL, nome: 'Portal do Cliente', sigla: 'PCL' }],
        { headers: new HttpHeaders({ 'X-Page': '1', 'X-Page-Size': '100', 'X-Total-Count': '2', 'X-Total-Pages': '1' }) },
      );
    }
    await estavel();
  }

  /** Responde a lista e as contagens pendentes como se houvesse `total` Entregas na consulta. */
  async function responder(total = 1, pagina = 1) {
    for (const r of contagens()) r.flush({ abertas: total, concluidas: 0, canceladas: 0, todas: total });
    for (const r of listas()) responderLista(r, total, pagina);
    await estavel();
  }

  function responderLista(r: TestRequest, total: number, pagina: number) {
    const paginas = Math.ceil(total / 10);
    r.flush(total && pagina <= paginas ? [entrega] : [], {
      headers: new HttpHeaders({ 'X-Page': String(pagina), 'X-Page-Size': '10', 'X-Total-Count': String(total), 'X-Total-Pages': String(paginas) }),
    });
  }

  const aba = (nome: string) => todos('[data-testid="aba"]').find((b) => texto(b).startsWith(nome))!;
  const botao = (rotulo: string) => q<HTMLButtonElement>(`button[aria-label="${rotulo}"]`)!;
  const campo = () => q<HTMLInputElement>('input[aria-label="Buscar Entrega"]')!;

  async function buscar(valor: string) {
    campo().value = valor;
    campo().dispatchEvent(new Event('change'));
    await estavel();
  }

  async function marcarAplicacao(id: string) {
    if (!q('[data-testid="opcao-aplicacao"]')) {
      q<HTMLButtonElement>('[data-testid="filtro-aplicacao"]')!.click();
      await estavel();
    }
    q<HTMLInputElement>(`[data-testid="opcao-aplicacao"][value="${id}"]`)!.click();
    await estavel();
  }

  it('restaura da URL a aba, a busca, as Aplicações e a página', async () => {
    await abrir(`/entregas?aba=todas&busca=pix&aplicacaoId=${VALUTO}&aplicacaoId=${PORTAL}&pagina=2`);
    await aplicacoes();

    const [lista, ...outrasListas] = listas();
    const [contagem] = contagens();
    expect(outrasListas).toEqual([]);
    expect(lista.request.params.get('grupo')).toBe('todas');
    expect(lista.request.params.get('busca')).toBe('pix');
    expect(lista.request.params.getAll('aplicacaoId')).toEqual([VALUTO, PORTAL]);
    expect(lista.request.headers.get('X-Page')).toBe('2');
    expect(contagem.request.params.get('busca')).toBe('pix');
    expect(contagem.request.params.getAll('aplicacaoId')).toEqual([VALUTO, PORTAL]);

    contagem.flush({ abertas: 25, concluidas: 0, canceladas: 0, todas: 25 });
    responderLista(lista, 25, 2);
    await estavel();
    expect(aba('Todas').getAttribute('aria-pressed')).toBe('true');
    expect(campo().value).toBe('pix');
    expect(texto(q('[data-testid="filtro-aplicacao"]'))).toBe('Valuto +1');
    expect(q('[aria-current="page"]')?.textContent?.trim()).toBe('2');
    expect(texto(q('[data-testid="paginacao-info"]'))).toBe('11–20 de 25');
  });

  it('mudar de página põe a página na URL e pede aquela página', async () => {
    await abrir();
    await responder(25);

    botao('Próxima página').click();
    await estavel();

    expect(url()).toBe('/entregas?pagina=2');
    const [lista] = listas();
    expect(lista.request.headers.get('X-Page')).toBe('2');
  });

  it('buscar põe a busca na URL e volta à página 1', async () => {
    await abrir('/entregas?aba=todas&pagina=2');
    await responder(25, 2);

    await buscar('  pix  ');

    expect(url()).toBe('/entregas?aba=todas&busca=pix');
    const [lista] = listas();
    expect(lista.request.params.get('busca')).toBe('pix');
    expect(lista.request.headers.get('X-Page')).toBe('1');
  });

  it('escolher Aplicações põe aplicacaoId na URL e volta à página 1', async () => {
    await abrir('/entregas?pagina=2');
    await aplicacoes();
    await responder(25, 2);

    await marcarAplicacao(VALUTO);
    expect(url()).toBe(`/entregas?aplicacaoId=${VALUTO}`);
    expect(listas().map((r) => r.request.headers.get('X-Page'))).toEqual(['1']);

    await marcarAplicacao(PORTAL);
    expect(url()).toBe(`/entregas?aplicacaoId=${VALUTO}&aplicacaoId=${PORTAL}`);
    expect(listas().at(-1)!.request.params.getAll('aplicacaoId')).toEqual([VALUTO, PORTAL]);
  });

  it('trocar de aba mantém os filtros e volta à página 1', async () => {
    await abrir('/entregas?busca=pix&pagina=3');
    await responder(25, 3);

    aba('Concluídas').click();
    await estavel();

    expect(url()).toBe('/entregas?aba=concluidas&busca=pix');
    const [lista] = listas();
    expect(lista.request.params.get('busca')).toBe('pix');
    expect(lista.request.headers.get('X-Page')).toBe('1');
  });

  it('a URL que muda por fora (voltar, menu) recarrega com o estado dela', async () => {
    await abrir('/entregas?aba=todas&busca=pix');
    await responder();

    await harness.navigateByUrl('/entregas');
    await estavel();

    const [lista] = listas();
    expect(lista.request.params.get('grupo')).toBe('abertas');
    expect(lista.request.params.has('busca')).toBe(false);
    expect(campo().value).toBe('');
  });

  it('ignora parâmetro inválido na URL', async () => {
    await abrir('/entregas?aba=xyz&pagina=-3&aplicacaoId=nao-e-guid');

    const [lista] = listas();
    expect(lista.request.params.get('grupo')).toBe('abertas');
    expect(lista.request.params.has('aplicacaoId')).toBe(false);
    expect(lista.request.headers.get('X-Page')).toBe('1');
  });

  it('página além da última vai para a última', async () => {
    await abrir('/entregas?pagina=9');
    await responder(25, 9);

    expect(url()).toBe('/entregas?pagina=3');
    const [lista] = listas();
    expect(lista.request.headers.get('X-Page')).toBe('3');
  });

  it('vazio com filtro diz que é do filtro e deixa limpar, mantendo a aba', async () => {
    await abrir('/entregas?aba=todas&busca=zzz');
    await responder(0);
    expect(texto(q('[data-testid="vazio"]'))).toContain('Nenhuma Entrega com esses filtros');

    q<HTMLButtonElement>('[data-testid="limpar-filtros"]')!.click();
    await estavel();

    expect(url()).toBe('/entregas?aba=todas');
    expect(campo().value).toBe('');
  });

  it('se as Aplicações não carregam, avisa e a lista continua', async () => {
    await abrir();
    for (const r of http.match((r) => r.url === '/api/v1/aplicacoes')) r.flush({}, { status: 500, statusText: 'erro' });
    await responder();

    expect(texto(q('[data-testid="aplicacoes-falhou"]'))).toContain('Não foi possível carregar as Aplicações');
    expect(todos('[data-testid="entrega"]')).toHaveLength(1);
  });
});
