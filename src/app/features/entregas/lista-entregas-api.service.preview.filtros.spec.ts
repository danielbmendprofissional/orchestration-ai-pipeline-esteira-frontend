import { TestBed } from '@angular/core/testing';
import { ListaDeEntregasApiService } from './lista-entregas-api.service.preview';

const VALUTO = '019a0000-0000-7000-8000-000000000001';
const PORTAL = '019a0000-0000-7000-8000-000000000002';

describe('[E1c] preview da lista de Entregas com busca, filtro e páginas', () => {
  let api: ListaDeEntregasApiService;
  beforeEach(() => (api = TestBed.inject(ListaDeEntregasApiService)));

  const todas = async (extra: { busca?: string; aplicacaoIds?: string[] }) => (await api.listar('todas', { pagina: 1, tamanho: 100, ...extra })).itens;

  it('busca no nome, no código de Fatia e na versão, sem diferenciar maiúsculas', async () => {
    expect((await todas({ busca: 'PIX AGENDADO' })).map((e) => e.nome)).toEqual(['Pix agendado e extrato por período']);
    expect((await todas({ busca: 'e7d' })).map((e) => e.fatias)).toEqual([['E7c', 'E7d']]);
    expect((await todas({ busca: '3.4.1' })).map((e) => e.nome)).toEqual(['Correção de juros']);
  });

  it('filtra pelas Aplicações escolhidas, também nas contagens', async () => {
    const doPortal = await todas({ aplicacaoIds: [PORTAL] });
    expect(doPortal.length).toBeGreaterThan(0);
    expect(doPortal.every((e) => e.aplicacao.id === PORTAL)).toBe(true);
    expect((await todas({ aplicacaoIds: [PORTAL, VALUTO] })).length).toBe((await todas({})).length);

    const contagens = await api.contagens({ aplicacaoIds: [PORTAL] });
    expect(contagens.todas).toBe(doPortal.length);
    expect(contagens.abertas).toBe(0);
  });

  it('a aba Abertas tem mais de uma página de 10, sem repetir Entrega', async () => {
    const primeira = await api.listar('abertas', { pagina: 1, tamanho: 10 });
    const segunda = await api.listar('abertas', { pagina: 2, tamanho: 10 });

    expect(primeira.totalPaginas).toBeGreaterThan(1);
    expect(segunda.itens.length).toBeGreaterThan(0);
    expect(new Set([...primeira.itens, ...segunda.itens].map((e) => e.id)).size).toBe(primeira.itens.length + segunda.itens.length);
  });
});
