import { ExcecoesApiService as Real } from './excecoes-api.service';
import { ExcecoesApiService as Preview, reiniciarExcecoesDoPreview } from './excecoes-api.service.preview';

// O angular.json troca o arquivo no build `preview`; o TypeScript não vê a troca, então este teste segura a superfície.
describe('[E2b] ExcecoesApiService do preview', () => {
  const publicos = (tipo: { prototype: object }) =>
    Object.getOwnPropertyNames(tipo.prototype).filter((nome) => nome !== 'constructor').sort();
  const todas = { grupo: 'todas' as const };
  let preview: Preview;

  beforeEach(() => {
    reiniciarExcecoesDoPreview();
    preview = new Preview();
  });

  it('expõe a mesma superfície pública do serviço real', () => {
    expect(publicos(Preview)).toEqual(publicos(Real));
  });

  it('tem Exceção em cada aba, com os dois tipos, as duas severidades altas e as duas origens', async () => {
    const { itens } = await preview.listar(todas, { pagina: 1, tamanho: 100 });

    const contagens = await preview.contagens(todas);
    for (const aba of ['pendentes', 'ativas', 'vencendo', 'vencidas', 'encerradas'] as const) expect(Number(contagens[aba])).toBeGreaterThan(0);
    expect(Number(contagens.todas)).toBe(itens.length);
    expect(new Set(itens.map((e) => e.tipo))).toEqual(new Set(['falso-positivo', 'risco-aceito']));
    expect(new Set(itens.map((e) => e.achadoSeveridade))).toEqual(new Set(['critica', 'alta']));
    expect(itens.some((e) => e.autoaprovacao)).toBe(true);
  });

  it('cada aba traz só o que o grupo diz; o contador acompanha a Aplicação e a busca', async () => {
    const vencidas = await preview.listar({ grupo: 'vencidas' }, { pagina: 1, tamanho: 100 });
    expect(vencidas.itens.length).toBeGreaterThan(0);
    expect(vencidas.itens.every((e) => e.vencida && e.estado === 'ativa')).toBe(true);

    const pendentes = await preview.listar({ grupo: 'pendentes' }, { pagina: 1, tamanho: 100 });
    expect(pendentes.itens.every((e) => e.estado === 'pendente')).toBe(true);

    const todasDaBusca = await preview.listar({ grupo: 'todas', busca: 'NPGSQL' }, { pagina: 1, tamanho: 100 });
    expect(todasDaBusca.itens.length).toBeGreaterThan(0);
    expect((await preview.contagens({ grupo: 'todas', busca: 'NPGSQL' })).todas).toBe(todasDaBusca.total);

    const daAplicacao = await preview.listar({ grupo: 'todas', aplicacaoId: todasDaBusca.itens[0].aplicacaoId }, { pagina: 1, tamanho: 100 });
    expect(daAplicacao.itens.every((e) => e.aplicacaoId === todasDaBusca.itens[0].aplicacaoId)).toBe(true);
  });

  it('pagina e devolve os totais', async () => {
    const tudo = await preview.listar(todas, { pagina: 1, tamanho: 100 });
    const segunda = await preview.listar(todas, { pagina: 2, tamanho: 5 });

    expect(segunda.itens).toHaveLength(5);
    expect(segunda.total).toBe(tudo.total);
    expect(segunda.totalPaginas).toBe(Math.ceil(tudo.total / 5));
    expect(segunda.pagina).toBe(2);
  });

  it('detalhe traz onde o achado aparece; id desconhecido é 404 excecao.nao-encontrada', async () => {
    const { itens } = await preview.listar(todas, { pagina: 1, tamanho: 1 });

    const detalhe = await preview.detalhe(itens[0].id);
    expect(detalhe.ondeAparece?.length).toBeGreaterThan(0);
    await expect(preview.detalhe('nao-existe')).rejects.toMatchObject({ status: 404, error: { errors: [{ code: 'excecao.nao-encontrada' }] } });
  });

  it('as permissões deixam pedir e decidir (a pessoa do preview é MOR)', async () => {
    expect(await preview.permissoes('qualquer')).toMatchObject({ podePedirExcecao: true, podeDecidirExcecao: true });
  });

  it('aprovar, reprovar, revogar e cancelar mudam o estado e movem a Exceção de aba', async () => {
    const pendentes = await preview.listar({ grupo: 'pendentes' }, { pagina: 1, tamanho: 100 });
    const [a, b, c] = pendentes.itens;

    expect((await preview.aprovar(a.id)).estado).toBe('ativa');
    expect((await preview.reprovar(b.id, 'tem correção simples')).estado).toBe('reprovada');
    expect((await preview.cancelar(c.id)).estado).toBe('cancelada');
    expect((await preview.detalhe(b.id)).motivoDaDecisao).toBe('tem correção simples');

    const depois = await preview.contagens({ grupo: 'todas' });
    expect(Number(depois.pendentes)).toBe(Number(pendentes.total) - 3);

    expect((await preview.revogar(a.id, 'corrigido na v4')).estado).toBe('revogada');
  });

  it('decidir uma Exceção que já não está no estado certo é 409 excecao.estado-invalido', async () => {
    const { itens } = await preview.listar({ grupo: 'encerradas' }, { pagina: 1, tamanho: 1 });

    await expect(preview.aprovar(itens[0].id)).rejects.toMatchObject({ status: 409, error: { errors: [{ code: 'excecao.estado-invalido' }] } });
  });

  it('pedir cria uma Exceção pendente com o Achado e o nome de quem pediu; pedido pendente repetido é 409', async () => {
    const pedido = {
      aplicacaoId: '019a0000-0000-7000-8000-000000000001', entregaId: null, fluxoId: null, achado: { chaveDoTipo: 'opengrep:novo-achado' },
      tipo: 'falso-positivo', ambientes: ['qa'], validaAte: '2027-01-30', motivo: 'o motivo tem mais de vinte caracteres', renovaId: null,
    };

    const criada = await preview.pedir(pedido);
    expect(criada).toMatchObject({ estado: 'pendente', tipo: 'falso-positivo', ambientes: ['qa'], validaAte: '2027-01-30', chaveDoTipo: 'opengrep:novo-achado' });
    expect((await preview.detalhe(criada.id)).motivo).toBe('o motivo tem mais de vinte caracteres');
    await expect(preview.pedir(pedido)).rejects.toMatchObject({ status: 409, error: { errors: [{ code: 'excecao.pedido-pendente-existe' }] } });
  });
});
