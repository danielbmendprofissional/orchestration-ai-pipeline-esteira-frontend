import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { EntregasApiService } from './entregas-api.service';
import { EntregasService } from './entregas.service';
import { LiberacaoApiService } from './liberacao-api.service';
import { LiberacaoDaEntregaService } from './liberacao-da-entrega.service';
import type { Entrega, EntregaFatia, EntregaFluxo } from './entregas.tipos';

const erroDaApi = (status: number, code: string, message: string) =>
  new HttpErrorResponse({ status, error: { errors: [{ code, message, type: 'Conflict' }] } });
const fatia = (codigo: string, estado = 'aguardando', comFlag = true) =>
  ({ codigo, comFlag, liberacao: { estado, semFlag: !comFlag, decididaPor: null, autoaprovacao: false } }) as unknown as EntregaFatia;
const concluidos = ['abertura', 'qa', 'hml', 'prd'].map((etapa) => ({ etapa, estado: 'concluido' }));
const entrega = { id: 'e1', fluxos: [{ id: 'f1', fatias: [fatia('A'), fatia('B'), fatia('S', 'liberada-sem-flag', false)], etapas: concluidos }] as unknown as EntregaFluxo[] } as unknown as Entrega;

describe('[E7c] LiberacaoDaEntregaService', () => {
  let ligada = true;
  const entregasApi = { liberar: vi.fn<(...a: unknown[]) => Promise<unknown>>(), reexecutarLiberacao: vi.fn<(...a: unknown[]) => Promise<unknown>>() };
  const flagApi = { desligarFlag: vi.fn<(...a: unknown[]) => Promise<void>>(), reaplicarFlag: vi.fn<(...a: unknown[]) => Promise<void>>() };
  const entregas = { recarregar: vi.fn(async () => undefined) };
  const servico = () => TestBed.inject(LiberacaoDaEntregaService);

  beforeEach(() => {
    ligada = true;
    for (const f of [...Object.values(entregasApi), ...Object.values(flagApi), entregas.recarregar]) f.mockReset();
    for (const f of Object.values(entregasApi)) f.mockResolvedValue({});
    for (const f of Object.values(flagApi)) f.mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => ligada && c === 'E7c' } },
        { provide: EntregasApiService, useValue: entregasApi },
        { provide: LiberacaoApiService, useValue: flagApi },
        { provide: EntregasService, useValue: entregas },
      ],
    });
  });

  it('seleção: alternar marca e desmarca; limpar esvazia', () => {
    const s = servico();
    s.alternar('A');
    s.alternar('B');
    expect(s.selecao()).toEqual(['A', 'B']);
    s.alternar('A');
    expect(s.selecao()).toEqual(['B']);
    s.limpar();
    expect(s.selecao()).toEqual([]);
  });

  it('Selecionar todas marca só as marcáveis e não decide ordem (mantém a da Entrega)', () => {
    const s = servico();
    s.selecionarTodas(entrega);
    expect(s.selecao()).toEqual(['A', 'B']);
  });

  it('desligado, nada é enviado', async () => {
    ligada = false;
    const s = servico();
    expect(s.habilitado()).toBe(false);
    expect(await s.liberar('e1', [], null)).toBe(false);
    expect(await s.desligar('ap', 'A', 'motivo longo')).toBe(false);
    expect(entregasApi.liberar).not.toHaveBeenCalled();
    expect(flagApi.desligarFlag).not.toHaveBeenCalled();
  });

  it('liberar envia a seleção (e o motivo), limpa a seleção e recarrega', async () => {
    const s = servico();
    s.alternar('A');
    expect(await s.liberar('e1', s.selecao(), 'motivo da autoaprovação')).toBe(true);
    expect(entregasApi.liberar).toHaveBeenCalledWith('e1', ['A'], 'motivo da autoaprovação');
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
    expect(s.selecao()).toEqual([]);
    expect(s.enviando()).toBe(false);
    expect(s.erro()).toBeNull();
  });

  it('lista vazia é permitida (concluir sem liberar nada)', async () => {
    expect(await servico().liberar('e1', [], null)).toBe(true);
    expect(entregasApi.liberar).toHaveBeenCalledWith('e1', [], null);
  });

  it('reexecutar, desligar e reaplicar chamam a API certa e recarregam', async () => {
    const s = servico();
    expect(await s.reexecutar('e1', 'A')).toBe(true);
    expect(entregasApi.reexecutarLiberacao).toHaveBeenCalledWith('e1', 'A');
    expect(await s.desligar('ap1', 'A', 'rollback do flag')).toBe(true);
    expect(flagApi.desligarFlag).toHaveBeenCalledWith('ap1', 'A', 'rollback do flag');
    expect(await s.reaplicar('ap1', 'A')).toBe(true);
    expect(flagApi.reaplicarFlag).toHaveBeenCalledWith('ap1', 'A');
    expect(entregas.recarregar).toHaveBeenCalledTimes(3);
  });

  it('envio único: segundo clique durante o envio não chama a API', async () => {
    let soltar!: () => void;
    entregasApi.liberar.mockReturnValueOnce(new Promise((r) => (soltar = () => r({}))));
    const s = servico();
    const primeiro = s.liberar('e1', ['A'], null);
    expect(s.enviando()).toBe(true);
    expect(await s.liberar('e1', ['A'], null)).toBe(false);
    soltar();
    expect(await primeiro).toBe(true);
    expect(entregasApi.liberar).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['liberacao.ja-decidida', 409],
    ['liberacao.entrega-nao-publicada', 409],
    ['liberacao.fatia-invalida', 422],
    ['liberacao.fluxos-incompletos', 409],
    ['flag.dependencia-nao-liberada', 409],
    ['flag.dependente-ligada', 409],
    ['flag.em-aplicacao', 409],
    ['flag.nao-esta-ligada', 409],
    ['liberacao.reexecucao-invalida', 409],
    ['qualquer.coisa', 403],
  ])('erro %s: mostra a mensagem da API, retorna falso e não recarrega como sucesso', async (code, status) => {
    entregasApi.liberar.mockRejectedValueOnce(erroDaApi(status, code, `msg ${code}`));
    const s = servico();
    s.alternar('A');
    expect(await s.liberar('e1', ['A'], null)).toBe(false);
    expect(s.erro()).toBe(`msg ${code}`);
    expect(s.selecao()).toEqual(['A']);
    expect(s.enviando()).toBe(false);
    s.limparErro();
    expect(s.erro()).toBeNull();
  });

  describe('[E7c] ação aceita e recarga falha', () => {
    it('devolve true, limpa a seleção e não mostra o erro genérico de ação', async () => {
      entregas.recarregar.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
      const s = servico();
      s.alternar('A');
      expect(await s.liberar('e1', ['A'], null)).toBe(true);
      expect(entregasApi.liberar).toHaveBeenCalledTimes(1);
      expect(s.selecao()).toEqual([]);
      expect(s.erro()).not.toBe('Não foi possível concluir a ação. Tente de novo.');
      expect(s.enviando()).toBe(false);
    });
  });

  it('erro sem corpo da API usa o texto genérico; desligar também devolve a mensagem', async () => {
    flagApi.desligarFlag.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
    const s = servico();
    expect(await s.desligar('ap', 'A', 'motivo longo')).toBe(false);
    expect(s.erro()).toBe('Não foi possível concluir a ação. Tente de novo.');
    flagApi.reaplicarFlag.mockRejectedValueOnce(erroDaApi(409, 'flag.em-aplicacao', 'Em aplicação.'));
    expect(await s.reaplicar('ap', 'A')).toBe(false);
    expect(s.erro()).toBe('Em aplicação.');
  });
});
