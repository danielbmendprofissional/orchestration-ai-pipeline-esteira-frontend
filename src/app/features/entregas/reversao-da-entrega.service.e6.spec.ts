import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/auth/auth.service';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { EntregasApiService } from './entregas-api.service';
import { EntregasService } from './entregas.service';
import { ReversaoDaEntregaService } from './reversao-da-entrega.service';

const erroDaApi = (status: number, code: string, message: string) =>
  new HttpErrorResponse({ status, error: { errors: [{ code, message, type: 'Conflict' }] } });
const ROLLBACK = { motivo: 'produção quebrou', ignorarContract: false, motivoContract: null };

describe('[E6] ReversaoDaEntregaService', () => {
  let ligada = true;
  let perfis: string[] = [];
  const api = {
    cancelarFluxo: vi.fn<(...a: unknown[]) => Promise<void>>(),
    cancelarEntrega: vi.fn<(...a: unknown[]) => Promise<void>>(),
    pedirRollback: vi.fn<(...a: unknown[]) => Promise<void>>(),
    voltarEntrega: vi.fn<(...a: unknown[]) => Promise<void>>(),
    reexecutarRollback: vi.fn<(...a: unknown[]) => Promise<void>>(),
  };
  const entregas = { recarregar: vi.fn(async () => undefined) };
  const servico = () => TestBed.inject(ReversaoDaEntregaService);

  beforeEach(() => {
    ligada = true;
    perfis = [];
    for (const f of [...Object.values(api), entregas.recarregar]) f.mockReset();
    for (const f of Object.values(api)) f.mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => ligada && c === 'E6' } },
        { provide: EntregasApiService, useValue: api },
        { provide: EntregasService, useValue: entregas },
        { provide: AuthService, useValue: { usuario: () => ({ perfis }) } },
      ],
    });
  });

  it('habilitado segue Features:E6; desligado, nada é enviado', async () => {
    ligada = false;
    expect(servico().habilitado()).toBe(false);
    expect(await servico().cancelarFluxo('e1', 'f1', { destino: 'absorver', motivo: 'negócio desistiu', escopo: null })).toBe(false);
    expect(await servico().voltarEntrega('e1', ROLLBACK)).toBe(false);
    expect(api.cancelarFluxo).not.toHaveBeenCalled();
    expect(api.voltarEntrega).not.toHaveBeenCalled();
  });

  it('ehMor vem do perfil da sessão, sem regra de papel própria', () => {
    expect(servico().ehMor()).toBe(false);
    perfis = ['mor'];
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: FeatureFlagsService, useValue: { isEnabled: () => true } },
        { provide: AuthService, useValue: { usuario: () => ({ perfis }) } },
      ],
    });
    expect(TestBed.inject(ReversaoDaEntregaService).ehMor()).toBe(true);
  });

  it('cada comando chama a rota certa e recarrega a Entrega', async () => {
    const s = servico();
    expect(await s.cancelarFluxo('e1', 'f1', { destino: 'reverter', motivo: 'negócio desistiu', escopo: 'entrega-inteira' })).toBe(true);
    expect(api.cancelarFluxo).toHaveBeenCalledWith('e1', 'f1', { destino: 'reverter', motivo: 'negócio desistiu', escopo: 'entrega-inteira' });
    expect(await s.cancelarEntrega('e1', { destino: 'absorver', motivo: 'negócio desistiu' })).toBe(true);
    expect(api.cancelarEntrega).toHaveBeenCalledWith('e1', { destino: 'absorver', motivo: 'negócio desistiu' });
    expect(await s.reverter('e1', 'f1', ROLLBACK)).toBe(true);
    expect(api.pedirRollback).toHaveBeenCalledWith('e1', 'f1', ROLLBACK);
    expect(await s.voltarEntrega('e1', ROLLBACK)).toBe(true);
    expect(api.voltarEntrega).toHaveBeenCalledWith('e1', ROLLBACK);
    expect(await s.reexecutarRollback('e1', 'f1')).toBe(true);
    expect(api.reexecutarRollback).toHaveBeenCalledWith('e1', 'f1');
    expect(entregas.recarregar).toHaveBeenCalledTimes(5);
    expect(s.erro()).toBeNull();
  });

  it('erro de domínio: mostra a mensagem da API e o código, sem recarregar nem estado intermediário', async () => {
    api.cancelarFluxo.mockRejectedValue(erroDaApi(409, 'cancelamento.dependente', 'O Fluxo que ficaria depende do cancelado: cancele a Entrega inteira.'));
    const s = servico();
    expect(await s.cancelarFluxo('e1', 'f1', { destino: 'absorver', motivo: 'negócio desistiu', escopo: 'desvincular' })).toBe(false);
    expect(s.erro()).toBe('O Fluxo que ficaria depende do cancelado: cancele a Entrega inteira.');
    expect(s.codigoDoErro()).toBe('cancelamento.dependente');
    expect(entregas.recarregar).not.toHaveBeenCalled();
    expect(s.enviando()).toBe(false);
    s.limparErro();
    expect(s.erro()).toBeNull();
    expect(s.codigoDoErro()).toBeNull();
  });

  it('estado mudado por outra pessoa: mostra a mensagem e recarrega a Entrega', async () => {
    api.pedirRollback.mockRejectedValue(erroDaApi(409, 'rollback.ja-em-rollback', 'O Projeto já está em rollback.'));
    const s = servico();
    expect(await s.reverter('e1', 'f1', ROLLBACK)).toBe(false);
    expect(s.erro()).toBe('O Projeto já está em rollback.');
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
  });

  it('erro sem errors[] (rede) mostra texto genérico', async () => {
    api.reexecutarRollback.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
    const s = servico();
    expect(await s.reexecutarRollback('e1', 'f1')).toBe(false);
    expect(s.erro()).toMatch(/Não foi possível/);
  });

  it('não envia duas vezes ao mesmo tempo', async () => {
    let solta!: () => void;
    api.cancelarEntrega.mockReturnValue(new Promise<void>((r) => (solta = r)));
    const s = servico();
    const primeira = s.cancelarEntrega('e1', { destino: 'absorver', motivo: 'negócio desistiu' });
    expect(s.enviando()).toBe(true);
    expect(await s.cancelarEntrega('e1', { destino: 'absorver', motivo: 'negócio desistiu' })).toBe(false);
    solta();
    expect(await primeira).toBe(true);
    expect(api.cancelarEntrega).toHaveBeenCalledTimes(1);
  });
});
