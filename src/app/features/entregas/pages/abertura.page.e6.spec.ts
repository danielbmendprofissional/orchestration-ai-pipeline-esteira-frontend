import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AplicacoesApiService } from '../../aplicacoes/aplicacoes-api.service';
import { AberturaApiService } from '../abertura-api.service';
import type { Abertura, FatiaDaAbertura } from '../abertura.tipos';
import { AberturaPage } from './abertura.page';

const API = 'p-api';
const FRONT = 'p-front';
const fatia = (codigo: string, extra: Partial<FatiaDaAbertura> = {}): FatiaDaAbertura => ({
  codigo, titulo: `Fatia ${codigo}`, projetos: [FRONT], flag: true, risco: 'baixo', dependeDe: [], emEntrega: false, entregaId: null, ...extra,
});
const abertura = (over: Partial<Abertura> = {}): Abertura => ({
  aplicacaoId: 'a1',
  projetos: [
    { id: FRONT, nome: 'valuto-frontend', repositorio: 'frontend', versaoEmProducao: '2.0.3', dependeDe: [API] },
    { id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] },
  ],
  fatias: [fatia('V6'), fatia('V7', { projetos: [API, FRONT] }), fatia('V8', { projetos: [API], flag: false, risco: 'alto' }), fatia('V15', { projetos: [API] })],
  permissoes: { podeAbrir: true },
  avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
  ...over,
});

describe('[E6] AberturaPage: rollback e Fatia a limpar', () => {
  const api = { obter: vi.fn(), abrir: vi.fn() };
  const aplicacoes = { listar: vi.fn() };

  const montar = async (query: Record<string, string> = { fatias: 'V6,V7' }) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AberturaApiService, useValue: api },
        { provide: AplicacoesApiService, useValue: aplicacoes },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
      ],
    });
    const fx = TestBed.createComponent(AberturaPage);
    fx.detectChanges();
    await assentar(fx);
    return fx;
  };
  /** Zoneless: promessa de mock não entra no `whenStable`; cede o turno e renderiza. */
  const assentar = async (fx: { detectChanges: () => void }) => {
    await new Promise((r) => setTimeout(r, 0));
    fx.detectChanges();
  };
  const el = (fx: { nativeElement: unknown }) => fx.nativeElement as HTMLElement;
  const q = (fx: { nativeElement: unknown }, id: string) => el(fx).querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const botao = (fx: { nativeElement: unknown }) => q(fx, 'abrir') as HTMLButtonElement;
  const digitar = (fx: Awaited<ReturnType<typeof montar>>, nome: string) => {
    const campo = q(fx, 'nome') as HTMLInputElement;
    campo.value = nome;
    campo.dispatchEvent(new Event('input'));
    fx.detectChanges();
  };

  beforeEach(() => {
    api.obter.mockReset();
    api.abrir.mockReset().mockResolvedValue('e-novo');
    aplicacoes.listar.mockReset().mockResolvedValue({ itens: [{ id: 'a1', nome: 'Valuto', ativa: true }], total: 1, pagina: 1, tamanhoPagina: 20, totalPaginas: 1 });
  });

  it('Projeto em rollback: marca o Fluxo, bloqueia o botão e diz o motivo', async () => {
    api.obter.mockResolvedValue(abertura({ projetos: [
      { id: FRONT, nome: 'valuto-frontend', repositorio: 'frontend', versaoEmProducao: '2.0.3', dependeDe: [API] },
      { id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [], emRollback: true },
    ] }));
    const fx = await montar({ fatias: 'V7' });
    digitar(fx, 'Cartões');

    expect(q(fx, 'em-rollback-valuto-api')!.textContent).toContain('em rollback');
    expect(q(fx, 'em-rollback-valuto-frontend')).toBeNull();
    expect(botao(fx).disabled).toBe(true);
    expect(botao(fx).title).toBe('Falta: valuto-api está em rollback: espere o rollback terminar (ou reexecute, se falhou)');
  });

  it('Fatia a limpar: marca a linha, bloqueia o botão e diz o motivo', async () => {
    api.obter.mockResolvedValue(abertura({ fatias: [fatia('V9', { aLimpar: true })] }));
    const fx = await montar({ fatias: 'V9' });
    digitar(fx, 'Cartões');

    expect(q(fx, 'a-limpar-V9')!.textContent).toContain('a limpar');
    expect(botao(fx).disabled).toBe(true);
    expect(botao(fx).title).toBe('Falta: a Fatia V9 foi cancelada e a limpeza dela ainda não terminou');
  });

  it('sem rollback nem Fatia a limpar: nenhuma marca e o botão abre', async () => {
    api.obter.mockResolvedValue(abertura());
    const fx = await montar({ fatias: 'V6' });
    digitar(fx, 'Cartões');

    expect(q(fx, 'a-limpar-V6')).toBeNull();
    expect(el(fx).querySelector('[data-testid^="em-rollback-"]')).toBeNull();
    expect(botao(fx).disabled).toBe(false);
  });
});
