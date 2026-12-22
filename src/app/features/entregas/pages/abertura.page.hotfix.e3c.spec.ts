import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { AplicacoesApiService } from '../../aplicacoes/aplicacoes-api.service';
import { AberturaApiService } from '../abertura-api.service';
import { HotfixesPedidosApiService } from '../hotfixes-pedidos-api.service';
import type { Abertura } from '../abertura.tipos';
import type { HotfixPedido } from '../hotfixes-pedidos.tipos';
import { AberturaPage } from './abertura.page';

const PODE = { podeAprovar: false, podeReprovar: false, podeReabrir: false, podeAbrirEntrega: true, autoaprovacao: false };
const pedido = (issue: number, projeto: { id: string; nome: string }, over: Partial<HotfixPedido> = {}): HotfixPedido => ({
  aplicacao: { id: 'a1', nome: 'Valuto' }, issue, motivo: `Motivo ${issue}`, linkIssue: null, projeto, executor: 'agente', pedidoPor: null, pedidoEm: null,
  estado: 'pronto-para-entrega', mr: { repositorio: null, iid: 70 + issue, titulo: 't', estado: 'merged', branch: `hotfix/${issue}`, link: null, statusPipeline: null },
  entregaId: null, permissoes: PODE, decisaoEmAndamento: null, ...over,
});
const abertura: Abertura = {
  aplicacaoId: 'a1',
  projetos: [
    { id: 'p-api', nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] },
    { id: 'p-front', nome: 'valuto-frontend', repositorio: 'front', versaoEmProducao: '2.0.3', dependeDe: [] },
  ],
  fatias: [], permissoes: { podeAbrir: true }, avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
};
const erroDaApi = (status: number, code: string) => new HttpErrorResponse({ status, error: { errors: [{ code, message: 'x', type: 'Failure' }] } });

