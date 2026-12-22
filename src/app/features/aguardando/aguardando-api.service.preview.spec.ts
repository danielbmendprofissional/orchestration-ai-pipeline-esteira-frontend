import { AguardandoApiService as Real } from './aguardando-api.service';
import { AguardandoApiService as Preview } from './aguardando-api.service.preview';

describe('[E3b] AguardandoApiService do preview', () => {
  const publicos = (tipo: { prototype: object }) => Object.getOwnPropertyNames(tipo.prototype).filter((n) => n !== 'constructor').sort();
  const preview = new Preview();

  it('expõe a mesma superfície pública do serviço real', () => {
    expect(publicos(Preview)).toEqual(publicos(Real));
  });

  it('cobre as três seções e todos os tipos de item, com ids estáveis e únicos', async () => {
    const { itens } = await preview.listar({ pagina: 1, tamanho: 100 });
    expect(new Set(itens.map((i) => i.secao))).toEqual(new Set(['decisoes', 'para-corrigir', 'para-acompanhar']));
    expect(new Set(itens.map((i) => i.tipo)).size).toBe(12);
    expect(new Set(itens.map((i) => i.id)).size).toBe(itens.length);
    expect(itens.some((i) => i.aviso)).toBe(true);
  });

  it('filtra por Aplicação e a contagem bate com as decisões', async () => {
    const todos = await preview.listar({ pagina: 1, tamanho: 100 });
    const app = todos.itens[0].aplicacao.id;
    const so = await preview.listar({ pagina: 1, tamanho: 100 }, app);
    expect(so.itens.every((i) => i.aplicacao.id === app)).toBe(true);
    const c = await preview.contagem();
    expect(c).toEqual({ total: todos.itens.length, decisoes: todos.itens.filter((i) => i.secao === 'decisoes').length });
  });
});
