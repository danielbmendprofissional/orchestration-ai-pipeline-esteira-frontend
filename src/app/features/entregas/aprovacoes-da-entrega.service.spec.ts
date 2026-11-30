import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { AprovacoesDaEntregaService } from './aprovacoes-da-entrega.service';
import { EntregasApiService } from './entregas-api.service';
import { EntregasService } from './entregas.service';

const decidida = { etapa: 'qa', estado: 'concluido', decididaPor: 'Bia', decididaEm: null, motivoDaDecisao: null, autoaprovacao: false, confirmadaEm: null, atualizadaEm: '2026-11-28T10:00:00Z' };
const erroDaApi = (status: number, code: string, message: string) =>
  new HttpErrorResponse({ status, error: { errors: [{ code, message, type: 'Failure' }] } });

describe('[E3] AprovacoesDaEntregaService', () => {
  let ligada = true;
  const api = {
    aprovar: vi.fn<(...a: unknown[]) => Promise<typeof decidida>>(async () => decidida),
    reprovar: vi.fn<(...a: unknown[]) => Promise<typeof decidida>>(async () => ({ ...decidida, estado: 'reprovada' })),
    confirmar: vi.fn<(...a: unknown[]) => Promise<typeof decidida>>(async () => decidida),
    usarAtalho: vi.fn<(...a: unknown[]) => Promise<{ etapas: unknown[]; excecoesCriadas: number }>>(async () => ({ etapas: [], excecoesCriadas: 0 })),
  };
  const entregas = { recarregar: vi.fn(async () => undefined) };
  const servico = () => TestBed.inject(AprovacoesDaEntregaService);

  beforeEach(() => {
    ligada = true;
    for (const f of [...Object.values(api), entregas.recarregar]) f.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => ligada && c === 'E3' } },
        { provide: EntregasApiService, useValue: api },
        { provide: EntregasService, useValue: entregas },
      ],
    });
  });

  it('habilitado segue a flag Features:E3 (ausente = desligado)', () => {
    expect(servico().habilitado()).toBe(true);
    TestBed.resetTestingModule();
    ligada = false;
    TestBed.configureTestingModule({ providers: [{ provide: FeatureFlagsService, useValue: { isEnabled: () => false } }] });
    expect(TestBed.inject(AprovacoesDaEntregaService).habilitado()).toBe(false);
  });

  it('aprovar chama a API e recarrega a Entrega', async () => {
    expect(await servico().aprovar('e1', 'f1', 'qa', null)).toBe(true);
    expect(api.aprovar).toHaveBeenCalledWith('e1', 'f1', 'qa', null);
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
    expect(servico().decidindo()).toBe(false);
  });

  it('confirmar produção chama a API com o motivo', async () => {
    expect(await servico().confirmar('e1', 'f1', 'Combinado com o time.')).toBe(true);
    expect(api.confirmar).toHaveBeenCalledWith('e1', 'f1', 'Combinado com o time.');
  });

  it('erro da API vira a mensagem dela, não recarrega e devolve false', async () => {
    api.aprovar.mockRejectedValueOnce(erroDaApi(403, 'aprovacao.quem-abriu-nao-decide', 'Quem abriu a Entrega não decide as Etapas dela.'));
    expect(await servico().aprovar('e1', 'f1', 'qa', null)).toBe(false);
    expect(servico().erro()).toBe('Quem abriu a Entrega não decide as Etapas dela.');
    expect(entregas.recarregar).not.toHaveBeenCalled();
  });

  it('erro sem corpo conhecido usa texto genérico; nova tentativa limpa o erro', async () => {
    api.aprovar.mockRejectedValueOnce(new HttpErrorResponse({ status: 0 }));
    await servico().aprovar('e1', 'f1', 'qa', null);
    expect(servico().erro()).toMatch(/não foi possível/i);
    await servico().aprovar('e1', 'f1', 'qa', null);
    expect(servico().erro()).toBeNull();
  });

  it('409 de estado mudado também recarrega a Entrega para mostrar o estado real', async () => {
    api.aprovar.mockRejectedValueOnce(erroDaApi(409, 'aprovacao.estado-invalido', 'A Etapa mudou de estado; recarregue e tente de novo.'));
    await servico().aprovar('e1', 'f1', 'qa', null);
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
  });

  it('gaveta de reprovar: abre no alvo, envia o motivo, fecha e recarrega', async () => {
    const s = servico();
    s.abrirReprovar('e1', 'f1', 'hml');
    expect(s.reprovarAberto()).toBe(true);
    expect(s.etapaDaReprovacao()).toBe('hml');
    expect(await s.reprovar('Regressão no extrato.')).toBe(true);
    expect(api.reprovar).toHaveBeenCalledWith('e1', 'f1', 'hml', 'Regressão no extrato.');
    expect(s.reprovarAberto()).toBe(false);
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
  });

  it('reprovar com erro mantém a gaveta aberta com a mensagem', async () => {
    const s = servico();
    s.abrirReprovar('e1', 'f1', 'qa');
    api.reprovar.mockRejectedValueOnce(erroDaApi(422, 'aprovacao.corpo-invalido', 'O motivo precisa ter de 10 a 2000 caracteres.'));
    expect(await s.reprovar('Regressão no extrato.')).toBe(false);
    expect(s.reprovarAberto()).toBe(true);
    expect(s.erro()).toBe('O motivo precisa ter de 10 a 2000 caracteres.');
    s.fecharReprovar();
    expect(s.reprovarAberto()).toBe(false);
    expect(s.erro()).toBeNull();
  });

  it('Atalho: abre no alvo, envia a ordem, fecha e recarrega', async () => {
    const s = servico();
    const ordem = { ordenadoPor: 'Carla', motivo: 'falha urgente em produção', aceitarBloqueantes: false };
    s.abrirAtalho('e1', 'f1');
    expect(s.atalhoAberto()).toBe(true);
    expect(await s.usarAtalho(ordem)).toBe(true);
    expect(api.usarAtalho).toHaveBeenCalledWith('e1', 'f1', ordem);
    expect(s.atalhoAberto()).toBe(false);
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
  });

  it('Atalho com erro mantém a gaveta aberta com a mensagem; 409 recarrega a Entrega', async () => {
    const s = servico();
    s.abrirAtalho('e1', 'f1');
    api.usarAtalho.mockRejectedValueOnce(erroDaApi(409, 'atalho.etapa-ja-decidida', 'Uma Etapa já foi decidida.'));
    expect(await s.usarAtalho({ ordenadoPor: 'Carla', motivo: 'falha urgente em produção', aceitarBloqueantes: false })).toBe(false);
    expect(s.atalhoAberto()).toBe(true);
    expect(s.erro()).toBe('Uma Etapa já foi decidida.');
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
    s.fecharAtalho();
    expect(s.atalhoAberto()).toBe(false);
    expect(s.erro()).toBeNull();
  });

  it('Atalho sem gaveta aberta não chama a API', async () => {
    expect(await servico().usarAtalho({ ordenadoPor: 'C', motivo: 'xxxxxxxxxx', aceitarBloqueantes: false })).toBe(false);
    expect(api.usarAtalho).not.toHaveBeenCalled();
  });

  it('não envia duas decisões ao mesmo tempo', async () => {
    let solta!: () => void;
    api.aprovar.mockImplementationOnce(() => new Promise((r) => { solta = () => r(decidida); }));
    const primeira = servico().aprovar('e1', 'f1', 'qa', null);
    expect(servico().decidindo()).toBe(true);
    expect(await servico().aprovar('e1', 'f1', 'qa', null)).toBe(false);
    solta();
    await primeira;
    expect(api.aprovar).toHaveBeenCalledTimes(1);
  });
});
