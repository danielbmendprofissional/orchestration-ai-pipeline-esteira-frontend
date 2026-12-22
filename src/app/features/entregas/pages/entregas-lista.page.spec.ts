import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import type { EntregaNaLista } from '../lista-entregas.tipos';
import { EntregasListaPage } from './entregas-lista.page';

@Component({ template: '' })
class Vazia {}

const ID = '019a0000-0000-7000-8000-0000000000e1';
const entrega = (extra: Partial<EntregaNaLista> = {}): EntregaNaLista => ({
  id: ID, nome: 'Pix agendado', aplicacao: { id: 'a', nome: 'Valuto' }, situacao: 'aberta', estado: 'aguardando-aprovacao', vezDe: 'aprovador-tecnico',
  atualizadaEm: new Date(Date.now() - 3 * 3_600_000).toISOString(), liberacao: 'nao-iniciada', fatias: ['V11', 'V12'],
  fluxos: [
    { projeto: { id: 'p1', nome: 'valuto-api' }, cancelado: false, estado: 'aguardando-aprovacao', versao: '3.8.0', etapas: [{ etapa: 'abertura', estado: 'concluido' }, { etapa: 'qa', estado: 'aguardando-aprovacao' }, { etapa: 'hml', estado: 'nao-iniciado' }, { etapa: 'prd', estado: 'nao-iniciado' }] },
    { projeto: { id: 'p2', nome: 'valuto-frontend' }, cancelado: false, estado: 'em-andamento', versao: null, etapas: [{ etapa: 'abertura', estado: 'concluido' }, { etapa: 'qa', estado: 'executando' }, { etapa: 'hml', estado: 'nao-iniciado' }, { etapa: 'prd', estado: 'nao-iniciado' }] },
  ],
  ...extra,
});

