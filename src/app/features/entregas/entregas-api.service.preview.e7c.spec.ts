import { EntregasApiService as Real } from './entregas-api.service';
import { EntregasApiService, CENARIOS_E7C, ENTREGAS_DO_PREVIEW, reiniciarEntregasDoPreview } from './entregas-api.service.preview';
import { LiberacaoApiService as RealLib } from './liberacao-api.service';
import { LiberacaoApiService } from './liberacao-api.service.preview';

describe('[E7c] preview da Liberação', () => {
  beforeEach(() => reiniciarEntregasDoPreview());
  const publicos = (c: object) => Object.getOwnPropertyNames(c).filter((n) => n !== 'constructor').sort();

  it('mesma superfície pública dos serviços reais', () => {
    expect(publicos(EntregasApiService.prototype)).toEqual(publicos(Real.prototype));
    expect(publicos(LiberacaoApiService.prototype)).toEqual(publicos(RealLib.prototype));
  });

  it('cenário "Publicada, aguardando Liberação": Fatias marcável, sem flag e api+frontend incompleta', async () => {
    expect(ENTREGAS_DO_PREVIEW).toContain(CENARIOS_E7C.aguardandoLiberacao);
    const e = await new EntregasApiService().obter(CENARIOS_E7C.aguardandoLiberacao);
    expect(e.estado).toBe('publicada-aguardando-liberacao');
    expect(e.vezDe).toBe('aprovador-de-negocio');
    const fatias = e.fluxos.flatMap((f) => f.fatias);
    expect(fatias.some((f) => f.comFlag && f.liberacao?.estado === 'aguardando')).toBe(true);
    expect(fatias.some((f) => f.liberacao?.semFlag)).toBe(true);
    expect(e.fluxos.some((f) => f.permissoes?.podeLiberar)).toBe(true);
  });
});

describe('[E7c] preview da Liberação · cenários restantes', () => {
  beforeEach(() => reiniciarEntregasDoPreview());
  const ler = (id: string) => new EntregasApiService().obter(id);
  const fatias = (e: Awaited<ReturnType<typeof ler>>) => e.fluxos.flatMap((f) => f.fatias);

  it('sem permissão: mesma Entrega, nenhum Fluxo com podeLiberar/podeDesligar/podeReaplicar', async () => {
    const e = await ler(CENARIOS_E7C.semPermissao);
    expect(e.estado).toBe('publicada-aguardando-liberacao');
    expect(fatias(e).some((f) => f.liberacao?.estado === 'aguardando')).toBe(true);
    expect(e.fluxos.every((f) => !f.permissoes?.podeLiberar && !f.permissoes?.podeDesligar && !f.permissoes?.podeReaplicar)).toBe(true);
  });

  it('liberando: alguma Fatia em liberando', async () => {
    expect(fatias(await ler(CENARIOS_E7C.liberando)).some((f) => f.liberacao?.estado === 'liberando')).toBe(true);
  });

  it('liberada: Fatia liberada e flag de produção divergente', async () => {
    const e = await ler(CENARIOS_E7C.liberadaDivergente);
    expect(fatias(e).some((f) => f.liberacao?.estado === 'liberada')).toBe(true);
    expect(e.fluxos.some((f) => f.flagsDeProducao?.some((x) => x.divergente))).toBe(true);
  });

  it('falha-ao-liberar: Fatia em falha-ao-liberar', async () => {
    expect(fatias(await ler(CENARIOS_E7C.falhaAoLiberar)).some((f) => f.liberacao?.estado === 'falha-ao-liberar')).toBe(true);
  });

  it('concluída: estado concluida e nenhuma Fatia aguardando', async () => {
    const e = await ler(CENARIOS_E7C.concluida);
    expect(e.estado).toBe('concluida');
    expect(fatias(e).every((f) => f.liberacao?.estado !== 'aguardando')).toBe(true);
  });

  it('todos os cenários estão na lista de ids de exemplo', () => {
    for (const id of Object.values(CENARIOS_E7C)) expect(ENTREGAS_DO_PREVIEW).toContain(id);
  });
});
