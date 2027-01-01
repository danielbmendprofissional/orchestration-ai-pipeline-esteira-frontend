import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { TempoRealService } from '../../../core/tempo-real/tempo-real.service';
import type { EventoTempoReal } from '../../../core/tempo-real/tempo-real.tipos';
import { AnalisesService } from '../analises.service';
import { EntregasApiService } from '../entregas-api.service';
import type { Entrega, EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { HotfixesPedidosApiService } from '../hotfixes-pedidos-api.service';
import type { HotfixPedido } from '../hotfixes-pedidos.tipos';
import { NotasApiService } from '../notas-api.service';
import { EntregaPage } from './entrega.page';

const etapa = (nome: string, estado: string): EntregaEtapa => ({ etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-22T10:00:00Z' });
const PERM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };
const fluxo = (over: Partial<EntregaFluxo> = {}): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'patch', sha: 'abc1234', estado: 'em-andamento', permissoes: PERM,
  etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'concluido')], fatias: [], ...over,
});
const entrega = (over: Partial<Entrega> = {}): Entrega => ({
  id: 'e1', aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-12-22T10:00:00Z', estado: 'concluida', vezDe: null, fluxos: [fluxo()], tipo: 'hotfix', ...over,
});
const pedido = (over: Partial<HotfixPedido> = {}): HotfixPedido => ({
  aplicacao: { id: 'a1', nome: 'Valuto' }, issue: 151, motivo: 'Erro 500 no extrato', linkIssue: 'https://git.exemplo/issues/151', projeto: { id: 'p1', nome: 'valuto-api' }, executor: 'agente',
  pedidoPor: { nome: 'Ana' }, pedidoEm: null, estado: 'pronto-para-entrega', entregaId: 'e1', decisaoEmAndamento: null,
  mr: { repositorio: 'valuto-api', iid: 71, titulo: 't', estado: 'merged', branch: 'hotfix/151', link: 'https://git.exemplo/mr/71', statusPipeline: 'success' },
  permissoes: { podeAprovar: false, podeReprovar: false, podeReabrir: false, podeAbrirEntrega: false, autoaprovacao: false }, ...over,
});

describe('[E3c] EntregaPage · Entrega de hotfix', () => {
  const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const hotfixes = { listar: vi.fn() };
  const montar = async (inicial: Entrega, flags: string[] = ['E3c', 'E7c']) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EntregasApiService, useValue: { obter: vi.fn(async () => inicial) } },
        { provide: HotfixesPedidosApiService, useValue: hotfixes },
        { provide: NotasApiService, useValue: { obter: vi.fn(async () => ({ estado: 'indisponivel', notas: [], mudancasTecnicas: null, permissoes: { podeEditar: false, podeGerar: false } })) } },
        { provide: TempoRealService, useValue: { eventos: new Subject<EventoTempoReal>(), estado: signal('ao-vivo'), ativo: signal(true), iniciar: vi.fn(), parar: vi.fn() } },
        { provide: AnalisesService, useValue: { habilitado: () => false, abrir: vi.fn(), fechar: vi.fn(), ordemDosAchados: () => null } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (f: string) => flags.includes(f) } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })) } },
      ],
    });
    const fx = TestBed.createComponent(EntregaPage);
    for (let i = 0; i < 3; i++) { fx.detectChanges(); await vi.advanceTimersByTimeAsync(0); await fx.whenStable(); }
    fx.detectChanges();
    return fx;
  };
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    hotfixes.listar.mockReset().mockResolvedValue({ itens: [pedido({ issue: 99, entregaId: 'outra' }), pedido()], avisos: [] });
  });
  afterEach(() => vi.useRealTimers());

  it('mostra a marca Hotfix, "sem Fatias" e a caixa Correção com executor, issue e MR (critério 27)', async () => {
    await montar(entrega());
    expect(q('marca-hotfix')!.textContent).toContain('Hotfix');
    expect(q('sem-fatias')!.textContent).toContain('sem Fatias');
    const c = q('correcao')!;
    expect(c.textContent).toContain('Erro 500 no extrato');
    expect(c.textContent).toContain('agente');
    expect(q('correcao-issue')!.getAttribute('href')).toBe('https://git.exemplo/issues/151');
    expect(q('correcao-issue')!.textContent).toContain('#151');
    expect(q('correcao-mr')!.getAttribute('href')).toBe('https://git.exemplo/mr/71');
    expect(q('correcao-mr')!.textContent).toContain('!71');
  });

  it('nenhuma etapa de Liberação, mesmo concluída e com a flag E7c ligada', async () => {
    await montar(entrega());
    expect(q('liberacao-secao')).toBeNull();
    expect(document.body.textContent).not.toContain('Liberação');
  });

  it('sem Features:E3c não lê os pedidos nem mostra a Correção (a marca e a ausência de Liberação vêm da leitura)', async () => {
    await montar(entrega(), ['E7c']);
    expect(hotfixes.listar).not.toHaveBeenCalled();
    expect(q('correcao')).toBeNull();
    expect(q('liberacao-secao')).toBeNull();
  });

  it('falha ao ler os pedidos: a Correção vem da leitura da Entrega, só sem a MR', async () => {
    hotfixes.listar.mockRejectedValue(new Error('x'));
    await montar(entrega({ hotfix: { issue: 151, motivo: 'Erro 500 no extrato' } }));
    expect(q('cabecalho')).not.toBeNull();
    expect(q('correcao')!.textContent).toContain('Erro 500 no extrato');
    expect(q('correcao-issue')!.textContent).toContain('#151');
    expect(q('correcao-mr')).toBeNull();
  });

  it('Entrega concluída some da lista de pedidos: a Correção continua, com motivo e issue da leitura (critério 27)', async () => {
    hotfixes.listar.mockResolvedValue({ itens: [], avisos: [] });
    await montar(entrega({ hotfix: { issue: 151, motivo: 'Erro 500 no extrato' } }));
    expect(q('correcao')!.textContent).toContain('Erro 500 no extrato');
    expect(q('correcao-issue')!.textContent).toContain('#151');
  });

  it('Entrega normal: sem marca, sem "sem Fatias", sem Correção e não lê os pedidos', async () => {
    await montar(entrega({ tipo: 'normal', fluxos: [fluxo({ fatias: [{ codigo: 'V6', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false }] })] }));
    expect(q('marca-hotfix')).toBeNull();
    expect(q('sem-fatias')).toBeNull();
    expect(q('correcao')).toBeNull();
    expect(hotfixes.listar).not.toHaveBeenCalled();
  });
});
