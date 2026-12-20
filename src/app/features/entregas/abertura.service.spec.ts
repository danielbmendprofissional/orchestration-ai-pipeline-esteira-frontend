import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AplicacoesApiService } from '../aplicacoes/aplicacoes-api.service';
import { AberturaApiService } from './abertura-api.service';
import { AberturaService } from './abertura.service';
import type { Abertura, FatiaDaAbertura } from './abertura.tipos';

const API = 'p-api';
const FRONT = 'p-front';
const fatia = (codigo: string, extra: Partial<FatiaDaAbertura> = {}): FatiaDaAbertura => ({
  codigo, titulo: `Fatia ${codigo}`, projetos: [FRONT], flag: true, risco: 'baixo', dependeDe: [], emEntrega: false, entregaId: null, ...extra,
});
const abertura = (over: Partial<Abertura> = {}): Abertura => ({
  aplicacaoId: 'a1',
  projetos: [
    { id: FRONT, nome: 'valuto-frontend', repositorio: 'frontend', versaoEmProducao: '2.0.3', dependeDe: [API] },
    { id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] },
  ],
  fatias: [fatia('V6'), fatia('V7', { projetos: [API, FRONT] }), fatia('V8', { projetos: [API], flag: false, risco: 'alto' }), fatia('V15', { projetos: [API] })],
  permissoes: { podeAbrir: true },
  avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
  ...over,
});
const erroDaApi = (code: string, message: string) =>
  new HttpErrorResponse({ status: 422, error: { errors: [{ code, message, type: 'Failure' }] } });

