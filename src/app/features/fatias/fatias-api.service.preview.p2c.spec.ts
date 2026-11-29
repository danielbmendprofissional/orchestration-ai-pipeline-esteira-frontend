import { FatiasApiService as Real } from './fatias-api.service';
import { FatiasApiService as Preview } from './fatias-api.service.preview';

const todas = async (preview: Preview) => (await preview.listar({ aba: 'todas' }, { pagina: 1, tamanho: 500 })).itens;

describe('[P2c] FatiasApiService do preview: reabrir', () => {
  it('mantém a superfície pública do serviço real, agora com reabrir', () => {
    const publicos = (t: { prototype: object }) => Object.getOwnPropertyNames(t.prototype).filter((n) => n !== 'constructor').sort();
    expect(publicos(Preview)).toEqual(publicos(Real));
    expect(publicos(Preview)).toContain('reabrir');
  });

  it('tem uma Fatia em correção com podeReabrir e uma com Ação reabrir em andamento', async () => {
    const preview = new Preview();
    const itens = await todas(preview);
    expect(itens.some((f) => f.emCorrecao && f.acoes?.podeReabrir.pode && f.decisao === 'nenhuma')).toBe(true);
    const comAcao = itens.find((f) => f.decisao === 'reabrindo')!;
    expect(comAcao).toBeTruthy();
    const g = await preview.gaveta(comAcao.aplicacaoId, comAcao.codigo);
    expect(g.acoesPedidas!.some((a) => a.tipo === 'reabrir' && a.estado === 'pedida')).toBe(true);
    expect(comAcao.acoes!.podeReabrir).toEqual({ pode: false, motivo: 'decisao-em-andamento' });
  });

  it('reabrir cria a Ação em andamento e põe a decisão em reabrindo', async () => {
    const preview = new Preview();
    const f = (await todas(preview)).find((x) => x.emCorrecao && x.acoes?.podeReabrir.pode && x.decisao === 'nenhuma')!;

    const r = await preview.reabrir(f.aplicacaoId, f.codigo);

    expect(r.acoes[0]).toMatchObject({ tipo: 'reabrir', estado: 'pedida' });
    const depois = (await todas(preview)).find((x) => x.aplicacaoId === f.aplicacaoId && x.codigo === f.codigo)!;
    expect(depois.decisao).toBe('reabrindo');
    expect(depois.acoes!.podeReabrir.pode).toBe(false);
    const g = await preview.gaveta(f.aplicacaoId, f.codigo);
    expect(g.acoesPedidas!.some((a) => a.tipo === 'reabrir')).toBe(true);
  });
});
