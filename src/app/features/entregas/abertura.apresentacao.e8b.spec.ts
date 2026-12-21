import { limpezaDoProjeto } from './abertura.apresentacao';

describe('[E8b] limpezaDoProjeto', () => {
  it('carrega idadeDias e vencida só quando a API os traz', () => {
    const base = { codigo: 'V16-L', fatia: 'V16', bloqueia: true };
    expect(limpezaDoProjeto('p', { ...base, idadeDias: 41, vencida: true })).toMatchObject({ idadeDias: 41, vencida: true });
    const sem = limpezaDoProjeto('p', base);
    expect('idadeDias' in sem).toBe(false);
    expect('vencida' in sem).toBe(false);
  });
});
