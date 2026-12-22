import { haQuanto, passosDoFluxo } from './lista-entregas.apresentacao';
import type { FluxoNaLista } from './lista-entregas.tipos';

const AGORA = new Date('2026-12-21T12:00:00Z');
const fluxo = (estado: string, ...estados: string[]): FluxoNaLista => ({
  projeto: { id: 'p', nome: 'valuto-api' }, estado, versao: null, cancelado: false,
  etapas: ['abertura', 'qa', 'hml', 'prd'].map((etapa, i) => ({ etapa, estado: estados[i] })),
});

describe('[E1c] apresentação da lista de Entregas', () => {
  it('diz há quanto tempo a Entrega foi atualizada', () => {
    expect(haQuanto('2026-12-21T11:59:40Z', AGORA)).toBe('agora');
    expect(haQuanto('2026-12-21T11:20:00Z', AGORA)).toBe('há 40 min');
    expect(haQuanto('2026-12-21T09:00:00Z', AGORA)).toBe('há 3 h');
    expect(haQuanto('2026-12-20T11:00:00Z', AGORA)).toBe('há 1 dia');
    expect(haQuanto('2026-12-15T12:00:00Z', AGORA)).toBe('há 6 dias');
  });

  it('monta Abertura, QA, HML, PRD e Liberação, com o rótulo de cada estado', () => {
    const passos = passosDoFluxo(fluxo('em-andamento', 'concluido', 'executando', 'nao-iniciado', 'nao-iniciado'), 'nao-iniciada');

    expect(passos.map((p) => `${p.nome}: ${p.texto}`)).toEqual(['Abertura: Concluído', 'QA: Executando', 'HML: Não iniciado', 'PRD: Não iniciado', 'Liberação: Não iniciada']);
  });

  it('traduz cada resumo da Liberação e a omite quando a API não a manda', () => {
    const base = fluxo('em-andamento', 'concluido', 'concluido', 'concluido', 'concluido');
    const ultimo = (l: string) => passosDoFluxo(base, l).at(-1)?.texto;

    expect(['aguardando', 'liberando', 'liberada', 'falha'].map(ultimo)).toEqual(['Aguardando', 'Liberando', 'Liberada', 'Falhou']);
    expect(passosDoFluxo(base, undefined).map((p) => p.nome)).toEqual(['Abertura', 'QA', 'HML', 'PRD']);
  });

  it('Fluxo superado mostra as Etapas pendentes como canceladas, como na tela da Entrega', () => {
    const passos = passosDoFluxo(fluxo('superado', 'concluido', 'aguardando-aprovacao', 'nao-iniciado', 'nao-iniciado'), 'nao-iniciada');

    expect(passos.map((p) => p.texto)).toEqual(['Concluído', 'Cancelada', 'Cancelada', 'Cancelada', 'Cancelada']);
  });

  it('Fluxo cancelado mostra as Etapas pendentes como canceladas, como na tela da Entrega', () => {
    const cancelado = { ...fluxo('em-andamento', 'concluido', 'executando', 'nao-iniciado', 'nao-iniciado'), cancelado: true };

    expect(passosDoFluxo(cancelado, 'nao-iniciada').map((p) => p.texto)).toEqual(['Concluído', 'Cancelada', 'Cancelada', 'Cancelada', 'Cancelada']);
  });
});
