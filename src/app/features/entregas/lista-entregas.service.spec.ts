import { TestBed } from '@angular/core/testing';
import { ListaDeEntregasApiService } from './lista-entregas-api.service';
import { ListaDeEntregasService } from './lista-entregas.service';
import type { EntregaNaLista } from './lista-entregas.tipos';

const item = (id: string) => ({ id }) as EntregaNaLista;
const pagina = (...ids: string[]) => ({ itens: ids.map(item), total: ids.length, totalPaginas: 1, pagina: 1, tamanho: 10 });
const CONTAGENS = { abertas: '3', concluidas: 2, canceladas: 1, todas: 6 };

describe('[E1c] ListaDeEntregasService', () => {
  const api = { listar: vi.fn(), contagens: vi.fn() };
  let servico: ListaDeEntregasService;

  beforeEach(() => {
    api.listar.mockReset().mockResolvedValue(pagina('a'));
    api.contagens.mockReset().mockResolvedValue(CONTAGENS);
    TestBed.configureTestingModule({ providers: [{ provide: ListaDeEntregasApiService, useValue: api }] });
    servico = TestBed.inject(ListaDeEntregasService);
  });

  it('abre na aba Abertas, página 1 de 10, com as quatro contagens como número', async () => {
    await servico.abrir();

    expect(api.listar).toHaveBeenCalledWith('abertas', { pagina: 1, tamanho: 10 });
    expect(servico.itens().map((e) => e.id)).toEqual(['a']);
    expect(servico.contagens()).toEqual({ abertas: 3, concluidas: 2, canceladas: 1, todas: 6 });
    expect(servico.vazio()).toBe(false);
  });

  it('ao trocar de aba não deixa a lista antiga na tela enquanto carrega', async () => {
    await servico.abrir();
    api.listar.mockReturnValue(new Promise(() => undefined));

    void servico.trocarGrupo('canceladas');

    expect(api.listar).toHaveBeenLastCalledWith('canceladas', { pagina: 1, tamanho: 10 });
    expect(servico.grupo()).toBe('canceladas');
    expect(servico.carregando()).toBe(true);
    expect(servico.itens()).toEqual([]);
    expect(servico.vazio()).toBe(false);
  });

  it('com erro da API não sobra lista nem contagem antiga, e erro não é vazio', async () => {
    await servico.abrir();
    api.listar.mockRejectedValue(new Error('500'));

    await servico.carregar();

    expect(servico.falhou()).toBe(true);
    expect(servico.itens()).toEqual([]);
    expect(servico.contagens()).toBeNull();
    expect(servico.vazio()).toBe(false);
    expect(servico.carregando()).toBe(false);
  });

  it('sem resultado é vazio', async () => {
    api.listar.mockResolvedValue(pagina());

    await servico.abrir();

    expect(servico.vazio()).toBe(true);
    expect(servico.falhou()).toBe(false);
  });

  it('a resposta atrasada de uma aba anterior não sobrescreve a atual', async () => {
    let soltar!: (p: ReturnType<typeof pagina>) => void;
    api.listar.mockReturnValueOnce(new Promise((r) => (soltar = r))).mockResolvedValue(pagina('nova'));

    const velha = servico.abrir();
    await servico.trocarGrupo('todas');
    soltar(pagina('velha'));
    await velha;

    expect(servico.itens().map((e) => e.id)).toEqual(['nova']);
  });

  it('entrar de novo na tela volta à aba Abertas, sem a lista da visita anterior', async () => {
    await servico.abrir();
    await servico.trocarGrupo('todas');
    api.listar.mockReturnValue(new Promise(() => undefined));

    void servico.abrir();

    expect(servico.grupo()).toBe('abertas');
    expect(servico.itens()).toEqual([]);
  });
});
