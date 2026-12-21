import { limpezaDoProjeto } from './abertura.apresentacao';

describe('[E8] limpezaDoProjeto', () => {
  it('carrega a issue quando a API a traz e omite a chave quando não', () => {
    expect(limpezaDoProjeto('valuto-api', { codigo: 'V16-L', fatia: 'V16', bloqueia: true, issue: { numero: 9, link: '/ws/-/issues/9' } })).toEqual({
      projeto: 'valuto-api', codigo: 'V16-L', fatia: 'V16', bloqueia: true, issue: { numero: 9, link: '/ws/-/issues/9' },
    });
    const sem = limpezaDoProjeto('valuto-api', { codigo: 'V14-L', fatia: 'V14', bloqueia: false, issue: null });
    expect('issue' in sem).toBe(false);
  });
});
