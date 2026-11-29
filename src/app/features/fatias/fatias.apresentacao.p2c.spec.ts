import { rotuloDaAcao, rotuloDaDecisao, textoDoMotivo } from './fatias.apresentacao';

describe('[P2c] apresentação do reabrir', () => {
  it('decisão reabrindo mostra "reabrindo a MR"', () => {
    expect(rotuloDaDecisao('reabrindo')?.texto).toBe('reabrindo a MR');
  });

  it('o tipo reabrir aparece no histórico como "Reabrir MR"', () => {
    expect(rotuloDaAcao({ tipo: 'reabrir', estado: 'pedida' }).tipo).toBe('Reabrir MR');
  });

  it('motivos do podeReabrir viram texto', () => {
    expect(textoDoMotivo('sem-mr-fechada')).toBe('A Fatia não tem merge request fechada para reabrir.');
    expect(textoDoMotivo('decisao-em-andamento')).toContain('decisão em andamento');
  });
});
