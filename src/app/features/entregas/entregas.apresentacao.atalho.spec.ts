import { projetosDoAtalho } from './entregas.apresentacao';
import type { EntregaFluxo } from './entregas.tipos';

const etapa = (nome: string, estado: string) => ({ etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-11-27T10:00:00Z' });
const fluxo = (qa: string, hml: string, extra: Partial<EntregaFluxo> = {}): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [],
  etapas: [etapa('abertura', 'concluido'), etapa('qa', qa), etapa('hml', hml), etapa('prd', 'nao-iniciado')],
  permissoes: { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: true, seraAutoaprovacao: false },
  ...extra,
});

describe('[E3] o que o Atalho pode pular', () => {
  it('qa e hml por decidir', () => {
    expect(projetosDoAtalho([fluxo('executando', 'nao-iniciado')])).toEqual([{ fluxoId: 'f1', nome: 'valuto-api', temHml: true, qa: true, hml: true, pode: true }]);
  });

  it('com o qa aprovado sobra o hml', () => {
    expect(projetosDoAtalho([fluxo('concluido', 'executando')])[0]).toMatchObject({ qa: false, hml: true });
  });

  it('nada a pular: etapas decididas, qa reprovada ou Fluxo superado ou cancelado', () => {
    expect(projetosDoAtalho([fluxo('pulada', 'concluido'), fluxo('reprovada', 'nao-iniciado')])).toEqual([]);
    expect(projetosDoAtalho([fluxo('executando', 'nao-iniciado', { estado: 'superado' }), fluxo('executando', 'nao-iniciado', { estado: 'cancelado' })])).toEqual([]);
  });

  it('sem permissão continua na lista, marcado como não podendo (o botão fica desativado)', () => {
    const sem = fluxo('executando', 'nao-iniciado');
    expect(projetosDoAtalho([{ ...sem, permissoes: { ...sem.permissoes!, podeUsarAtalho: false } }])[0].pode).toBe(false);
  });
});
