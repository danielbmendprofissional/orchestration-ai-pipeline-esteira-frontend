import { FatiasApiService } from './fatias-api.service.preview';

describe('[E1a] FatiasApiService (preview): Painel ampliado', () => {
  it('a aba Prontas traz Fatias sem flag, com flag e uma numa Entrega, com dependeDe', async () => {
    const api = new FatiasApiService();
    const prontas = (await api.listar({ aba: 'prontas' }, { pagina: 1, tamanho: 100 })).itens;
    expect(prontas.some((f) => f.flag === false)).toBe(true);
    expect(prontas.some((f) => f.flag === true)).toBe(true);
    expect(prontas.filter((f) => f.entregaId).length).toBeGreaterThan(0);
    expect(prontas.every((f) => Array.isArray(f.dependeDe))).toBe(true);
  });
});
