import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AplicacoesApiService } from '../aplicacoes/aplicacoes-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { ExcecoesApiService } from './excecoes-api.service';
import { ExcecoesService, TAMANHO_DA_PAGINA } from './excecoes.service';
import type { Excecao, ExcecaoDetalhe, PermissoesDaAplicacao } from './excecoes.tipos';

const exc = (id: string, extra: Partial<Excecao> = {}): Excecao => ({
  id, aplicacaoId: 'a1', aplicacaoNome: 'Valuto', chaveDoTipo: 'k', achadoTitulo: 'SQL', achadoFonte: 'Opengrep', achadoSeveridade: 'alta',
  tipo: 'falso-positivo', ambientes: ['qa'], validaAte: '2027-01-20', motivo: 'm', estado: 'pendente', vencida: false, vencendo: false,
  origem: 'pedido', pedidaPorNome: 'Carla', pedidaEm: '2026-11-01T10:00:00Z', autoaprovacao: false, ...extra,
});
const detalhe = (id: string, extra: Partial<ExcecaoDetalhe> = {}): ExcecaoDetalhe => ({ ...exc(id), ondeAparece: [], ...extra });
const pagina = (itens: Excecao[], extra = {}) => ({ itens, total: itens.length, totalPaginas: itens.length ? 1 : 0, pagina: 1, tamanho: 10, ...extra });
const CONTAGENS = { pendentes: 2, ativas: 3, vencendo: 1, vencidas: 0, encerradas: 4, todas: 9 };
const PERMISSOES: PermissoesDaAplicacao = {
  podeEditar: false, podeEditarCadastro: false, podeEditarPolitica: false, podeGerenciarPapeis: false, podeEditarTetoCusto: false,
  podePedirExcecao: true, podeDecidirExcecao: true, podeAceitarExcecaoEmLote: false,
};
const falha = (code: string, status = 409) => new HttpErrorResponse({ status, error: { errors: [{ code, message: 'x', type: 'Conflict' }] } });

