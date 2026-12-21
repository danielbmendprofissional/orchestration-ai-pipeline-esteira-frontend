import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { FatiasApiService } from './fatias-api.service';
import { FatiasService } from './fatias.service';
import type { FatiaDoPainel, PainelLista } from './fatias.tipos';

const fatia = (parcial: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo: 'X1', titulo: 'Fatia', estado: 'pronta-para-entrega', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag: false, permissoes: { podeLiberar: false, podeExcluir: true }, ...parcial,
});
const lista = (itens: FatiaDoPainel[]): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [], aplicacoes: [], geradoEm: null, desatualizado: false,
});
const erroApi = (status: number, code: string) => new HttpErrorResponse({ status, error: { errors: [{ code, message: 'texto da API' }] } });
const issue = { numero: 9, link: '/ws/-/issues/9' };

describe('[E8] FatiasService excluir Fatia Pronta', () => {
  let api: Record<'listar' | 'excluir' | 'pedirLimpeza', ReturnType<typeof vi.fn>>;
  let flags: Record<string, boolean>;
  let servico: FatiasService;

  beforeEach(() => {
    flags = { E8: true, E7b: false };
    api = {
      listar: vi.fn(async () => lista([fatia()])),
      excluir: vi.fn(async () => ({ codigoFatia: 'X1', estado: 'excluida', semFlag: true, issueDeLimpeza: issue })),
      pedirLimpeza: vi.fn(async () => ({ codigoFatia: 'X1', estado: 'excluida', semFlag: true, issueDeLimpeza: issue })),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: FatiasApiService, useValue: api },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => !!flags[c] } },
      ],
    });
    servico = TestBed.inject(FatiasService);
  });

  it('sem E8 ligada não oferece nem chama a API', async () => {
    flags['E8'] = false;
    expect(servico.excluirProntaLigada()).toBe(false);
    expect(await servico.excluirPronta(fatia(), 'motivo bem longo')).toEqual({ ok: false, codigo: null, mensagem: null });
    expect(api.excluir).not.toHaveBeenCalled();
  });

  it('motivo fora de 10 a 2000 não chega à API', async () => {
    const r = await servico.excluirPronta(fatia(), '  curto  ');
    expect(r).toMatchObject({ ok: false, codigo: 'exclusao.motivo-invalido' });
    expect(api.excluir).not.toHaveBeenCalled();
  });

  it('excluir devolve semFlag e a issue, e recarrega a lista', async () => {
    const r = await servico.excluirPronta(fatia(), '  escopo cancelado pela área ');
    expect(api.excluir).toHaveBeenCalledWith('a1', 'X1', 'escopo cancelado pela área');
    expect(r).toEqual({ ok: true, dados: { semFlag: true, issueDeLimpeza: issue } });
    expect(api.listar).toHaveBeenCalled();
  });

  it('issue nula (GitLab falhou depois) volta como nula', async () => {
    api.excluir.mockResolvedValue({ codigoFatia: 'X1', estado: 'excluida', semFlag: false });
    const r = await servico.excluirPronta(fatia(), 'escopo cancelado pela área');
    expect(r).toEqual({ ok: true, dados: { semFlag: false, issueDeLimpeza: null } });
  });

  it('ação aceita com recarga que falha continua sucesso', async () => {
    api.listar.mockRejectedValue(new Error('rede'));
    const r = await servico.excluirPronta(fatia(), 'escopo cancelado pela área');
    expect(r.ok).toBe(true);
  });

  it('um envio por vez', async () => {
    let solta!: () => void;
    api.excluir.mockImplementation(() => new Promise((res) => { solta = () => res({ codigoFatia: 'X1', estado: 'excluida', semFlag: false }); }));
    const a = servico.excluirPronta(fatia(), 'escopo cancelado pela área');
    expect(await servico.excluirPronta(fatia(), 'escopo cancelado pela área')).toEqual({ ok: false, codigo: null, mensagem: null });
    solta();
    await a;
    expect(api.excluir).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['exclusao.fatia-em-entrega', 409],
    ['exclusao.fatia-nao-pronta', 409],
    ['exclusao.conflito', 409],
    ['exclusao.flag-desconhecido', 422],
    ['gitlab.indisponivel', 503],
  ])('erro %s vira mensagem pt-BR própria', async (code, status) => {
    api.excluir.mockRejectedValue(erroApi(status, code));
    const r = await servico.excluirPronta(fatia(), 'escopo cancelado pela área');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.codigo).toBe(code);
      expect(r.mensagem).not.toBe('texto da API');
      expect(r.mensagem?.length).toBeGreaterThan(10);
    }
  });

  it('pedirLimpeza reenvia e devolve a issue', async () => {
    const r = await servico.pedirLimpeza(fatia());
    expect(api.pedirLimpeza).toHaveBeenCalledWith('a1', 'X1');
    expect(r).toEqual({ ok: true, dados: { semFlag: true, issueDeLimpeza: issue } });
  });

  it('pedirLimpeza com erro devolve a mensagem', async () => {
    api.pedirLimpeza.mockRejectedValue(erroApi(503, 'gitlab.indisponivel'));
    const r = await servico.pedirLimpeza(fatia());
    expect(r.ok).toBe(false);
  });
});
