import { versaoPatch } from './abertura.apresentacao';

describe('[E3c] versaoPatch', () => {
  it('soma 1 no Z e mantém X e Y', () => {
    expect(versaoPatch('3.7.0')).toBe('3.7.1');
    expect(versaoPatch('2.0.9')).toBe('2.0.10');
  });

  it('sem versão em produção (ou ilegível) a primeira é 1.0.0', () => {
    expect(versaoPatch(null)).toBe('1.0.0');
    expect(versaoPatch('x.y')).toBe('1.0.0');
  });
});