describe('[E1c] EntregasListaPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let flags: string[];

  const el = () => harness.fixture.nativeElement as HTMLElement;
  const q = <T extends Element = HTMLElement>(s: string) => el().querySelector<T>(s);
  const todos = (s: string) => Array.from(el().querySelectorAll<HTMLElement>(s));
  const texto = (n: Element | null | undefined) => n?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const estavel = async () => {
    await new Promise((r) => setTimeout(r));
    await harness.fixture.whenStable();
  };

  async function abrir(ligadas = ['E1b', 'E1c']) {
    flags = ligadas;
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        provideRouter([{ path: 'entregas', component: EntregasListaPage }, { path: 'entregas/:id', component: Vazia }, { path: 'fatias', component: Vazia }]),
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => flags.includes(c) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/entregas');
    await estavel();
  }

  async function responder(itens: EntregaNaLista[], contagens = { abertas: 3, concluidas: 2, canceladas: 1, todas: 6 }) {
    for (const r of http.match((r) => r.url === '/api/v1/entregas/contagens')) r.flush(contagens);
    for (const r of http.match((r) => r.url === '/api/v1/entregas')) {
      r.flush(itens, { headers: new HttpHeaders({ 'X-Page': '1', 'X-Page-Size': '10', 'X-Total-Count': String(itens.length), 'X-Total-Pages': '1' }) });
    }
    await estavel();
  }

  async function falhar() {
    for (const r of http.match((r) => r.url.startsWith('/api/v1/entregas'))) r.flush({}, { status: 500, statusText: 'erro' });
    await estavel();
  }

  const aba = (nome: string) => todos('[data-testid="aba"]').find((b) => texto(b).startsWith(nome))!;

  it('abre na aba Abertas com as contagens das quatro abas', async () => {
    await abrir();
    const lista = http.match((r) => r.url === '/api/v1/entregas');
    expect(lista.map((r) => r.request.params.get('grupo'))).toEqual(['abertas']);
    lista[0].flush([], { headers: new HttpHeaders({ 'X-Page': '1', 'X-Page-Size': '10', 'X-Total-Count': '0', 'X-Total-Pages': '0' }) });
    await responder([]);

    expect(texto(q('h1'))).toBe('Entregas');
    expect(todos('[data-testid="aba"]').map(texto)).toEqual(['Abertas 3', 'Concluídas 2', 'Canceladas 1', 'Todas 6']);
    expect(aba('Abertas').getAttribute('aria-pressed')).toBe('true');
  });

  it('cada linha traz nome, Aplicação, os Fluxos com as Etapas, o estado, a vez e há quanto tempo', async () => {
    await abrir();
    await responder([entrega()]);

    const linha = q('[data-testid="entrega"]')!;
    expect(texto(linha.querySelector('[data-testid="nome"]'))).toBe('Pix agendado');
    expect(texto(linha.querySelector('[data-testid="aplicacao"]'))).toContain('Valuto');
    const fluxos = Array.from(linha.querySelectorAll('[data-testid="fluxo"]'));
    expect(fluxos.map((f) => texto(f.querySelector('[data-testid="projeto"]')))).toEqual(['valuto-api', 'valuto-frontend']);
    expect(texto(fluxos[0].querySelector('[data-testid="versao"]'))).toBe('v3.8.0');
    expect(fluxos[1].querySelector('[data-testid="versao"]')).toBeNull();
    expect(Array.from(fluxos[0].querySelectorAll('[data-testid="etapa"]')).map((e) => e.getAttribute('title'))).toEqual([
      'Abertura: Concluído', 'QA: Aguardando aprovação', 'HML: Não iniciado', 'PRD: Não iniciado', 'Liberação: Não iniciada',
    ]);
    expect(texto(fluxos[0].querySelector('[data-testid="etapa"]'))).toBe('Abertura: Concluído');
    expect(texto(linha.querySelector('[data-testid="estado"]'))).toContain('Aguardando aprovação');
    expect(texto(linha.querySelector('[data-testid="vez"]'))).toContain('Aprovador técnico');
    expect(texto(linha.querySelector('[data-testid="quando"]'))).toBe('há 3 h');
  });

  it('sem nome mostra os códigos das Fatias; a Cancelada mostra "Cancelada" e não tem vez', async () => {
    await abrir();
    await responder([entrega({ nome: null, estado: 'cancelada', vezDe: null })]);

    expect(texto(q('[data-testid="nome"]'))).toBe('V11, V12');
    expect(texto(q('[data-testid="estado"]'))).toContain('Cancelada');
    expect(texto(q('[data-testid="vez"]'))).toContain('—');
  });

  it('clicar numa linha abre /entregas/<id>', async () => {
    await abrir();
    await responder([entrega()]);
    const linha = q<HTMLAnchorElement>('a[data-testid="entrega"]')!;
    expect(linha.getAttribute('href')).toBe(`/entregas/${ID}`);

    linha.click();
    await estavel();

    expect(TestBed.inject(Router).url).toBe(`/entregas/${ID}`);
  });

  it('enquanto carrega mostra o estado de carregando, também ao trocar de aba, sem a lista antiga', async () => {
    await abrir();
    expect(q('[data-testid="carregando"]')).not.toBeNull();
    expect(q('[data-testid="vazio"]')).toBeNull();
    await responder([entrega()]);
    expect(q('[data-testid="carregando"]')).toBeNull();

    aba('Concluídas').click();
    await estavel();

    expect(q('[data-testid="carregando"]')).not.toBeNull();
    expect(todos('[data-testid="entrega"]')).toEqual([]);
    expect(aba('Concluídas').getAttribute('aria-pressed')).toBe('true');
    expect(http.match((r) => r.url === '/api/v1/entregas').map((r) => r.request.params.get('grupo'))).toEqual(['concluidas']);
  });

  it('sem resultado mostra o vazio da aba', async () => {
    await abrir();
    await responder([]);

    expect(texto(q('[data-testid="vazio"]'))).toContain('Nenhuma Entrega aberta');
    expect(q('[role="alert"]')).toBeNull();
  });

  it('com erro da API mostra o erro, sem a lista antiga, e deixa tentar de novo', async () => {
    await abrir();
    await responder([entrega()]);
    aba('Todas').click();
    await estavel();
    await falhar();

    expect(texto(q('[role="alert"]'))).toContain('Não foi possível carregar as Entregas');
    expect(todos('[data-testid="entrega"]')).toEqual([]);
    expect(q('[data-testid="vazio"]')).toBeNull();

    q<HTMLButtonElement>('[data-testid="tentar-de-novo"]')!.click();
    await estavel();
    await responder([entrega()]);
    expect(q('[role="alert"]')).toBeNull();
    expect(todos('[data-testid="entrega"]')).toHaveLength(1);
  });

  it('"Escolher Fatias" leva a /fatias só quando o Painel está ligado', async () => {
    await abrir(['E1b', 'E1c', 'P1']);
    await responder([]);

    expect(q('[data-testid="escolher-fatias"]')?.getAttribute('href')).toBe('/fatias');
  });

  it('sem o Painel ligado não há "Escolher Fatias"', async () => {
    await abrir();
    await responder([]);

    expect(q('h1')).not.toBeNull();
    expect(q('[data-testid="escolher-fatias"]')).toBeNull();
  });
});
