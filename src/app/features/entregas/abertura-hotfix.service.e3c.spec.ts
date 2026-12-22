import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AberturaDeHotfixService } from './abertura-hotfix.service';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service';
import type { HotfixPedido } from './hotfixes-pedidos.tipos';

const A1 = { id: 'a1', nome: 'Valuto' };
const A2 = { id: 'a2', nome: 'Portal' };
const PODE = { podeAprovar: false, podeReprovar: false, podeReabrir: false, podeAbrirEntrega: true, autoaprovacao: false };
const pedido = (issue: number, over: Partial<HotfixPedido> = {}): HotfixPedido => ({
  aplicacao: A1, issue, motivo: `m${issue}`, linkIssue: null, projeto: { id: 'p1', nome: 'valuto-api' }, executor: 'agente', pedidoPor: null, pedidoEm: null,
  estado: 'pronto-para-entrega', mr: null, entregaId: null, permissoes: PODE, decisaoEmAndamento: null, ...over,
});
const erro = (status: number, code: string) => new HttpErrorResponse({ status, error: { errors: [{ code, message: 'x', type: 'Failure' }] } });

describe('[E3c] AberturaDeHotfixService', () => {
  const api = { listar: vi.fn(), abrirEntrega: vi.fn() };
  let s: AberturaDeHotfixService;
  beforeEach(() => {
    api.listar.mockReset().mockResolvedValue({
      itens: [pedido(151), pedido(152, { estado: 'mr-aberta' }), pedido(153, { entregaId: 'e9' }), pedido(154, { permissoes: { ...PODE, podeAbrirEntrega: false } }), pedido(155, { aplicacao: A2 })],
      avisos: [{ aplicacao: A1, codigo: 'x', mensagem: 'aviso da A1' }, { aplicacao: A2, codigo: 'y', mensagem: 'aviso da A2' }],
    });
    api.abrirEntrega.mockReset().mockResolvedValue('e-novo');
    TestBed.configureTestingModule({ providers: [AberturaDeHotfixService, { provide: HotfixesPedidosApiService, useValue: api }] });
    s = TestBed.inject(AberturaDeHotfixService);
  });

  it('lista só os pedidos Prontos da Aplicação, sem Entrega e que a pessoa pode abrir', async () => {
    s.aplicacaoId.set('a1');
    await s.carregar();
    expect(s.prontos().map((h) => h.issue)).toEqual([151]);
    expect(s.avisos().map((a) => a.mensagem)).toEqual(['aviso da A1']);
  });

  it('trocar de Aplicação desfaz a escolha que não existe mais', async () => {
    s.aplicacaoId.set('a1');
    await s.carregar();
    s.escolher(151);
    expect(s.escolhido()?.issue).toBe(151);
    s.aplicacaoId.set('a2');
    expect(s.escolhido()).toBeNull();
  });

  it('falha ao carregar marca falhou (diferente de vazio)', async () => {
    api.listar.mockRejectedValue(erro(500, 'x'));
    await s.carregar();
    expect(s.falhou()).toBe(true);
    expect(s.vazio()).toBe(false);
  });

  it('abre com o POST e devolve o id da Entrega', async () => {
    s.aplicacaoId.set('a1');
    await s.carregar();
    s.escolher(151);
    expect(await s.abrir()).toBe('e-novo');
    expect(api.abrirEntrega).toHaveBeenCalledWith('a1', 151);
  });

  it.each([
    ['hotfix.nao-pronto', 409],
    ['hotfix.correcao-sem-pipeline-verde', 409],
    ['hotfix.entrega-ja-aberta', 409],
    ['entrega.main-vermelha', 409],
    ['hotfix.nao-encontrado', 404],
    ['acesso.papel-insuficiente', 403],
    ['hotfix.projeto-invalido', 422],
    ['ambiente.desabilitado', 422],
  ])('recusa %s vira mensagem pelo code e mantém a escolha', async (code, status) => {
    api.abrirEntrega.mockRejectedValue(erro(status, code));
    s.aplicacaoId.set('a1');
    await s.carregar();
    s.escolher(151);
    expect(await s.abrir()).toBeNull();
    expect(s.erro()).toMatch(/^.{20,}$/);
    expect(s.erro()).not.toBe('Não foi possível abrir a Entrega. Tente de novo em instantes.');
    expect(s.escolhido()?.issue).toBe(151);
  });

  it('sem escolha não chama a API', async () => {
    s.aplicacaoId.set('a1');
    expect(await s.abrir()).toBeNull();
    expect(api.abrirEntrega).not.toHaveBeenCalled();
  });
});
