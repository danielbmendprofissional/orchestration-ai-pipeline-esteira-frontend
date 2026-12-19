import { FatiasApiService } from './fatias-api.service.preview';

const pedido = { pagina: 1, tamanho: 50 };

describe('[E7b] FatiasApiService preview: aguardando liberação', () => {
  it('aba aguardando traz 3 Fatias com permissão (uma api + frontend, uma com mais de 30 dias) e uma sem permissão', async () => {
    const r = await new FatiasApiService().listar({ aba: 'aguardando' }, pedido);
    expect(r.itens.length).toBeGreaterThanOrEqual(4);
    expect(r.itens.every((f) => f.estado === 'aguardando-liberacao' && f.liberacao?.estado === 'aguardando')).toBe(true);
    const com = r.itens.filter((f) => f.permissoes?.podeLiberar);
    expect(com).toHaveLength(3);
    expect(com.some((f) => f.repositorios.includes('api') && f.repositorios.includes('frontend'))).toBe(true);
    expect(com.some((f) => (f.liberacao?.idadeDias ?? 0) > 30)).toBe(true);
    expect(r.itens.some((f) => f.permissoes?.podeLiberar === false && f.permissoes.podeExcluir === false)).toBe(true);
  });

  it('aba liberadas traz liberando, liberada depois e falha-ao-liberar; todas inclui a excluída', async () => {
    const l = await new FatiasApiService().listar({ aba: 'liberadas' }, pedido);
    const estados = l.itens.map((f) => f.liberacao?.estado);
    expect(estados).toEqual(expect.arrayContaining(['liberando', 'liberada', 'falha-ao-liberar']));
    expect(l.itens.some((f) => f.liberacao?.liberadaDepois)).toBe(true);
    // `todas` sem filtro segue com as 300 linhas da P1; as linhas da E7b entram quando se busca pelo código.
    const t = await new FatiasApiService().listar({ aba: 'todas', fatia: 'Q8' }, pedido);
    expect(t.itens.some((f) => f.liberacao?.estado === 'excluida' && !!f.liberacao.motivoExclusao)).toBe(true);
  });

  it('liberarDepois leva a linha a liberando (sai de aguardando) e excluir a leva a excluida', async () => {
    const api = new FatiasApiService();
    const [a, b] = (await api.listar({ aba: 'aguardando' }, pedido)).itens.filter((f) => f.permissoes?.podeLiberar);
    expect(await api.liberarDepois(a.aplicacaoId, a.codigo)).toEqual({ codigoFatia: a.codigo, estado: 'liberando' });
    expect(await api.excluir(b.aplicacaoId, b.codigo, 'motivo bem longo')).toEqual({ codigoFatia: b.codigo, estado: 'excluida' });
    const depois = await api.listar({ aba: 'aguardando' }, pedido);
    expect(depois.itens.some((f) => f.codigo === a.codigo || f.codigo === b.codigo)).toBe(false);
    const lib = await api.listar({ aba: 'liberadas' }, pedido);
    expect(lib.itens.find((f) => f.codigo === a.codigo)?.liberacao?.estado).toBe('liberando');
  });

  it('as abas antigas não ganham as linhas novas', async () => {
    const api = new FatiasApiService();
    for (const aba of ['andamento', 'prontas'] as const) {
      const r = await api.listar({ aba }, { pagina: 1, tamanho: 500 });
      expect(r.itens.some((f) => !!f.liberacao)).toBe(false);
    }
  });
});
