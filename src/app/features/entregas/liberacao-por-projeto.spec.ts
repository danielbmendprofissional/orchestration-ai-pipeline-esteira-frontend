import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { focoDoMapa } from './entregas.apresentacao';
import { LiberacaoDaEntregaService } from './liberacao-da-entrega.service';
import type { ParteDaFatia } from './liberacao-secao.apresentacao';

const partes: ParteDaFatia[] = [
  { id: 'api', nome: 'api', dependeDe: [], ligado: false },
  { id: 'web', nome: 'web', dependeDe: ['api'], ligado: false },
];

describe('Liberação por projeto (ADR-0029)', () => {
  const servico = () => TestBed.inject(LiberacaoDaEntregaService);

  it('marcar o front marca a API junto; desmarcar o front libera só a API', () => {
    const s = servico();
    s.alternarProjeto('B2', 'web', partes);
    expect([s.selecao(), s.retidos()]).toEqual([['B2'], []]);

    s.alternarProjeto('B2', 'web', partes);
    expect([s.selecao(), s.retidos()]).toEqual([['B2'], [{ fatia: 'B2', projetoId: 'web' }]]);
  });

  it('marcar só a API deixa o front para depois; desmarcar a API desmarca a Fatia', () => {
    const s = servico();
    s.alternarProjeto('B2', 'api', partes);
    expect([s.selecao(), s.retidos()]).toEqual([['B2'], [{ fatia: 'B2', projetoId: 'web' }]]);

    s.alternarProjeto('B2', 'api', partes);
    expect([s.selecao(), s.retidos()]).toEqual([[], []]);
  });
});

describe('"você está aqui" (ADR-0028)', () => {
  it('não fica no front que aguarda a API', () => {
    const etapa = (estado: string) => [{ etapa: 'qa', estado }];
    const foco = focoDoMapa([
      { id: 'web', aguardaProjeto: 'api', etapas: etapa('aguardando-aprovacao') },
      { id: 'api', etapas: etapa('executando') },
    ]);
    expect(foco?.fluxoId).toBe('api');
  });
});
