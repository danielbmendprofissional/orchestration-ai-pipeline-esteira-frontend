import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { FatiasApiService } from './fatias-api.service';
import { FatiasService } from './fatias.service';
import type { FatiaDoPainel, PainelLista } from './fatias.tipos';

const livre = { pode: true, motivo: null };
const fatia = (parcial: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo: 'P2c', titulo: 'Fatia', estado: 'em-revisao', progresso: null,
  emCorrecao: true, formatoAnterior: false, risco: 'alto', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  acoes: { podeAbrirReview: livre, podeAprovar: livre, podeReprovar: livre, podeReabrir: livre }, review: { estado: 'nenhum', link: null }, decisao: 'nenhuma', ...parcial,
});
const lista = (itens: FatiaDoPainel[]): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [], aplicacoes: [], geradoEm: null, desatualizado: false,
});
const aceito = { acoes: [{ id: 'x2', tipo: 'reabrir', estado: 'pedida', repositorio: 'api', mrIid: 7 }] };

describe('[P2c] FatiasService: reabrir', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let flagP2: boolean;
  let servico: FatiasService;

  beforeEach(() => {
    flagP2 = true;
    api = { listar: vi.fn(async () => lista([fatia()])), reabrir: vi.fn(async () => aceito) };
    TestBed.configureTestingModule({
      providers: [
        { provide: FatiasApiService, useValue: api },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => c === 'P2' && flagP2 } },
      ],
    });
    servico = TestBed.inject(FatiasService);
  });

  it('acoesDaLinha traz a permissão de reabrir como a API mandou', () => {
    const a = servico.acoesDaLinha(fatia({ acoes: { ...fatia().acoes!, podeReabrir: { pode: false, motivo: 'sem-mr-fechada' } } }))!;
    expect(a.reabrir).toEqual({ pode: false, motivo: 'sem-mr-fechada' });
  });

  it('com decisão em andamento a permissão de reabrir vira decisao-em-andamento', () => {
    expect(servico.acoesDaLinha(fatia({ decisao: 'reabrindo' }))!.reabrir).toEqual({ pode: false, motivo: 'decisao-em-andamento' });
  });

  it('202: chama a rota uma vez, devolve as ações pedidas e recarrega a lista uma vez', async () => {
    const r = await servico.reabrir(fatia());

    expect(api['reabrir']).toHaveBeenCalledTimes(1);
    expect(api['reabrir']).toHaveBeenCalledWith('a1', 'P2c');
    expect(r).toEqual({ ok: true, acoes: aceito.acoes });
    expect(api['listar']).toHaveBeenCalledTimes(1);
  });

  it('erro de negócio (409): devolve código e texto da API e recarrega a lista', async () => {
    api['reabrir'].mockRejectedValue(
      new HttpErrorResponse({ status: 409, error: { errors: [{ code: 'fatia.sem-mr-fechada', message: 'Não há MR fechada.', type: 'Conflict' }] } }),
    );

    const r = await servico.reabrir(fatia());

    expect(r).toEqual({ ok: false, codigo: 'fatia.sem-mr-fechada', mensagem: 'Não há MR fechada.' });
    expect(api['listar']).toHaveBeenCalledTimes(1);
  });

  it('podeReabrir falso: recusa localmente com o texto do motivo, sem chamar a API', async () => {
    const r = await servico.reabrir(fatia({ acoes: { ...fatia().acoes!, podeReabrir: { pode: false, motivo: 'papel' } } }));

    expect(r).toEqual({ ok: false, codigo: null, mensagem: 'Seu papel não permite esta ação.' });
    expect(api['reabrir']).not.toHaveBeenCalled();
  });

  it('flag desligada: não chama a API', async () => {
    flagP2 = false;
    const r = await servico.reabrir(fatia());
    expect(r.ok).toBe(false);
    expect(api['reabrir']).not.toHaveBeenCalled();
  });
});
