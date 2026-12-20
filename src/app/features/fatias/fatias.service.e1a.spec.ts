import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { AberturaApiService } from '../entregas/abertura-api.service';
import { FatiasApiService } from './fatias-api.service';
import { FatiasService } from './fatias.service';
import type { FatiaDoPainel, PainelLista } from './fatias.tipos';

const fatia = (codigo: string, extra: Partial<FatiaDoPainel> = {}, aplicacaoId = 'a1'): FatiaDoPainel => ({
  aplicacaoId, aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo: `Fatia ${codigo}`, estado: 'pronta-para-entrega', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag: true, dependeDe: [], entregaId: null, ...extra,
});
const lista = (itens: FatiaDoPainel[]): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [],
  aplicacoes: [{ id: 'a1', nome: 'Valuto', sigla: 'VLT', geradoEm: null, desatualizado: false }],
  geradoEm: null, desatualizado: false,
});

describe('[E1a] FatiasService: seleção e Abrir Entrega', () => {
  let obter: ReturnType<typeof vi.fn>;

  async function montar(flag = true, podeAbrir = true, itens = [fatia('V6'), fatia('V7'), fatia('V8', { flag: false }), fatia('V9', { entregaId: 'e1' }), fatia('X1', {}, 'a2')]) {
    obter = vi.fn(async () => ({ permissoes: { podeAbrir } }));
    TestBed.configureTestingModule({
      providers: [
        { provide: FatiasApiService, useValue: { listar: vi.fn(async () => lista(itens)) } },
        { provide: AberturaApiService, useValue: { obter } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => flag && c === 'E1a' } },
      ],
    });
    const s = TestBed.inject(FatiasService);
    await s.selecionarAba('prontas');
    return s;
  }
  const assentar = () => new Promise((r) => setTimeout(r, 0));

  it('alterna a Fatia selecionada e o botão pede ao menos uma', async () => {
    const s = await montar();
    expect(s.botaoAbrir().habilitado).toBe(false);
    expect(s.botaoAbrir().motivo).toBe('Marque ao menos uma Fatia.');

    s.alternarSelecao(s.itens()[0]);
    await assentar();
    expect(s.estaSelecionada(s.itens()[0])).toBe(true);
    expect(s.botaoAbrir().habilitado).toBe(true);

    s.alternarSelecao(s.itens()[0]);
    expect(s.estaSelecionada(s.itens()[0])).toBe(false);
  });

  it('Fatia sem flag e Fatia numa Entrega não entram na seleção manual', async () => {
    const s = await montar();
    s.alternarSelecao(s.itens()[2]);
    s.alternarSelecao(s.itens()[3]);
    expect(s.estaSelecionada(s.itens()[2])).toBe(false);
    expect(s.estaSelecionada(s.itens()[3])).toBe(false);
    expect(s.botaoAbrir().habilitado).toBe(false);
  });

  it('só uma Aplicação por seleção: marcar em outra é ignorado', async () => {
    const s = await montar();
    s.alternarSelecao(s.itens()[0]);
    s.alternarSelecao(s.itens()[4]);
    expect(s.estaSelecionada(s.itens()[4])).toBe(false);
    expect(s.aplicacaoDaSelecao()).toBe('a1');
  });

  it('o destino leva a Aplicação e os códigos escolhidos mais as Fatias sem flag da mesma Aplicação', async () => {
    const s = await montar();
    s.alternarSelecao(s.itens()[1]);
    s.alternarSelecao(s.itens()[0]);
    expect(s.destinoDaAbertura()).toEqual({ aplicacao: 'a1', fatias: 'V7,V6,V8' });
  });

  it('pergunta a permissão à leitura da Abertura da Aplicação, uma vez', async () => {
    const s = await montar(true, false);
    s.alternarSelecao(s.itens()[0]);
    s.alternarSelecao(s.itens()[1]);
    await assentar();
    expect(obter).toHaveBeenCalledTimes(1);
    expect(obter).toHaveBeenCalledWith('a1');
    expect(s.botaoAbrir().habilitado).toBe(false);
    expect(s.botaoAbrir().motivo).toBe('Você não tem permissão para abrir Entrega nesta Aplicação.');
  });

  it('enquanto confere a permissão e se a conferência falha, o botão fica desativado com o motivo', async () => {
    const s = await montar();
    obter.mockImplementation(() => new Promise(() => undefined));
    s.alternarSelecao(s.itens()[0]);
    expect(s.botaoAbrir()).toEqual({ visivel: true, habilitado: false, motivo: 'Conferindo a permissão…' });
  });

  it('falha ao conferir: desativado com o motivo', async () => {
    const s = await montar();
    obter.mockRejectedValue(new Error('x'));
    s.alternarSelecao(s.itens()[0]);
    await assentar();
    expect(s.botaoAbrir().habilitado).toBe(false);
    expect(s.botaoAbrir().motivo).toBe('Não foi possível conferir a permissão para abrir Entrega.');
  });

  it('trocar de aba limpa a seleção; o botão só existe na aba Prontas', async () => {
    const s = await montar();
    s.alternarSelecao(s.itens()[0]);
    await s.selecionarAba('todas');
    expect(s.botaoAbrir().visivel).toBe(false);
    await s.selecionarAba('prontas');
    expect(s.estaSelecionada(s.itens()[0])).toBe(false);
  });

  it('Features:E1a desligada: sem seleção, sem botão e sem chamar a API de Abertura', async () => {
    const s = await montar(false);
    s.alternarSelecao(s.itens()[0]);
    expect(s.abrirEntregaLigada()).toBe(false);
    expect(s.estaSelecionada(s.itens()[0])).toBe(false);
    expect(s.botaoAbrir().visivel).toBe(false);
    expect(obter).not.toHaveBeenCalled();
  });
});
