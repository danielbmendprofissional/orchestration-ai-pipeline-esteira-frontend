import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { EntregasApiService } from './entregas-api.service';
import { EntregasService } from './entregas.service';
import { OrquestracaoDaEntregaService } from './orquestracao-da-entrega.service';

const erroDaApi = (status: number, code: string, message: string) =>
  new HttpErrorResponse({ status, error: { errors: [{ code, message, type: 'Conflict' }] } });

describe('[E4c] OrquestracaoDaEntregaService', () => {
  let ligada = true;
  const api = {
    substituir: vi.fn<(...a: unknown[]) => Promise<void>>(async () => undefined),
    reexecutar: vi.fn<(...a: unknown[]) => Promise<void>>(async () => undefined),
  };
  const entregas = { recarregar: vi.fn(async () => undefined) };
  const servico = () => TestBed.inject(OrquestracaoDaEntregaService);

  beforeEach(() => {
    ligada = true;
    for (const f of [...Object.values(api), entregas.recarregar]) f.mockReset();
    api.substituir.mockResolvedValue(undefined);
    api.reexecutar.mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => ligada && c === 'E4c' } },
        { provide: EntregasApiService, useValue: api },
        { provide: EntregasService, useValue: entregas },
      ],
    });
  });

  it('habilitado segue Features:E4c; desligado, nada é enviado', async () => {
    expect(servico().habilitado()).toBe(true);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: FeatureFlagsService, useValue: { isEnabled: () => false } }, { provide: EntregasApiService, useValue: api }] });
    const s = TestBed.inject(OrquestracaoDaEntregaService);
    expect(s.habilitado()).toBe(false);
    expect(await s.substituir('e1', 'f1', 'motivo qualquer')).toBe(false);
    expect(await s.reexecutar('e1', 'f1', 'hml', false)).toBe(false);
    expect(api.substituir).not.toHaveBeenCalled();
    expect(api.reexecutar).not.toHaveBeenCalled();
  });

  it('substituir chama a API e recarrega a Entrega', async () => {
    expect(await servico().substituir('e1', 'f1', 'urgência')).toBe(true);
    expect(api.substituir).toHaveBeenCalledWith('e1', 'f1', 'urgência');
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
    expect(servico().enviando()).toBe(false);
  });

  it('reexecutar chama a API com reconstruir e recarrega', async () => {
    expect(await servico().reexecutar('e1', 'f1', 'hml', true)).toBe(true);
    expect(api.reexecutar).toHaveBeenCalledWith('e1', 'f1', 'hml', true);
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
  });

  it('envio único: segundo clique durante o envio não chama a API', async () => {
    let soltar!: () => void;
    api.substituir.mockReturnValueOnce(new Promise<void>((r) => (soltar = r)));
    const s = servico();
    const primeiro = s.substituir('e1', 'f1', 'urgência');
    expect(s.enviando()).toBe(true);
    expect(await s.substituir('e1', 'f1', 'urgência')).toBe(false);
    soltar();
    expect(await primeiro).toBe(true);
    expect(api.substituir).toHaveBeenCalledTimes(1);
  });

  it('erro por code: mostra a mensagem da API, devolve false e recarrega o estado real', async () => {
    api.substituir.mockRejectedValueOnce(erroDaApi(409, 'fluxo.nao-esta-na-fila', 'O Fluxo já saiu da fila.'));
    const s = servico();
    expect(await s.substituir('e1', 'f1', 'urgência')).toBe(false);
    expect(s.erro()).toBe('O Fluxo já saiu da fila.');
    expect(entregas.recarregar).toHaveBeenCalledTimes(1);
    api.reexecutar.mockRejectedValueOnce(erroDaApi(409, 'etapa.reexecucao-invalida', 'A Etapa não pode ser reexecutada.'));
    expect(await s.reexecutar('e1', 'f1', 'hml', false)).toBe(false);
    expect(s.erro()).toBe('A Etapa não pode ser reexecutada.');
    expect(entregas.recarregar).toHaveBeenCalledTimes(2);
    expect(s.enviando()).toBe(false);
  });

  it('erro sem code conhecido (ex.: 403 da reconstrução): só a mensagem, sem recarga; limpar zera o erro', async () => {
    api.reexecutar.mockRejectedValueOnce(erroDaApi(403, 'acesso.negado', 'Só Aprovador técnico ou MOR reconstrói.'));
    const s = servico();
    expect(await s.reexecutar('e1', 'f1', 'hml', true)).toBe(false);
    expect(s.erro()).toBe('Só Aprovador técnico ou MOR reconstrói.');
    expect(entregas.recarregar).not.toHaveBeenCalled();
    s.limparErro();
    expect(s.erro()).toBeNull();
  });
});
