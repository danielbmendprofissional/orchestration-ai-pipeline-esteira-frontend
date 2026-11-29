import { TestBed } from '@angular/core/testing';
import { AplicacoesApiService } from './aplicacoes-api.service';
import { AplicacoesService } from './aplicacoes.service';

describe('[A1b] AplicacoesService.podeVerAplicacoes', () => {
  let permissoesGlobais: ReturnType<typeof vi.fn>;
  let servico: AplicacoesService;

  beforeEach(() => {
    permissoesGlobais = vi.fn(async () => ({ podeCriar: false, podeVer: true }));
    TestBed.configureTestingModule({ providers: [{ provide: AplicacoesApiService, useValue: { permissoesGlobais } }] });
    servico = TestBed.inject(AplicacoesService);
  });

  it('lê podeVer de /permissoes uma vez só e guarda no signal', async () => {
    expect(servico.podeVer()).toBe(false);

    expect(await servico.podeVerAplicacoes()).toBe(true);
    expect(await servico.podeVerAplicacoes()).toBe(true);

    expect(permissoesGlobais).toHaveBeenCalledTimes(1);
    expect(servico.podeVer()).toBe(true);
  });

  it('podeVer falso da API continua falso', async () => {
    permissoesGlobais.mockResolvedValue({ podeCriar: false, podeVer: false });

    expect(await servico.podeVerAplicacoes()).toBe(false);
    expect(servico.podeVer()).toBe(false);
  });

  it('falha da API vira falso e a próxima chamada tenta de novo', async () => {
    permissoesGlobais.mockRejectedValueOnce(new Error('falhou'));

    expect(await servico.podeVerAplicacoes()).toBe(false);
    expect(await servico.podeVerAplicacoes()).toBe(true);
    expect(permissoesGlobais).toHaveBeenCalledTimes(2);
  });
});
