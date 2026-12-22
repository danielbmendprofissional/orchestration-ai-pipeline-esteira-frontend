import { HttpErrorResponse } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service';
import { HotfixesPedidosService } from './hotfixes-pedidos.service';
import type { HotfixPedido, ListaDeHotfixesPedidos } from './hotfixes-pedidos.tipos';

const hotfix = (extra: Partial<HotfixPedido> = {}): HotfixPedido => ({
  aplicacao: { id: 'app-1', nome: 'Valuto' }, issue: 152, motivo: 'Botão quebrado', linkIssue: null, projeto: { id: 'p', nome: 'valuto-frontend' },
  executor: 'humano', pedidoPor: { nome: 'Ana' }, pedidoEm: '2026-12-20T10:00:00Z', estado: 'mr-aberta', entregaId: null, decisaoEmAndamento: null,
  mr: { repositorio: 'valuto-frontend', iid: 73, titulo: 'fix', estado: 'opened', branch: 'hotfix/152', link: null, statusPipeline: 'success' },
  permissoes: { podeAprovar: true, podeReprovar: true, podeReabrir: false, podeAbrirEntrega: false, autoaprovacao: false },
  ...extra,
});
const lista = (...itens: HotfixPedido[]): ListaDeHotfixesPedidos => ({ itens, avisos: [] });
const erroComCodigo = (status: number, code: string) => new HttpErrorResponse({ status, error: { errors: [{ code, message: 'x' }] } });

describe('[E3c] HotfixesPedidosService', () => {
  let api: { listar: ReturnType<typeof vi.fn>; aprovar: ReturnType<typeof vi.fn>; reprovar: ReturnType<typeof vi.fn>; reabrir: ReturnType<typeof vi.fn> };
  let service: HotfixesPedidosService;

  beforeEach(() => {
    api = { listar: vi.fn().mockResolvedValue(lista(hotfix())), aprovar: vi.fn().mockResolvedValue({ acoes: [] }), reprovar: vi.fn().mockResolvedValue({ acoes: [] }), reabrir: vi.fn().mockResolvedValue({ acoes: [] }) };
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), { provide: HotfixesPedidosApiService, useValue: api }] });
    service = TestBed.inject(HotfixesPedidosService);
  });

  it('carrega os pedidos e expõe itens, avisos e o fim do carregamento', async () => {
    const p = service.carregar();
    expect(service.carregando()).toBe(true);
    await p;
    expect(service.carregando()).toBe(false);
    expect(service.itens().map((h) => h.issue)).toEqual([152]);
    expect(service.vazio()).toBe(false);
    expect(service.falhou()).toBe(false);
  });

  it('lista sem pedidos é vazio, não erro', async () => {
    api.listar.mockResolvedValue(lista());
    await service.carregar();
    expect(service.vazio()).toBe(true);
    expect(service.falhou()).toBe(false);
  });

  it('falha de leitura é erro, diferente de vazio', async () => {
    api.listar.mockRejectedValue(new HttpErrorResponse({ status: 500 }));
    await service.carregar();
    expect(service.falhou()).toBe(true);
    expect(service.vazio()).toBe(false);
  });

  it('aprova, recarrega a lista e solta o pedido da decisão', async () => {
    await service.carregar();
    api.listar.mockResolvedValue(lista(hotfix({ decisaoEmAndamento: 'aprovar' })));
    const ok = await service.decidir(service.itens()[0], 'aprovar', null);
    expect(ok).toBe(true);
    expect(api.aprovar).toHaveBeenCalledWith('app-1', 152, null);
    expect(api.listar).toHaveBeenCalledTimes(2);
    expect(service.itens()[0].decisaoEmAndamento).toBe('aprovar');
    expect(service.ocupado(service.itens()[0])).toBe(false);
  });

  it('reprova com o comentário e reabre sem texto', async () => {
    await service.carregar();
    await service.decidir(service.itens()[0], 'reprovar', 'falta teste');
    expect(api.reprovar).toHaveBeenCalledWith('app-1', 152, 'falta teste');
    await service.decidir(service.itens()[0], 'reabrir', null);
    expect(api.reabrir).toHaveBeenCalledWith('app-1', 152);
  });

  it('não dispara duas decisões do mesmo pedido ao mesmo tempo', async () => {
    await service.carregar();
    let solta!: (v: unknown) => void;
    api.aprovar.mockReturnValue(new Promise((r) => (solta = r)));
    const item = service.itens()[0];
    const a = service.decidir(item, 'aprovar', null);
    expect(service.ocupado(item)).toBe(true);
    expect(await service.decidir(item, 'reprovar', 'x')).toBe(false);
    expect(api.reprovar).not.toHaveBeenCalled();
    solta({ acoes: [] });
    await a;
    expect(service.ocupado(item)).toBe(false);
  });

  it('erro de decisão devolve false, guarda o código e recarrega a lista em conflito', async () => {
    await service.carregar();
    api.aprovar.mockRejectedValue(erroComCodigo(409, 'hotfix.decisao-em-andamento'));
    const ok = await service.decidir(service.itens()[0], 'aprovar', null);
    expect(ok).toBe(false);
    expect(service.erroDaDecisao()).toBe('hotfix.decisao-em-andamento');
    expect(api.listar).toHaveBeenCalledTimes(2);
  });

  it('erro de validação (400) não recarrega a lista', async () => {
    await service.carregar();
    api.reprovar.mockRejectedValue(erroComCodigo(400, 'hotfix.comentario-invalido'));
    expect(await service.decidir(service.itens()[0], 'reprovar', 'x')).toBe(false);
    expect(service.erroDaDecisao()).toBe('hotfix.comentario-invalido');
    expect(api.listar).toHaveBeenCalledTimes(1);
  });
});