describe('[E3c] AberturaPage · tipo Hotfix', () => {
  const api = { obter: vi.fn(), abrir: vi.fn() };
  const aplicacoes = { listar: vi.fn() };
  const hotfixes = { listar: vi.fn(), abrirEntrega: vi.fn() };

  const montar = async (flags: string[] = ['E3c'], query: Record<string, string> = {}) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AberturaApiService, useValue: api },
        { provide: AplicacoesApiService, useValue: aplicacoes },
        { provide: HotfixesPedidosApiService, useValue: hotfixes },
        { provide: FeatureFlagsService, useValue: { isEnabled: (f: string) => flags.includes(f) } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
      ],
    });
    const fx = TestBed.createComponent(AberturaPage);
    fx.detectChanges();
    await assentar(fx);
    return fx;
  };
  const assentar = async (fx: { detectChanges: () => void }) => { await new Promise((r) => setTimeout(r, 0)); fx.detectChanges(); await new Promise((r) => setTimeout(r, 0)); fx.detectChanges(); };
  const q = (fx: { nativeElement: unknown }, id: string) => (fx.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const qa = (fx: { nativeElement: unknown }, id: string) => Array.from((fx.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
  const escolherHotfix = async (fx: Awaited<ReturnType<typeof montar>>) => { (q(fx, 'tipo-hotfix') as HTMLInputElement).click(); await assentar(fx); };

  beforeEach(() => {
    api.obter.mockReset().mockResolvedValue(abertura);
    api.abrir.mockReset();
    aplicacoes.listar.mockReset().mockResolvedValue({ itens: [{ id: 'a1', nome: 'Valuto', ativa: true }], total: 1, totalPaginas: 1, pagina: 1, tamanho: 100 });
    hotfixes.listar.mockReset().mockResolvedValue({
      itens: [
        pedido(151, { id: 'p-api', nome: 'valuto-api' }),
        pedido(152, { id: 'p-front', nome: 'valuto-frontend' }, { estado: 'mr-aberta', permissoes: { ...PODE, podeAbrirEntrega: false } }),
        pedido(153, { id: 'p-front', nome: 'valuto-frontend' }),
      ],
      avisos: [{ aplicacao: { id: 'a1', nome: 'Valuto' }, codigo: 'sem-issue', mensagem: 'MR sem issue citada' }],
    });
    hotfixes.abrirEntrega.mockReset().mockResolvedValue('e-novo');
  });

  it('flag desligada: o radio Hotfix fica desabilitado e a Abertura segue como hoje (critério 28)', async () => {
    const fx = await montar([]);
    expect((q(fx, 'tipo-hotfix') as HTMLInputElement).disabled).toBe(true);
    expect(q(fx, 'motivo-hotfix')).not.toBeNull();
    expect(hotfixes.listar).not.toHaveBeenCalled();
  });

  it('flag ligada: o radio Hotfix fica habilitado e Normal segue marcado', async () => {
    const fx = await montar();
    expect((q(fx, 'tipo-hotfix') as HTMLInputElement).disabled).toBe(false);
    expect((q(fx, 'tipo-normal') as HTMLInputElement).checked).toBe(true);
    expect(q(fx, 'hotfix-prontos')).toBeNull();
  });

  it('ao escolher Hotfix lista só os pedidos Prontos, sem tabela de Fatias nem tipo da mudança (critério 26)', async () => {
    const fx = await montar();
    await escolherHotfix(fx);
    expect(qa(fx, 'hotfix-opcao').map((e) => e.textContent)).toEqual([expect.stringContaining('Motivo 151'), expect.stringContaining('Motivo 153')]);
    expect(q(fx, 'qtd-fatias')).toBeNull();
    expect(q(fx, 'resumo')).toBeNull();
  });

  it('mostra a versão patch prevista de cada pedido e os avisos sem bloquear', async () => {
    const fx = await montar();
    await escolherHotfix(fx);
    expect(q(fx, 'hotfix-versao-151')!.textContent).toContain('patch → v3.7.1');
    expect(q(fx, 'hotfix-versao-153')!.textContent).toContain('patch → v2.0.4');
    expect(q(fx, 'hotfix-aviso')!.textContent).toContain('MR sem issue citada');
    expect(q(fx, 'faixa-bloqueio')).toBeNull();
  });

  it('sem pedido Pronto mostra o vazio com o caminho para pedir', async () => {
    hotfixes.listar.mockResolvedValue({ itens: [], avisos: [] });
    const fx = await montar();
    await escolherHotfix(fx);
    expect(q(fx, 'hotfix-vazio')).not.toBeNull();
  });

  it('falha ao ler os pedidos mostra erro com tentar de novo', async () => {
    hotfixes.listar.mockRejectedValueOnce(new Error('x'));
    const fx = await montar();
    await escolherHotfix(fx);
    expect(q(fx, 'hotfix-erro-carga')).not.toBeNull();
    (q(fx, 'hotfix-tentar-de-novo') as HTMLButtonElement).click();
    await assentar(fx);
    expect(q(fx, 'hotfix-erro-carga')).toBeNull();
    expect(qa(fx, 'hotfix-opcao').length).toBe(2);
  });

  it('o botão só habilita com um pedido escolhido; abre pelo POST e vai à Entrega', async () => {
    const fx = await montar();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await escolherHotfix(fx);
    const botao = q(fx, 'abrir') as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    expect(botao.title).toContain('Falta');
    (q(fx, 'hotfix-escolher-151') as HTMLInputElement).click();
    await assentar(fx);
    expect(botao.disabled).toBe(false);
    botao.click();
    await assentar(fx);
    expect(hotfixes.abrirEntrega).toHaveBeenCalledWith('a1', 151);
    expect(api.abrir).not.toHaveBeenCalled();
    expect(navegar).toHaveBeenCalledWith(['/entregas', 'e-novo']);
  });

  it('recusa da API aparece pelo code, o botão continua e não navega', async () => {
    hotfixes.abrirEntrega.mockRejectedValue(erroDaApi(409, 'entrega.main-vermelha'));
    const fx = await montar();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await escolherHotfix(fx);
    (q(fx, 'hotfix-escolher-151') as HTMLInputElement).click();
    await assentar(fx);
    (q(fx, 'abrir') as HTMLButtonElement).click();
    await assentar(fx);
    expect(q(fx, 'hotfix-erro')!.textContent).toContain('main');
    expect(navegar).not.toHaveBeenCalled();
    expect((q(fx, 'abrir') as HTMLButtonElement).disabled).toBe(false);
  });

  it('?hotfix=<issue>&aplicacao=<id> (do botão Abrir Entrega do bloco) já abre no tipo Hotfix com o pedido escolhido', async () => {
    const fx = await montar(['E3c'], { hotfix: '153', aplicacao: 'a1' });
    expect((q(fx, 'tipo-hotfix') as HTMLInputElement).checked).toBe(true);
    expect((q(fx, 'hotfix-escolher-153') as HTMLInputElement).checked).toBe(true);
    expect((q(fx, 'abrir') as HTMLButtonElement).disabled).toBe(false);
  });

  it('voltar para Normal volta a mostrar as Fatias', async () => {
    const fx = await montar();
    await escolherHotfix(fx);
    (q(fx, 'tipo-normal') as HTMLInputElement).click();
    await assentar(fx);
    expect(q(fx, 'qtd-fatias')).not.toBeNull();
    expect(q(fx, 'hotfix-prontos')).toBeNull();
  });
});
