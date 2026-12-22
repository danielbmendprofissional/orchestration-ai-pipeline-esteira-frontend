import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { EntregasApiService } from '../entregas/entregas-api.service';
import { ExcecoesApiService } from '../excecoes/excecoes-api.service';
import { FatiasApiService } from '../fatias/fatias-api.service';
import { AguardandoDecisaoService } from './aguardando-decisao.service';
import type { ItemDaCaixa } from './aguardando.tipos';

const ENTREGA = '019c0000-0000-7000-8000-000000000001';
const APP = '019a0000-0000-7000-8000-000000000001';
const item = (tipo: ItemDaCaixa['tipo'], id: string): ItemDaCaixa => ({
  id: `${tipo}:${id}`, secao: 'decisoes', tipo, titulo: 't', referencia: 'r', contexto: 'c', evidencias: [], aplicacao: { id: APP, nome: 'Valuto' },
  papel: 'Publicador', haMinutos: 5, link: '/aguardando#item=x', acoes: [],
});
const entrega = (etapas: Record<string, unknown>[], fatias: Record<string, unknown>[] = []) => ({
  id: ENTREGA, fluxos: [{ id: 'f1', estado: 'em-andamento', etapas, fatias }],
});
const erro = (status: number, code: string) => new HttpErrorResponse({ status, error: { errors: [{ code, message: `msg ${code}`, type: 'x' }] } });

