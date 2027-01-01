import { estadoDaEtapaNaTela } from './entregas.apresentacao';

const etapa = (nome: string, estado: string, decididaEm: string | null = null) => ({ etapa: nome, estado, decididaEm });
const fluxo = (etapas: ReturnType<typeof etapa>[], mudanca: Record<string, unknown> = {}) =>
  ({ estado: 'em-andamento', etapas, ...mudanca }) as unknown as Parameters<typeof estadoDaEtapaNaTela>[0];

describe('Etapa que vai começar sozinha', () => {
  it('o qa espera o GitLab desde a abertura', () => {
    const f = fluxo([etapa('abertura', 'concluido'), etapa('qa', 'nao-iniciado')]);
    expect(estadoDaEtapaNaTela(f, 'qa')).toBe('iniciando');
  });

  it('o front que ainda espera a API não diz que espera o GitLab', () => {
    const f = fluxo([etapa('abertura', 'concluido'), etapa('qa', 'nao-iniciado')], { aguardaProjeto: 'api' });
    expect(estadoDaEtapaNaTela(f, 'qa')).toBe('nao-iniciado');
  });

  it('a etapa depois de uma pulada pelo Atalho também espera o GitLab', () => {
    const f = fluxo([etapa('abertura', 'concluido'), etapa('qa', 'pulada'), etapa('prd', 'nao-iniciado')]);
    expect(estadoDaEtapaNaTela(f, 'prd')).toBe('iniciando');
  });
});
