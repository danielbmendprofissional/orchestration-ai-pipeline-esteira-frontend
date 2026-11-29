import { AnalisesApiService, ENTREGA_BLOQUEADA_DO_PREVIEW, FLUXO_BLOQUEADO_DO_PREVIEW } from './analises-api.service.preview';

describe('[E2b] AnalisesApiService (preview): Achados com Exceção', () => {
  it('há Achado coberto (com o id da Exceção) e Achado não coberto, todos com a chave do tipo', async () => {
    const api = new AnalisesApiService();
    const r = await api.analisesDaEtapa(ENTREGA_BLOQUEADA_DO_PREVIEW, FLUXO_BLOQUEADO_DO_PREVIEW, 'hml');
    const todos = (await Promise.all(r.analises.map((a) => api.achados(ENTREGA_BLOQUEADA_DO_PREVIEW, FLUXO_BLOQUEADO_DO_PREVIEW, a.id, { pagina: 1, tamanho: 1000 })))).flatMap((p) => p.itens);
    expect(todos.every((a) => a.chaveDoTipo.length > 0)).toBe(true);
    expect(todos.some((a) => a.coberto && !!a.excecaoId)).toBe(true);
    expect(todos.some((a) => !a.coberto && a.severidade === 'critica')).toBe(true);
  });
});