describe('[E3b] AguardandoDecisaoService', () => {
  const entregas = { obter: vi.fn(), aprovar: vi.fn(), reprovar: vi.fn(), confirmar: vi.fn(), liberar: vi.fn() };
  const excecoes = { aprovar: vi.fn(), reprovar: vi.fn() };
  const fatias = { aprovar: vi.fn(), reprovar: vi.fn() };
  let s: AguardandoDecisaoService;

  beforeEach(() => {
    for (const m of [...Object.values(entregas), ...Object.values(excecoes), ...Object.values(fatias)]) m.mockReset().mockResolvedValue({});
    TestBed.configureTestingModule({
      providers: [{ provide: EntregasApiService, useValue: entregas }, { provide: ExcecoesApiService, useValue: excecoes }, { provide: FatiasApiService, useValue: fatias }],
    });
    s = TestBed.inject(AguardandoDecisaoService);
  });

  it('aprovar etapa chama o mesmo aprovar da tela da Entrega, achando o Fluxo que espera a Etapa, com o motivo da autoaprovação', async () => {
    entregas.obter.mockResolvedValue(entrega([{ etapa: 'qa', estado: 'aguardando-aprovacao' }]));
    const r = await s.decidir(item('aprovar-etapa', `${ENTREGA}:qa`), 'aprovar', 'eu mesmo abri');
    expect(entregas.obter).toHaveBeenCalledWith(ENTREGA);
    expect(entregas.aprovar).toHaveBeenCalledWith(ENTREGA, 'f1', 'qa', 'eu mesmo abri');
    expect(r).toEqual({ resultado: 'feita' });
  });

  it('reprovar etapa envia o motivo; aprovar sem motivo manda null', async () => {
    entregas.obter.mockResolvedValue(entrega([{ etapa: 'hml', estado: 'aguardando-aprovacao' }]));
    await s.decidir(item('aprovar-etapa', `${ENTREGA}:hml`), 'reprovar', 'falta o teste do fechamento');
    expect(entregas.reprovar).toHaveBeenCalledWith(ENTREGA, 'f1', 'hml', 'falta o teste do fechamento');
    await s.decidir(item('aprovar-etapa', `${ENTREGA}:hml`), 'aprovar', '');
    expect(entregas.aprovar).toHaveBeenCalledWith(ENTREGA, 'f1', 'hml', null);
  });

  it('etapa que não espera mais aprovação (outra pessoa decidiu) vira "já decidida" sem chamar nada', async () => {
    entregas.obter.mockResolvedValue(entrega([{ etapa: 'qa', estado: 'concluido' }]));
    expect(await s.decidir(item('aprovar-etapa', `${ENTREGA}:qa`), 'aprovar', '')).toEqual({ resultado: 'ja-decidida' });
    expect(entregas.aprovar).not.toHaveBeenCalled();
  });

  it('Entrega que não existe mais (404) vira "já decidida"', async () => {
    entregas.obter.mockRejectedValue(new HttpErrorResponse({ status: 404 }));
    expect(await s.decidir(item('aprovar-etapa', `${ENTREGA}:qa`), 'aprovar', '')).toEqual({ resultado: 'ja-decidida' });
  });

  it('confirmar produção chama confirmar no Fluxo com a prd ainda sem confirmação', async () => {
    entregas.obter.mockResolvedValue(entrega([{ etapa: 'prd', estado: 'aguardando-aprovacao', confirmadaEm: null }]));
    expect(await s.decidir(item('confirmar-producao', ENTREGA), 'confirmar', '')).toEqual({ resultado: 'feita' });
    expect(entregas.confirmar).toHaveBeenCalledWith(ENTREGA, 'f1', null);
  });

  it('com dois Fluxos esperando a mesma Etapa, aprovar e reprovar valem para os dois', async () => {
    const dois = {
      id: ENTREGA,
      fluxos: [
        { id: 'f1', estado: 'em-andamento', etapas: [{ etapa: 'qa', estado: 'aguardando-aprovacao' }], fatias: [] },
        { id: 'f2', estado: 'em-andamento', etapas: [{ etapa: 'qa', estado: 'aguardando-aprovacao' }], fatias: [] },
        { id: 'f3', estado: 'em-andamento', etapas: [{ etapa: 'qa', estado: 'concluido' }], fatias: [] },
      ],
    };
    entregas.obter.mockResolvedValue(dois);
    expect(await s.decidir(item('aprovar-etapa', `${ENTREGA}:qa`), 'aprovar', '')).toEqual({ resultado: 'feita' });
    expect(entregas.aprovar.mock.calls.map((c) => c[1])).toEqual(['f1', 'f2']);

    await s.decidir(item('aprovar-etapa', `${ENTREGA}:qa`), 'reprovar', 'falta teste');
    expect(entregas.reprovar.mock.calls.map((c) => c[1])).toEqual(['f1', 'f2']);
  });

  it('ignora Fluxo superado ou que a pessoa não pode decidir; a decisão só vale onde o item vale', async () => {
    const etapa = { etapa: 'qa', estado: 'aguardando-aprovacao' };
    entregas.obter.mockResolvedValue({
      id: ENTREGA,
      fluxos: [
        { id: 'f1', estado: 'em-andamento', etapas: [etapa], fatias: [], permissoes: { podeAprovar: true, podeReprovar: true } },
        { id: 'f2', estado: 'superado', etapas: [etapa], fatias: [], permissoes: { podeAprovar: true, podeReprovar: true } },
        { id: 'f3', estado: 'em-andamento', etapas: [etapa], fatias: [], permissoes: { podeAprovar: false, podeReprovar: false } },
      ],
    });
    await s.decidir(item('aprovar-etapa', `${ENTREGA}:qa`), 'aprovar', '');
    expect(entregas.aprovar.mock.calls.map((c) => c[1])).toEqual(['f1']);
  });

  it('confirmar produção só nos Fluxos cuja prd aguarda confirmação e que a pessoa pode confirmar', async () => {
    entregas.obter.mockResolvedValue({
      id: ENTREGA,
      fluxos: [
        { id: 'f1', estado: 'aguardando-aprovacao', etapas: [{ etapa: 'prd', estado: 'aguardando-aprovacao', confirmadaEm: null }], fatias: [], permissoes: { podeConfirmarProducao: true } },
        { id: 'f2', estado: 'em-andamento', etapas: [{ etapa: 'prd', estado: 'nao-iniciado', confirmadaEm: null }], fatias: [], permissoes: { podeConfirmarProducao: false } },
      ],
    });
    await s.decidir(item('confirmar-producao', ENTREGA), 'confirmar', '');
    expect(entregas.confirmar.mock.calls.map((c) => c[1])).toEqual(['f1']);
  });

  it('com dois Fluxos com a produção por confirmar, confirma os dois', async () => {
    entregas.obter.mockResolvedValue({
      id: ENTREGA,
      fluxos: [
        { id: 'f1', estado: 'em-andamento', etapas: [{ etapa: 'prd', estado: 'aguardando-aprovacao', confirmadaEm: null }], fatias: [] },
        { id: 'f2', estado: 'em-andamento', etapas: [{ etapa: 'prd', estado: 'aguardando-aprovacao', confirmadaEm: null }], fatias: [] },
      ],
    });
    await s.decidir(item('confirmar-producao', ENTREGA), 'confirmar', '');
    expect(entregas.confirmar.mock.calls.map((c) => c[1])).toEqual(['f1', 'f2']);
  });

  it('produção já confirmada vira "já decidida"', async () => {
    entregas.obter.mockResolvedValue(entrega([{ etapa: 'prd', estado: 'aguardando-aprovacao', confirmadaEm: '2026-12-20T10:00:00Z' }]));
    expect(await s.decidir(item('confirmar-producao', ENTREGA), 'confirmar', '')).toEqual({ resultado: 'ja-decidida' });
  });

  it('liberar envia as Fatias marcáveis da Entrega, como a tela da Entrega; nenhuma marcável = já decidida', async () => {
    const prd = { etapa: 'prd', estado: 'concluido' };
    entregas.obter.mockResolvedValue(entrega([prd], [{ codigo: 'E3b', comFlag: true, liberacao: { estado: 'aguardando', semFlag: false } }]));
    expect(await s.decidir(item('liberar-fatias', ENTREGA), 'liberar', 'motivo')).toEqual({ resultado: 'feita' });
    expect(entregas.liberar).toHaveBeenCalledWith(ENTREGA, ['E3b'], 'motivo');

    entregas.obter.mockResolvedValue(entrega([prd], [{ codigo: 'E3b', comFlag: true, liberacao: { estado: 'liberada', semFlag: false } }]));
    expect(await s.decidir(item('liberar-fatias', ENTREGA), 'liberar', '')).toEqual({ resultado: 'ja-decidida' });
  });

  it('aprovar e reprovar Fatia usam a API do Painel, com Aplicação e código lidos do id', async () => {
    const it = item('aprovar-fatia', `${APP}:E3b`);
    await s.decidir(it, 'aprovar', '');
    expect(fatias.aprovar).toHaveBeenCalledWith(APP, 'E3b');
    await s.decidir(it, 'reprovar', 'não bate com a spec');
    expect(fatias.reprovar).toHaveBeenCalledWith(APP, 'E3b', 'não bate com a spec');
  });

  it('aprovar e reprovar Exceção usam a API das Exceções', async () => {
    const it = item('aprovar-excecao', 'exc-1');
    await s.decidir(it, 'aprovar', '');
    expect(excecoes.aprovar).toHaveBeenCalledWith('exc-1', undefined);
    await s.decidir(it, 'reprovar', 'risco alto demais');
    expect(excecoes.reprovar).toHaveBeenCalledWith('exc-1', 'risco alto demais');
  });

  it('código de estado velho da API vira "já decidida"; outro erro devolve a mensagem da API', async () => {
    entregas.obter.mockResolvedValue(entrega([{ etapa: 'qa', estado: 'aguardando-aprovacao' }]));
    entregas.aprovar.mockRejectedValueOnce(erro(409, 'aprovacao.estado-invalido'));
    expect(await s.decidir(item('aprovar-etapa', `${ENTREGA}:qa`), 'aprovar', '')).toEqual({ resultado: 'ja-decidida' });
    excecoes.aprovar.mockRejectedValueOnce(erro(409, 'excecao.estado-invalido'));
    expect(await s.decidir(item('aprovar-excecao', 'e'), 'aprovar', '')).toEqual({ resultado: 'ja-decidida' });
    entregas.aprovar.mockRejectedValueOnce(erro(422, 'aprovacao.motivo-obrigatorio'));
    expect(await s.decidir(item('aprovar-etapa', `${ENTREGA}:qa`), 'aprovar', '')).toEqual({ resultado: 'erro', mensagem: 'msg aprovacao.motivo-obrigatorio' });
  });
});