describe('[E2b] ExcecoesService', () => {
  let api: Record<'listar' | 'contagens' | 'detalhe' | 'permissoes' | 'pedir' | 'aprovar' | 'reprovar' | 'revogar' | 'cancelar', ReturnType<typeof vi.fn>>;
  let aplicacoes: { listar: ReturnType<typeof vi.fn> };
  let usuario: ReturnType<typeof signal<{ nome: string; perfis: string[] } | null>>;
  let servico: ExcecoesService;

  beforeEach(() => {
    api = {
      listar: vi.fn(async () => pagina([exc('x1')])),
      contagens: vi.fn(async () => CONTAGENS),
      detalhe: vi.fn(async (id: string) => detalhe(id)),
      permissoes: vi.fn(async () => PERMISSOES),
      pedir: vi.fn(async () => detalhe('novo')),
      aprovar: vi.fn(async (id: string) => detalhe(id, { estado: 'ativa' })),
      reprovar: vi.fn(async (id: string) => detalhe(id, { estado: 'reprovada' })),
      revogar: vi.fn(async (id: string) => detalhe(id, { estado: 'revogada' })),
      cancelar: vi.fn(async (id: string) => detalhe(id, { estado: 'cancelada' })),
    };
    aplicacoes = { listar: vi.fn(async () => pagina([{ id: 'a1', nome: 'Valuto' }, { id: 'a2', nome: 'Portal' }] as never)) };
    usuario = signal({ nome: 'Bruno', perfis: [] });
    TestBed.configureTestingModule({
      providers: [
        { provide: ExcecoesApiService, useValue: api },
        { provide: AplicacoesApiService, useValue: aplicacoes },
        { provide: AuthService, useValue: { usuario } },
      ],
    });
    servico = TestBed.inject(ExcecoesService);
  });

  describe('lista', () => {
    it('sem URL abre em "Aguardando aprovação", página 1 de 10, com contadores e as opções de Aplicação', async () => {
      await servico.aplicarUrl({});

      expect(TAMANHO_DA_PAGINA).toBe(10);
      expect(api.listar).toHaveBeenCalledWith({ grupo: 'pendentes' }, { pagina: 1, tamanho: 10 });
      expect(api.contagens).toHaveBeenCalledWith({ grupo: 'pendentes' });
      expect(servico.contagens()).toEqual(CONTAGENS);
      expect(servico.itens().map((e) => e.id)).toEqual(['x1']);
      expect(servico.aplicacoes().map((a) => a.nome)).toEqual(['Valuto', 'Portal']);
      expect(servico.query()).toEqual({});
    });

    it('lê aba, Aplicação e busca da URL e os devolve na mesma forma; aba inválida volta ao padrão', async () => {
      await servico.aplicarUrl({ aba: 'vencidas', app: 'a1', q: 'sql' });

      expect(api.listar).toHaveBeenCalledWith({ grupo: 'vencidas', aplicacaoId: 'a1', busca: 'sql' }, { pagina: 1, tamanho: 10 });
      expect(servico.query()).toEqual({ aba: 'vencidas', app: 'a1', q: 'sql' });

      await servico.aplicarUrl({ aba: 'lixo' });
      expect(servico.filtro().grupo).toBe('pendentes');
    });

    it('filtrar volta à página 1, aparar a busca e limpar o que ficou vazio', async () => {
      await servico.aplicarUrl({});
      await servico.irParaPagina(3);
      api.listar.mockClear();

      await servico.filtrar({ grupo: 'ativas', busca: '  sql  ' });
      expect(api.listar).toHaveBeenLastCalledWith({ grupo: 'ativas', busca: 'sql' }, { pagina: 1, tamanho: 10 });

      await servico.filtrar({ busca: '   ', aplicacaoId: 'a2' });
      expect(api.listar).toHaveBeenLastCalledWith({ grupo: 'ativas', aplicacaoId: 'a2' }, { pagina: 1, tamanho: 10 });
      expect(servico.query()).toEqual({ aba: 'ativas', app: 'a2' });
    });

    it('irParaPagina carrega a página pedida e nunca abaixo de 1', async () => {
      await servico.aplicarUrl({});

      await servico.irParaPagina(2);
      expect(api.listar).toHaveBeenLastCalledWith({ grupo: 'pendentes' }, { pagina: 2, tamanho: 10 });
      await servico.irParaPagina(-4);
      expect(api.listar).toHaveBeenLastCalledWith({ grupo: 'pendentes' }, { pagina: 1, tamanho: 10 });
    });

    it('sem Exceção é estado vazio (não erro); com filtro, "nada com esses filtros"', async () => {
      api.listar.mockResolvedValue(pagina([]));
      await servico.aplicarUrl({});
      expect(servico.vazio()).toBe(true);
      expect(servico.falhouAoCarregar()).toBe(false);
      expect(servico.comFiltro()).toBe(false);

      await servico.filtrar({ busca: 'x' });
      expect(servico.comFiltro()).toBe(true);
    });

    it('falha de rede vira erro (não vazio) e tentar de novo recarrega', async () => {
      api.listar.mockRejectedValueOnce(new HttpErrorResponse({ status: 0 }));
      await servico.aplicarUrl({});

      expect(servico.falhouAoCarregar()).toBe(true);
      expect(servico.vazio()).toBe(false);
      expect(servico.carregando()).toBe(false);

      await servico.carregar();
      expect(servico.falhouAoCarregar()).toBe(false);
      expect(servico.itens()).toHaveLength(1);
    });

    it('resposta velha de uma consulta anterior não sobrescreve a mais nova', async () => {
      let soltar!: (p: ReturnType<typeof pagina>) => void;
      api.listar.mockImplementationOnce(() => new Promise((r) => (soltar = r)));
      const velha = servico.aplicarUrl({ aba: 'ativas' });
      api.listar.mockResolvedValueOnce(pagina([exc('nova')]));
      await servico.aplicarUrl({ aba: 'vencidas' });

      soltar(pagina([exc('velha')]));
      await velha;

      expect(servico.itens().map((e) => e.id)).toEqual(['nova']);
    });
  });

  describe('gaveta de detalhe', () => {
    it('abre com o detalhe e as permissões da Aplicação da Exceção; as ações vêm do papel e do estado', async () => {
      await servico.abrir('x1');

      expect(api.detalhe).toHaveBeenCalledWith('x1');
      expect(api.permissoes).toHaveBeenCalledWith('a1');
      expect(servico.detalhe()?.id).toBe('x1');
      expect(servico.acoes()).toMatchObject({ aprovar: true, reprovar: true, cancelar: false });
    });

    it('quem só pede não ganha Aprovar nem Reprovar', async () => {
      api.permissoes.mockResolvedValue({ ...PERMISSOES, podeDecidirExcecao: false });
      await servico.abrir('x1');

      expect(servico.acoes()).toMatchObject({ aprovar: false, reprovar: false });
    });

    it('as permissões de uma Aplicação são lidas uma vez só', async () => {
      await servico.abrir('x1');
      await servico.abrir('x2');

      expect(api.permissoes).toHaveBeenCalledTimes(1);
    });

    it('404 excecao.nao-encontrada vira "não encontrada ou sem acesso"; outra falha é erro com nova tentativa', async () => {
      api.detalhe.mockRejectedValueOnce(falha('excecao.nao-encontrada', 404));
      await servico.abrir('x9');
      expect(servico.detalheNaoEncontrado()).toBe(true);
      expect(servico.falhouDetalhe()).toBe(false);

      api.detalhe.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
      await servico.abrir('x9');
      expect(servico.detalheNaoEncontrado()).toBe(false);
      expect(servico.falhouDetalhe()).toBe(true);
      expect(servico.carregandoDetalhe()).toBe(false);
    });

    it('fechar limpa o detalhe e os avisos', async () => {
      await servico.abrir('x1');
      servico.fechar();

      expect(servico.detalhe()).toBeNull();
    });
  });

  describe('ações', () => {
    beforeEach(async () => {
      await servico.aplicarUrl({});
      await servico.abrir('x1');
      api.listar.mockClear();
      api.contagens.mockClear();
    });

    it.each([
      ['aprovar', () => servico.aprovar(), ['x1', undefined]],
      ['reprovar', () => servico.reprovar('tem correção simples'), ['x1', 'tem correção simples']],
      ['revogar', () => servico.revogar('corrigido na v4'), ['x1', 'corrigido na v4']],
      ['cancelar', () => servico.cancelar(), ['x1', undefined]],
    ] as const)('%s chama a API, mostra o novo estado e atualiza a lista e os contadores', async (nome, rodar, args) => {
      const ok = await rodar();

      expect(ok).toBe(true);
      expect(api[nome]).toHaveBeenCalledWith(...args);
      expect(api.listar).toHaveBeenCalledTimes(1);
      expect(api.contagens).toHaveBeenCalledTimes(1);
      expect(servico.detalhe()?.estado).not.toBe('pendente');
      expect(servico.executando()).toBe(false);
    });

    it('autoaprovação do MOR leva o motivo no aprovar', async () => {
      await servico.aprovar('único aprovador disponível');

      expect(api.aprovar).toHaveBeenCalledWith('x1', 'único aprovador disponível');
    });

    it('falha da ação devolve false, mantém o detalhe e avisa; não atualiza a lista', async () => {
      api.aprovar.mockRejectedValueOnce(falha('excecao.sem-permissao', 403));

      expect(await servico.aprovar()).toBe(false);
      expect(servico.falhouAcao()).toBe(true);
      expect(servico.detalhe()?.estado).toBe('pendente');
      expect(api.listar).not.toHaveBeenCalled();
      expect(servico.executando()).toBe(false);
    });

    it('estado-invalido (outra pessoa decidiu antes) recarrega o detalhe e a lista', async () => {
      api.aprovar.mockRejectedValueOnce(falha('excecao.estado-invalido'));
      api.detalhe.mockClear();

      expect(await servico.aprovar()).toBe(false);
      expect(api.detalhe).toHaveBeenCalledWith('x1');
      expect(api.listar).toHaveBeenCalledTimes(1);
    });

    it('duas ações ao mesmo tempo: a segunda é ignorada enquanto a primeira roda', async () => {
      let soltar!: () => void;
      api.aprovar.mockImplementationOnce(() => new Promise((r) => (soltar = () => r(detalhe('x1', { estado: 'ativa' })))));
      const primeira = servico.aprovar();

      expect(servico.executando()).toBe(true);
      expect(await servico.reprovar('motivo suficiente')).toBe(false);
      expect(api.reprovar).not.toHaveBeenCalled();

      soltar();
      expect(await primeira).toBe(true);
    });
  });

  describe('pedido', () => {
    const pedido = {
      aplicacaoId: 'a1', entregaId: null, fluxoId: null, achado: { chaveDoTipo: 'k' }, tipo: 'falso-positivo', ambientes: ['qa'], validaAte: '2026-12-28',
      motivo: 'motivo com mais de vinte caracteres', renovaId: null,
    };

    it('pedir devolve a Exceção criada e atualiza a lista quando ela já foi carregada', async () => {
      await servico.aplicarUrl({});
      api.listar.mockClear();

      const criada = await servico.pedir(pedido);

      expect(api.pedir).toHaveBeenCalledWith(pedido);
      expect(criada?.id).toBe('novo');
      expect(api.listar).toHaveBeenCalledTimes(1);
      expect(servico.pedindo()).toBe(false);
    });

    it('pedido pendente duplicado volta como erro com o código, sem fechar nada', async () => {
      api.pedir.mockRejectedValueOnce(falha('excecao.pedido-pendente-existe'));

      expect(await servico.pedir(pedido)).toBeNull();
      expect(servico.erroDoPedido()).toBe('excecao.pedido-pendente-existe');
      expect(servico.pedindo()).toBe(false);

      await servico.pedir(pedido);
      expect(servico.erroDoPedido()).toBeNull();
    });
  });
});
