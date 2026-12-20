import { EntregasApiService as Real } from './entregas-api.service';
import { CENARIOS_E6, EntregasApiService, reiniciarEntregasDoPreview } from './entregas-api.service.preview';

describe('[E6] EntregasApiService (preview) · cenários', () => {
  const api = new EntregasApiService();
  beforeEach(() => reiniciarEntregasDoPreview());
  const ler = (id: string) => api.obter(id);

  it('os Ids de exemplo são distintos e todos existem', async () => {
    const ids = Object.values(CENARIOS_E6);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect((await ler(id)).id).toBe(id);
  });

  it('tem os métodos novos do serviço real', () => {
    for (const m of ['cancelarFluxo', 'cancelarEntrega', 'pedirRollback', 'voltarEntrega', 'reexecutarRollback'] as const) {
      expect(typeof api[m]).toBe('function');
      expect(typeof Real.prototype[m]).toBe('function');
    }
  });

  it('em-rollback: Entrega e Fluxo em-rollback, rollback com SHA alvo e Fatia com contract', async () => {
    const e = await ler(CENARIOS_E6.emRollback);
    expect(e.estado).toBe('em-rollback');
    const f = e.fluxos.find((x) => x.estado === 'em-rollback')!;
    expect(f.rollback?.shaAlvo).toBeTruthy();
    expect(f.rollback?.por).toBeTruthy();
    expect(e.fluxos.some((x) => x.fatias.some((y) => y.comContract))).toBe(true);
  });

  it('cancelada-revertida e cancelada-absorvida: todos os Fluxos cancelados com motivo e nome', async () => {
    const r = await ler(CENARIOS_E6.canceladaRevertida);
    const a = await ler(CENARIOS_E6.canceladaAbsorvida);
    expect(r.fluxos.every((f) => f.cancelamento?.destino === 'reverter' && f.cancelamento.motivo && f.cancelamento.por)).toBe(true);
    expect(a.fluxos.every((f) => f.cancelamento?.destino === 'absorver' && f.cancelamento.motivo && f.cancelamento.por)).toBe(true);
  });

  it('cenários com permissão: cancelável e revertível', async () => {
    const c = await ler(CENARIOS_E6.cancelavel);
    expect(c.fluxos.every((f) => f.permissoes?.podeCancelar === true)).toBe(true);
    const v = await ler(CENARIOS_E6.revertivel);
    expect(v.fluxos.every((f) => f.permissoes?.podeReverter === true && f.permissoes.podeVoltarEntrega === true)).toBe(true);
  });

  it('cancelarEntrega no preview cancela os Fluxos vivos; pedirRollback põe o Fluxo em em-rollback', async () => {
    await api.cancelarEntrega(CENARIOS_E6.cancelavel, { destino: 'absorver', motivo: 'mudou a prioridade' });
    const c = await ler(CENARIOS_E6.cancelavel);
    expect(c.fluxos.every((f) => f.cancelamento?.destino === 'absorver')).toBe(true);
    const v = await ler(CENARIOS_E6.revertivel);
    await api.pedirRollback(v.id, v.fluxos[0].id, { motivo: 'produção quebrou', ignorarContract: false, motivoContract: null });
    const depois = await ler(v.id);
    expect(depois.estado).toBe('em-rollback');
    expect(depois.fluxos[0].estado).toBe('em-rollback');
  });
});
