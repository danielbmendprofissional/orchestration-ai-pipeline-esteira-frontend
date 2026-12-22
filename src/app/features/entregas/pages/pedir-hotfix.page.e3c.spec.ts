import { HttpErrorResponse } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AplicacoesApiService } from '../../aplicacoes/aplicacoes-api.service';
import { AberturaApiService } from '../abertura-api.service';
import type { Abertura } from '../abertura.tipos';
import { HotfixesPedidosApiService } from '../hotfixes-pedidos-api.service';
import { PedirHotfixPage } from './pedir-hotfix.page';

const API = 'p-api';
const FRONT = 'p-front';
const abertura = (podeAbrir = true): Abertura => ({
  aplicacaoId: 'a1',
  projetos: [
    { id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] },
    { id: FRONT, nome: 'valuto-frontend', repositorio: 'frontend', versaoEmProducao: '2.0.3', dependeDe: [API] },
  ],
  fatias: [],
  permissoes: { podeAbrir },
  avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
});

describe('[E3c] PedirHotfixPage', () => {
  const abrirApi = { obter: vi.fn(), abrir: vi.fn() };
  const aplicacoes = { listar: vi.fn() };
  const hotfixes = { pedir: vi.fn(), listar: vi.fn(), aprovar: vi.fn(), reprovar: vi.fn(), reabrir: vi.fn() };
  let harness: RouterTestingHarness;

  const el = () => harness.fixture.nativeElement as HTMLElement;
  const q = <T extends Element = HTMLElement>(s: string) => el().querySelector<T>(`[data-testid="${s}"]`);
  const texto = (n: Element | null) => n?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const estavel = async () => {
    await new Promise((r) => setTimeout(r));
    await harness.fixture.whenStable();
  };
  const escrever = async (motivo: string) => {
    const campo = q<HTMLTextAreaElement>('motivo')!;
    campo.value = motivo;
    campo.dispatchEvent(new Event('input'));
    await estavel();
  };
  const pedir = async () => {
    q<HTMLButtonElement>('pedir')!.click();
    await estavel();
  };

  async function abrir(ab: Abertura = abertura()) {
    abrirApi.obter.mockReset().mockResolvedValue(ab);
    aplicacoes.listar.mockReset().mockResolvedValue({ itens: [{ id: 'a1', nome: 'Valuto', ativa: true }, { id: 'a2', nome: 'Portal', ativa: true }], total: 2, totalPaginas: 1, pagina: 1, tamanho: 100 });
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([{ path: 'entregas/pedir-hotfix', component: PedirHotfixPage }]),
        { provide: AberturaApiService, useValue: abrirApi },
        { provide: AplicacoesApiService, useValue: aplicacoes },
        { provide: HotfixesPedidosApiService, useValue: hotfixes },
      ],
    });
    harness = await RouterTestingHarness.create('/entregas/pedir-hotfix');
    await estavel();
  }

  beforeEach(() => {
    hotfixes.pedir.mockReset().mockResolvedValue({ issue: 154, linkIssue: 'https://gitlab/i/154', projetoId: API, motivo: 'Erro 500 no extrato', executor: 'agente' });
  });

  it('mostra Aplicação, Projetos da Aplicação e o patch previsto sobre a versão em produção', async () => {
    await abrir();
    expect(texto(q('titulo'))).toContain('Pedir hotfix');
    expect(Array.from(q<HTMLSelectElement>('projeto')!.options).map((o) => o.textContent!.trim())).toEqual(['valuto-api', 'valuto-frontend']);
    expect(texto(q('versao-prevista'))).toContain('v3.7.0');
    expect(texto(q('versao-prevista'))).toContain('v3.7.1');
  });

  it('o botão Pedir hotfix fica desligado, com o motivo no title, enquanto o motivo está vazio', async () => {
    await abrir();
    const b = q<HTMLButtonElement>('pedir')!;
    expect(b.disabled).toBe(true);
    expect(b.title).toBe('Falta: informe o motivo do hotfix');
    await escrever('   ');
    expect(b.disabled).toBe(true);
    await escrever('Erro 500 no extrato');
    expect(b.disabled).toBe(false);
  });

  it('pede com Projeto, motivo aparado e executor agente (padrão)', async () => {
    await abrir();
    await escrever('  Erro 500 no extrato  ');
    await pedir();
    expect(hotfixes.pedir).toHaveBeenCalledWith('a1', { projetoId: API, motivo: 'Erro 500 no extrato', executor: 'agente' });
  });

  it('com executor agente, depois de criar mostra o link da issue e a frase pronta com issue, branch hotfix/*, main, TDD, /code-review, MR citando a issue e sem mergear [critério 25]', async () => {
    await abrir();
    await escrever('Erro 500 no extrato');
    await pedir();
    expect(q<HTMLAnchorElement>('link-issue')!.getAttribute('href')).toBe('https://gitlab/i/154');
    expect(texto(q('link-issue'))).toContain('#154');
    const frase = texto(q('frase'));
    expect(frase).toContain('#154');
    expect(frase).toContain('Valuto');
    expect(frase).toContain('hotfix/154');
    expect(frase).toContain('main');
    expect(frase).toContain('TDD');
    expect(frase).toContain('/code-review');
    expect(frase).toMatch(/MR.*cit.*#154/);
    expect(frase).toMatch(/não mergeie/i);
    expect(q('copiar')).not.toBeNull();
    expect(q('passos')).not.toBeNull();
  });

  it('com executor humano, mostra os passos da correção e não mostra a frase [critério 25]', async () => {
    hotfixes.pedir.mockResolvedValue({ issue: 155, linkIssue: 'https://gitlab/i/155', projetoId: API, motivo: 'm', executor: 'humano' });
    await abrir();
    await escrever('m');
    q<HTMLInputElement>('executor-humano')!.click();
    await estavel();
    await pedir();
    expect(hotfixes.pedir).toHaveBeenCalledWith('a1', expect.objectContaining({ executor: 'humano' }));
    expect(q('frase')).toBeNull();
    expect(q('copiar')).toBeNull();
    expect(texto(q('passos'))).toContain('hotfix/*');
    expect(texto(q('passos'))).toContain('main');
  });

  it('recusa da API (hotfix.projeto-invalido) mostra a mensagem e mantém o formulário', async () => {
    hotfixes.pedir.mockRejectedValue(new HttpErrorResponse({ status: 422, error: { errors: [{ code: 'hotfix.projeto-invalido', message: 'O Projeto não pertence à Aplicação ou está inativo.', type: 'Validation' }] } }));
    await abrir();
    await escrever('m');
    await pedir();
    expect(texto(q('erro-dominio'))).toContain('Projeto');
    expect(q('pedido-registrado')).toBeNull();
    expect(q('motivo')).not.toBeNull();
  });

  it('sem permissão (podeAbrir falso) diz o motivo e não deixa pedir', async () => {
    await abrir(abertura(false));
    await escrever('m');
    expect(q('sem-permissao')).not.toBeNull();
    expect(q<HTMLButtonElement>('pedir')!.disabled).toBe(true);
  });

  it('falha ao carregar a Aplicação mostra erro com Tentar de novo', async () => {
    abrirApi.obter.mockReset().mockRejectedValue(new Error('x'));
    aplicacoes.listar.mockReset().mockResolvedValue({ itens: [{ id: 'a1', nome: 'Valuto', ativa: true }], total: 1, totalPaginas: 1, pagina: 1, tamanho: 100 });
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideRouter([{ path: 'entregas/pedir-hotfix', component: PedirHotfixPage }]),
        { provide: AberturaApiService, useValue: abrirApi }, { provide: AplicacoesApiService, useValue: aplicacoes }, { provide: HotfixesPedidosApiService, useValue: hotfixes },
      ],
    });
    harness = await RouterTestingHarness.create('/entregas/pedir-hotfix');
    await estavel();
    expect(q('erro')).not.toBeNull();
    expect(q('tentar-de-novo')).not.toBeNull();
  });
});
