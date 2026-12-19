import { estadoDaEntregaNaTela, motivoDoBotao, rotuloDaEntrega, rotuloDoFluxo, textoDoCancelamento } from './entregas.apresentacao';

describe('[E6] apresentação (estados novos)', () => {
  it('em-rollback e cancelada têm texto, ícone e tom (nunca só cor)', () => {
    expect(rotuloDaEntrega('em-rollback')).toMatchObject({ texto: 'Em rollback', tom: 'vermelho' });
    expect(rotuloDaEntrega('em-rollback').icone).toBeTruthy();
    expect(rotuloDaEntrega('cancelada')).toMatchObject({ texto: 'Cancelada', tom: 'neutro' });
    expect(rotuloDoFluxo('em-rollback').texto).toBe('Em rollback');
  });

  it('textoDoCancelamento diz revertido ou absorvido', () => {
    expect(textoDoCancelamento('reverter')).toBe('Cancelado, código revertido');
    expect(textoDoCancelamento('absorver')).toBe('Cancelado, código absorvido');
    expect(textoDoCancelamento('outro')).toBe('Cancelado');
  });

  it('a Entrega vira cancelada na tela só com E6 ligada e todos os Fluxos cancelados', () => {
    const cancelado = { cancelamento: { destino: 'absorver' } };
    const vivo = { cancelamento: null };
    expect(estadoDaEntregaNaTela({ estado: 'em-andamento', fluxos: [cancelado, cancelado] }, true)).toBe('cancelada');
    expect(estadoDaEntregaNaTela({ estado: 'em-andamento', fluxos: [cancelado, vivo] }, true)).toBe('em-andamento');
    expect(estadoDaEntregaNaTela({ estado: 'em-andamento', fluxos: [cancelado] }, false)).toBe('em-andamento');
    expect(estadoDaEntregaNaTela({ estado: 'em-rollback', fluxos: [] }, true)).toBe('em-rollback');
  });

  it('motivoDoBotao traduz o código da API e cai no padrão quando desconhecido ou ausente', () => {
    expect(motivoDoBotao({ reverter: 'rollback.ja-em-rollback' }, 'reverter', 'padrão')).toMatch(/já está em rollback/);
    expect(motivoDoBotao({ cancelar: 'acesso.papel-insuficiente' }, 'cancelar', 'padrão')).toMatch(/Publicador/);
    expect(motivoDoBotao({ cancelar: 'codigo.novo' }, 'cancelar', 'padrão')).toBe('padrão');
    expect(motivoDoBotao(null, 'cancelar', 'padrão')).toBe('padrão');
  });
});
