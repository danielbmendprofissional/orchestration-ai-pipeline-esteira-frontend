import { TestBed } from '@angular/core/testing';
import { HotfixesPedidosApiService as Real } from './hotfixes-pedidos-api.service';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service.preview';

describe('[E3c] preview dos Hotfixes pedidos', () => {
  let api: HotfixesPedidosApiService;
  beforeEach(() => (api = TestBed.inject(HotfixesPedidosApiService)));

  it('mantém a superfície pública do serviço real', () => {
    const publicos = (c: { prototype: object }) => Object.getOwnPropertyNames(c.prototype).filter((n) => n !== 'constructor').sort();
    expect(publicos(HotfixesPedidosApiService)).toEqual(publicos(Real));
  });

  it('traz pedidos nos três estados, com ações coerentes com o estado', async () => {
    const { itens } = await api.listar();
    expect(new Set(itens.map((h) => h.estado))).toEqual(new Set(['aguardando-a-correcao', 'mr-aberta', 'pronto-para-entrega']));
    expect(itens.find((h) => h.estado === 'mr-aberta')?.permissoes.podeAprovar).toBe(true);
    expect(itens.find((h) => h.estado === 'pronto-para-entrega')?.permissoes.podeAbrirEntrega).toBe(true);
    expect(itens.find((h) => h.estado === 'aguardando-a-correcao')?.permissoes.podeAprovar).toBe(false);
  });

  it('as decisões do preview respondem 202 sem API', async () => {
    expect((await api.aprovar('a', 1, null)).acoes).toEqual([]);
    expect((await api.reprovar('a', 1, 'x')).acoes).toEqual([]);
    expect((await api.reabrir('a', 1)).acoes).toEqual([]);
  });
});