describe('[E1a] AberturaService', () => {
  const api = { obter: vi.fn(), abrir: vi.fn() };
  const aplicacoes = { listar: vi.fn() };
  let s: AberturaService;

  const iniciar = async (fatias: string[] = ['V6', 'V7'], aplicacao: string | null = 'a1') => {
    await s.iniciar(aplicacao, fatias);
    return s;
  };
  const codigos = () => s.fatiasSelecionadas().map((f) => f.codigo);

  beforeEach(() => {
    api.obter.mockReset().mockResolvedValue(abertura());
    api.abrir.mockReset().mockResolvedValue('e-novo');
    aplicacoes.listar.mockReset().mockResolvedValue({ itens: [{ id: 'a1', nome: 'Valuto', ativa: true }, { id: 'a2', nome: 'Portal', ativa: true }, { id: 'a3', nome: 'Velha', ativa: false }], total: 3, totalPaginas: 1, pagina: 1, tamanho: 100 });
    TestBed.configureTestingModule({
      providers: [AberturaService, { provide: AberturaApiService, useValue: api }, { provide: AplicacoesApiService, useValue: aplicacoes }],
    });
    s = TestBed.inject(AberturaService);
  });

  describe('seleção inicial', () => {
    it('?fatias pré-seleciona e as sem flag entram sempre, travadas', async () => {
      await iniciar(['V6', 'V7']);
      expect(codigos().sort()).toEqual(['V6', 'V7', 'V8']);
      expect(s.estaTravada(s.fatiasSelecionadas().find((f) => f.codigo === 'V8')!)).toBe(true);
      expect(s.estaTravada(s.fatiasSelecionadas().find((f) => f.codigo === 'V6')!)).toBe(false);
    });

    it('sem o parâmetro, só as Fatias sem flag', async () => {
      await iniciar([]);
      expect(codigos()).toEqual(['V8']);
    });

    it('código pedido que não é Pronta fica de fora e é avisado', async () => {
      await iniciar(['V6', 'ZZ9']);
      expect(codigos()).not.toContain('ZZ9');
      expect(s.ignoradas()).toEqual(['ZZ9']);
    });

    it('lista as Aplicações ativas e usa a do parâmetro; sem parâmetro, a primeira', async () => {
      await iniciar(['V6'], 'a2');
      expect(s.aplicacoes().map((a) => a.id)).toEqual(['a1', 'a2']);
      expect(api.obter).toHaveBeenCalledWith('a2');
      await iniciar(['V6'], null);
      expect(api.obter).toHaveBeenLastCalledWith('a1');
    });

    it('Tentar de novo depois de falha de carga mantém a seleção vinda de ?fatias=', async () => {
      api.obter.mockReset().mockRejectedValueOnce(new HttpErrorResponse({ status: 500 })).mockResolvedValue(abertura());
      await s.iniciar('a1', ['V6', 'V7']);
      expect(s.erro()).toBe('falha');
      await s.tentarDeNovo();
      expect(s.erro()).toBeNull();
      expect(codigos()).toEqual(['V6', 'V7', 'V8']); // V8 sem flag trava junto da V7 (API), como na carga inicial
    });

    it('Abertura 404 vira erro "nao-encontrada"; outra falha, "falha"', async () => {
      api.obter.mockRejectedValueOnce(new HttpErrorResponse({ status: 404 }));
      await iniciar();
      expect(s.erro()).toBe('nao-encontrada');
      api.obter.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
      await iniciar();
      expect(s.erro()).toBe('falha');
    });
  });

  describe('trava das Fatias sem flag só nos Projetos tocados pela seleção', () => {
    const cenario = () =>
      api.obter.mockResolvedValue(abertura({ fatias: [fatia('X9', { flag: false }), fatia('V7', { projetos: [API] }), fatia('V6')] }));
    const travada = (c: string) => s.estaTravada(s.fatiasSelecionadas().find((f) => f.codigo === c)!);

    it('seleção só de V7 (API) não trava nem arrasta a X9 (front)', async () => {
      cenario();
      await iniciar(['V7']);
      expect(codigos()).toEqual(['V7']);
      expect(s.fluxos().map((f) => f.projeto.id)).toEqual([API]);
      expect(s.disponiveis().map((f) => f.codigo)).toContain('X9');
    });

    it('selecionar uma Fatia do front passa a travar a X9; desmarcar destrava e a solta', async () => {
      cenario();
      await iniciar(['V7']);
      s.adicionar('V6');
      expect(codigos().sort()).toEqual(['V6', 'V7', 'X9']);
      expect(travada('X9')).toBe(true);
      s.remover('X9');
      expect(codigos()).toContain('X9');
      s.remover('V6');
      expect(codigos()).toEqual(['V7']);
    });

    it('X9 escolhida sozinha não fica travada e pode ser tirada', async () => {
      cenario();
      await iniciar(['V7']);
      s.adicionar('X9');
      expect(travada('X9')).toBe(false);
      s.remover('X9');
      expect(codigos()).toEqual(['V7']);
    });
  });

  describe('Fatias', () => {
    it('remover tira Fatia com flag e recusa a sem flag', async () => {
      await iniciar();
      s.remover('V6');
      s.remover('V8');
      expect(codigos().sort()).toEqual(['V7', 'V8']);
    });

    it('acrescentar traz uma Pronta que não estava; Fatia em Entrega não é oferecida', async () => {
      api.obter.mockResolvedValue(abertura({ fatias: [fatia('V6'), fatia('V9', { emEntrega: true, entregaId: 'e9' })] }));
      await iniciar(['V6']);
      expect(s.disponiveis().map((f) => f.codigo)).toEqual([]);
      api.obter.mockResolvedValue(abertura());
      await iniciar(['V6']);
      expect(s.disponiveis().map((f) => f.codigo)).toEqual(['V7', 'V8', 'V15']);
      s.adicionar('V15');
      expect(codigos()).toContain('V15');
    });
  });

  describe('Fluxos', () => {
    it('um Fluxo por Projeto tocado, API antes do front, minor por padrão sobre a versão em produção', async () => {
      await iniciar(['V6', 'V7']);
      expect(s.fluxos().map((f) => [f.projeto.nome, f.fatias.map((x) => x.codigo), f.major, f.versaoPrevista])).toEqual([
        ['valuto-api', ['V7', 'V8'], false, '3.8.0'],
        ['valuto-frontend', ['V6', 'V7'], false, '2.1.0'],
      ]);
    });

    it('marcar a compatibilidade troca para major e recalcula só aquele Fluxo', async () => {
      await iniciar(['V6', 'V7']);
      s.alternarMajor(API);
      expect(s.fluxos().map((f) => f.versaoPrevista)).toEqual(['4.0.0', '2.1.0']);
      s.alternarMajor(API);
      expect(s.fluxos()[0].versaoPrevista).toBe('3.8.0');
    });
  });

  describe('botão Abrir Entrega (critério 14)', () => {
    it('falta nome: desativado com "Falta: dê um nome à Entrega"', async () => {
      await iniciar();
      expect(s.faltas()).toEqual(['dê um nome à Entrega']);
      s.definirNome('Cartões');
      expect(s.faltas()).toEqual([]);
      s.definirNome('   ');
      expect(s.faltas()).toEqual(['dê um nome à Entrega']);
    });

    it('nome acima de 80 caracteres também falta', async () => {
      await iniciar();
      s.definirNome('x'.repeat(81));
      expect(s.faltas()).toEqual(['dê um nome de até 80 caracteres à Entrega']);
    });

    it('sem Fatia nenhuma falta escolher', async () => {
      api.obter.mockResolvedValue(abertura({ fatias: [fatia('V6')] }));
      await iniciar([]);
      s.definirNome('x');
      expect(s.faltas()).toEqual(['escolha ao menos uma Fatia']);
    });

    it('limpeza pendente que bloqueia um Projeto da seleção bloqueia; a que não bloqueia só avisa', async () => {
      api.obter.mockResolvedValue(abertura({ avisos: { vaoJunto: [], dependenciaNaoPublicada: [], limpezasPendentes: [
        { projetoId: API, itens: [{ codigo: 'V16-L', fatia: 'V16', bloqueia: true }] },
        { projetoId: FRONT, itens: [{ codigo: 'V14-L', fatia: 'V14', bloqueia: false }] },
      ] } }));
      await iniciar(['V6', 'V7']);
      s.definirNome('x');
      expect(s.bloqueios().map((b) => b.codigo)).toEqual(['entrega.projeto-com-limpeza-pendente']);
      expect(s.faltas()).toEqual(['limpeza pendente em valuto-api (V16-L)']);
    });

    it('limpeza que está na própria seleção (V6-L) não bloqueia; a de outra Fatia continua bloqueando', async () => {
      const avisos = (itens: { codigo: string; fatia: string; bloqueia: boolean }[]) => ({ vaoJunto: [], dependenciaNaoPublicada: [], limpezasPendentes: [{ projetoId: FRONT, itens }] });
      api.obter.mockResolvedValue(abertura({ fatias: [fatia('V6'), fatia('V6-L', { flag: false })], avisos: avisos([{ codigo: 'V6-L', fatia: 'V6', bloqueia: true }]) }));
      await iniciar(['V6', 'V6-L']);
      s.definirNome('x');
      expect(s.fatiasSelecionadas().map((f) => f.codigo)).toContain('V6-L');
      expect(s.bloqueios()).toEqual([]);
      expect(s.faltas()).toEqual([]);

      api.obter.mockResolvedValue(abertura({ fatias: [fatia('V6'), fatia('V6-L', { flag: false })], avisos: avisos([{ codigo: 'V6-L', fatia: 'V6', bloqueia: true }, { codigo: 'V14-L', fatia: 'V14', bloqueia: true }]) }));
      await iniciar(['V6', 'V6-L']);
      s.definirNome('x');
      expect(s.faltas()).toEqual(['limpeza pendente em valuto-frontend (V14-L)']);
    });

    it('limpeza de Projeto fora da seleção não bloqueia', async () => {
      api.obter.mockResolvedValue(abertura({ fatias: [fatia('V6')], avisos: { vaoJunto: [], dependenciaNaoPublicada: [], limpezasPendentes: [
        { projetoId: API, itens: [{ codigo: 'V16-L', fatia: 'V16', bloqueia: true }] },
      ] } }));
      await iniciar(['V6']);
      s.definirNome('x');
      expect(s.faltas()).toEqual([]);
    });

    it('Fatia pedida que já está numa Entrega bloqueia até ser tirada', async () => {
      api.obter.mockResolvedValue(abertura({ fatias: [fatia('V6'), fatia('V7', { emEntrega: true, entregaId: 'e9' })] }));
      await iniciar(['V6', 'V7']);
      s.definirNome('x');
      expect(s.faltas()).toEqual(['a Fatia V7 já está numa Entrega aberta']);
      s.remover('V7');
      expect(s.faltas()).toEqual([]);
    });

    it('dependência não publicada só avisa e não desativa o botão', async () => {
      api.obter.mockResolvedValue(abertura({ avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [{ fatia: 'V6', dependencia: 'V9' }, { fatia: 'V15', dependencia: 'V2' }] } }));
      await iniciar(['V6', 'V7']);
      s.definirNome('x');
      expect(s.faltas()).toEqual([]);
      expect(s.avisosSemBloqueio().map((a) => a.texto)).toEqual([expect.stringContaining('V9')]);
    });

    it('Fatia só de front cujo Projeto depende de API com Fatias não publicadas fora da Entrega só avisa', async () => {
      api.obter.mockResolvedValue(abertura({ fatias: [fatia('V6'), fatia('V15', { projetos: [API] })] }));
      await iniciar(['V6']);
      s.remover('V15');
      expect(s.avisosSemBloqueio().map((a) => a.texto)).toEqual([expect.stringContaining('valuto-api')]);
    });

    it('sem permissão para abrir, falta a permissão', async () => {
      api.obter.mockResolvedValue(abertura({ permissoes: { podeAbrir: false } }));
      await iniciar();
      s.definirNome('x');
      expect(s.faltas()).toEqual(['você não tem permissão para abrir Entrega nesta Aplicação']);
    });
  });

  describe('Conferência de escopo (critério 15)', () => {
    it('"vão junto" só traz o que a seleção arrasta sem ter sido escolhido (V7 tirada vai junto), sem repetir', async () => {
      api.obter.mockResolvedValue(abertura({ avisos: { dependenciaNaoPublicada: [], limpezasPendentes: [], vaoJunto: [
        { fatia: 'V6', projetoId: FRONT, arrasta: [{ codigo: 'V7', titulo: 'Exportação', flag: true }, { codigo: 'V20', titulo: 'Extra', flag: true }] },
        { fatia: 'V7', projetoId: FRONT, arrasta: [{ codigo: 'V6', titulo: 'Cartões', flag: true }, { codigo: 'V20', titulo: 'Extra', flag: true }] },
        { fatia: 'V15', projetoId: API, arrasta: [{ codigo: 'V8', titulo: 'x', flag: false }] },
      ] } }));
      await iniciar(['V6']);
      s.remover('V7');
      expect(s.vaoJunto().map((v) => v.codigo)).toEqual(['V7', 'V20']);
    });

    it('limpezas pendentes dos Projetos da seleção, com o que bloqueia marcado', async () => {
      api.obter.mockResolvedValue(abertura({ avisos: { vaoJunto: [], dependenciaNaoPublicada: [], limpezasPendentes: [
        { projetoId: FRONT, itens: [{ codigo: 'V14-L', fatia: 'V14', bloqueia: false }] },
      ] } }));
      await iniciar(['V6']);
      expect(s.limpezas()).toEqual([{ projeto: 'valuto-frontend', codigo: 'V14-L', fatia: 'V14', bloqueia: false }]);
    });
  });

  describe('abrir (critério 17)', () => {
    it('manda só códigos por Fluxo, na ordem API → front, e devolve o id', async () => {
      await iniciar(['V6', 'V7']);
      s.definirNome('  Cartões e exportação ');
      s.alternarMajor(API);
      const id = await s.abrir();
      expect(id).toBe('e-novo');
      expect(api.abrir).toHaveBeenCalledWith('a1', {
        nome: 'Cartões e exportação',
        fluxos: [
          { projetoId: API, tipoMudanca: 'major', fatias: ['V7', 'V8'] },
          { projetoId: FRONT, tipoMudanca: 'minor', fatias: ['V6', 'V7'] },
        ],
      });
    });

    it('durante a troca de Aplicação (carregando), não chama a API com a seleção antiga', async () => {
      await iniciar(['V6', 'V7']);
      s.definirNome('x');
      let liberar!: (v: Abertura) => void;
      api.obter.mockReturnValueOnce(new Promise<Abertura>((r) => (liberar = r)));
      const troca = s.trocarAplicacao('a2');
      expect(s.carregando()).toBe(true);
      expect(await s.abrir()).toBeNull();
      expect(api.abrir).not.toHaveBeenCalled();
      liberar(abertura({ aplicacaoId: 'a2' }));
      await troca;
      expect(s.carregando()).toBe(false);
    });

    it('com falta, não chama a API', async () => {
      await iniciar();
      expect(await s.abrir()).toBeNull();
      expect(api.abrir).not.toHaveBeenCalled();
    });

    it('erro de domínio: guarda a mensagem da API e mantém nome, Fatias e tipo', async () => {
      api.abrir.mockRejectedValue(erroDaApi('entrega.fatia-em-entrega', 'A Fatia V7 já está numa Entrega aberta.'));
      await iniciar(['V6', 'V7']);
      s.definirNome('Cartões');
      s.alternarMajor(FRONT);
      expect(await s.abrir()).toBeNull();
      expect(s.erroDeDominio()).toBe('A Fatia V7 já está numa Entrega aberta.');
      expect(s.nome()).toBe('Cartões');
      expect(codigos().sort()).toEqual(['V6', 'V7', 'V8']);
      expect(s.fluxos().find((f) => f.projeto.id === FRONT)!.major).toBe(true);
      expect(s.enviando()).toBe(false);
    });

    it.each([
      ['entrega.main-vermelha', 'A main de valuto-api está vermelha.', 'main vermelha'],
      ['entrega.projeto-com-fluxo-parado', 'O Projeto valuto-api tem um Fluxo parado.', 'Fluxo parado no Projeto'],
      ['entrega.dependencia-ausente', 'A Fatia V7 depende da V2, que não está Pronta.', 'dependência ausente'],
    ])('%s bloqueia o botão até a seleção mudar', async (codigo, mensagem, falta) => {
      api.abrir.mockRejectedValue(erroDaApi(codigo, mensagem));
      await iniciar(['V6', 'V7']);
      s.definirNome('x');
      await s.abrir();
      expect(s.bloqueios().map((b) => b.mensagem)).toEqual([mensagem]);
      expect(s.faltas()).toEqual([falta]);
      s.remover('V7');
      expect(s.bloqueios()).toEqual([]);
      expect(s.faltas()).toEqual([]);
    });

    it('erro sem corpo de domínio (rede) fica com mensagem genérica e sem bloqueio', async () => {
      api.abrir.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
      await iniciar();
      s.definirNome('x');
      await s.abrir();
      expect(s.erroDeDominio()).toBe('Não foi possível abrir a Entrega. Tente de novo em instantes.');
      expect(s.faltas()).toEqual([]);
    });

    it('nova tentativa limpa o erro anterior', async () => {
      api.abrir.mockRejectedValueOnce(erroDaApi('entrega.nome-invalido', 'Nome inválido.'));
      await iniciar();
      s.definirNome('x');
      await s.abrir();
      expect(s.erroDeDominio()).toBe('Nome inválido.');
      await s.abrir();
      expect(s.erroDeDominio()).toBeNull();
    });
  });
});
