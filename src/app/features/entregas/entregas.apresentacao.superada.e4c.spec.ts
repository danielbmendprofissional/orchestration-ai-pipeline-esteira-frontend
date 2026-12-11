import { rotuloDaEntrega, rotuloDaEtapa } from './entregas.apresentacao';

describe('[E4c] entregas.apresentacao (Superada e Cancelada)', () => {
  it('Entrega superada: texto, ícone e tom neutro', () => {
    expect(rotuloDaEntrega('superada')).toMatchObject({ texto: 'Superada', tom: 'neutro' });
    expect(rotuloDaEntrega('superada').icone).toBeTruthy();
  });
  it('Etapa cancelada: texto e tom neutro', () => {
    expect(rotuloDaEtapa('cancelada')).toMatchObject({ texto: 'Cancelada', tom: 'neutro' });
  });
});
