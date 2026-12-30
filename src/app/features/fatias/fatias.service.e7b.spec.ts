import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { EntregasApiService } from '../entregas/entregas-api.service';
import { LiberacaoApiService } from '../entregas/liberacao-api.service';
import { FatiasApiService } from './fatias-api.service';
import { FatiasService } from './fatias.service';
import type { FatiaDoPainel, PainelLista } from './fatias.tipos';

const fatia = (parcial: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo: 'X1', titulo: 'Fatia', estado: 'aguardando-liberacao', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  liberacao: { estado: 'aguardando', idadeDias: 2, liberadaDepois: false, entregaId: 'e1' },
  permissoes: { podeLiberar: true, podeExcluir: true }, ...parcial,
});
const lista = (itens: FatiaDoPainel[]): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [], aplicacoes: [], geradoEm: null, desatualizado: false,
});
const erroApi = (status: number, code: string) => new HttpErrorResponse({ status, error: { errors: [{ code, message: 'texto da API' }] } });

describe('[E7b] FatiasService liberar depois e excluir', () => {
  let api: Record<'listar' | 'liberarDepois' | 'excluir', ReturnType<typeof vi.fn>>;
  let liberacaoApi: Record<'desligarFlag' | 'reaplicarFlag', ReturnType<typeof vi.fn>>;
  let entregasApi: Record<'reexecutarLiberacao', ReturnType<typeof vi.fn>>;
  let flag: boolean;
  let servico: FatiasService;

  beforeEach(() => {
    flag = true;
    api = {
      listar: vi.fn(async () => lista([fatia()])),
      liberarDepois: vi.fn(async () => ({ codigoFatia: 'X1', estado: 'liberando' })),
      excluir: vi.fn(async () => ({ codigoFatia: 'X1', estado: 'excluida' })),
    };
    liberacaoApi = { desligarFlag: vi.fn(async () => undefined), reaplicarFlag: vi.fn(async () => undefined) };
    entregasApi = { reexecutarLiberacao: vi.fn(async () => ({})) };
    TestBed.configureTestingModule({
      providers: [
        { provide: FatiasApiService, useValue: api },
        { provide: LiberacaoApiService, useValue: liberacaoApi },
        { provide: EntregasApiService, useValue: entregasApi },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => c === 'E7b' && flag } },
      ],
    });
    servico = TestBed.inject(FatiasService);
  });

  it('com E7b desligada não oferece nem pede as abas novas, e as ações nem chegam à API', async () => {
    flag = false;
    expect(servico.abasNovasLigadas()).toBe(false);
    await servico.selecionarAba('aguardando');
    expect(api.listar).not.toHaveBeenCalled();
    expect(servico.aba()).toBe('andamento');
    expect(await servico.liberarDepois(fatia(), null)).toEqual({ ok: false, codigo: null, mensagem: null });
    expect(api.liberarDepois).not.toHaveBeenCalled();
    await servico.carregarContagemAguardando();
    expect(api.listar).not.toHaveBeenCalled();
  });

  it('com E7b ligada seleciona a aba nova e pede à API', async () => {
    await servico.selecionarAba('aguardando');
    expect(servico.aba()).toBe('aguardando');
    expect(api.listar.mock.calls[0][0].aba).toBe('aguardando');
  });

  it('liberarDepois envia o motivo, devolve ok e recarrega lista e contagem', async () => {
    api.listar.mockResolvedValue({ ...lista([fatia()]), total: 3 });
    const r = await servico.liberarDepois(fatia(), 'motivo da autoaprovação');
    expect(r).toEqual({ ok: true });
    expect(api.liberarDepois).toHaveBeenCalledWith('a1', 'X1', 'motivo da autoaprovação');
    expect(api.listar).toHaveBeenCalledTimes(2);
    expect(servico.contagemAguardando()).toBe(3);
    expect(servico.enviando()).toBeNull();
  });

  it('mapeia o code do erro para mensagem em pt-BR e não recarrega em erro de validação', async () => {
    api.liberarDepois.mockRejectedValue(erroApi(409, 'flag.dependencia-nao-liberada'));
    const r = await servico.liberarDepois(fatia(), null);
    expect(r.ok).toBe(false);
    expect(r).toMatchObject({ codigo: 'flag.dependencia-nao-liberada' });
    expect(r.ok === false && r.mensagem).toMatch(/depend/i);
  });

  it('[E7b] critério 17: ação aceita cuja recarga falha continua sendo sucesso', async () => {
    api.listar.mockRejectedValue(new Error('rede'));
    const r = await servico.liberarDepois(fatia(), null);
    expect(r).toEqual({ ok: true });
    const e = await servico.excluir(fatia(), 'motivo bem longo aqui');
    expect(e).toEqual({ ok: true });
  });

  it('um envio por vez: o segundo clique durante o envio não chama a API', async () => {
    let liberar!: () => void;
    api.liberarDepois.mockReturnValue(new Promise((res) => (liberar = () => res({ codigoFatia: 'X1', estado: 'liberando' }))));
    const primeiro = servico.liberarDepois(fatia(), null);
    expect(servico.enviando()).toBe('a1/X1');
    const segundo = await servico.excluir(fatia({ codigo: 'X2' }), 'motivo bem longo aqui');
    expect(segundo.ok).toBe(false);
    expect(api.excluir).not.toHaveBeenCalled();
    liberar();
    await primeiro;
    expect(api.liberarDepois).toHaveBeenCalledTimes(1);
  });

  it('excluir valida o motivo (10 a 2000) antes de chamar a API', async () => {
    const curto = await servico.excluir(fatia(), 'curto');
    expect(curto).toMatchObject({ ok: false, codigo: 'exclusao.motivo-invalido' });
    const longo = await servico.excluir(fatia(), 'x'.repeat(2001));
    expect(longo).toMatchObject({ ok: false, codigo: 'exclusao.motivo-invalido' });
    expect(api.excluir).not.toHaveBeenCalled();
    expect(await servico.excluir(fatia(), '  motivo válido!  ')).toEqual({ ok: true });
    expect(api.excluir).toHaveBeenCalledWith('a1', 'X1', 'motivo válido!');
  });

  it('erro de excluir 409 vira resultado com mensagem', async () => {
    api.excluir.mockRejectedValue(erroApi(409, 'flag.em-aplicacao'));
    const r = await servico.excluir(fatia(), 'motivo bem longo aqui');
    expect(r).toMatchObject({ ok: false, codigo: 'flag.em-aplicacao' });
  });

  it('falha-ao-liberar: Reexecutar, Reaplicar e Desligar reaproveitam as rotas da E7', async () => {
    const f = fatia({ liberacao: { estado: 'falha-ao-liberar', idadeDias: 1, liberadaDepois: true, entregaId: 'e9' } });
    expect(await servico.reexecutarLiberacao(f)).toEqual({ ok: true });
    expect(entregasApi.reexecutarLiberacao).toHaveBeenCalledWith('e9', 'X1');
    expect(await servico.reaplicar(f)).toEqual({ ok: true });
    expect(liberacaoApi.reaplicarFlag).toHaveBeenCalledWith('a1', 'X1');
    expect(await servico.desligar(f, 'motivo de desligar', null)).toEqual({ ok: true });
    expect(liberacaoApi.desligarFlag).toHaveBeenCalledWith('a1', 'X1', 'motivo de desligar', null);
  });
});
