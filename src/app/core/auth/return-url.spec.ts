import { destinoDepoisDoLogin, returnUrlSeguro } from './return-url';

describe('[F0.5] returnUrlSeguro', () => {
  it.each(['/', '/aplicacoes', '/aplicacoes/42?aba=projetos', '/a#secao'])('aceita o caminho interno %s', (valor) => {
    expect(returnUrlSeguro(valor)).toBe(valor);
  });

  it.each([
    ['vazio', ''],
    ['nulo', null],
    ['indefinido', undefined],
    ['só espaços', '   '],
    ['relativo sem barra', 'aplicacoes'],
    ['protocol-relative', '//evil.example/x'],
    ['barra invertida', '/\\evil.example'],
    ['esquema http', 'http://evil.example'],
    ['esquema https', 'https://evil.example/x'],
    ['javascript', 'javascript:alert(1)'],
    ['quebra de linha', '/ok\nSet-Cookie: x=1'],
    ['tabulação antes de barra', '/\t/evil.example'],
  ])('troca por "/" quando é %s', (_nome, valor) => {
    expect(returnUrlSeguro(valor as string | null | undefined)).toBe('/');
  });
});

describe('[B4] returnUrlSeguro com decodificação', () => {
  it.each([
    ['barra codificada', '/%2fevil.com'],
    ['barra codificada maiúscula', '/%2Fevil.com'],
    ['barra invertida codificada', '/%5cevil.com'],
    ['dupla codificação da barra', '/%252fevil.com'],
    ['dupla codificação da invertida', '/%255cevil.com'],
    ['tripla codificação', '/%25252fevil.com'],
    ['controle codificado (tab)', '/%09/evil.com'],
    ['controle codificado (LF)', '/ok%0aSet-Cookie:x'],
    ['controle com dupla codificação', '/%2509x'],
    ['malformado', '/%E0%A4%A'],
  ])('troca por "/" quando é %s', (_nome, valor) => {
    expect(returnUrlSeguro(valor)).toBe('/');
  });

  it.each(['/fatias?x=a%20b', '/aplicacoes/%C3%A9', '/a?b=%2F', '/aplicacoes/42?aba=projetos'])(
    'mantém o caminho legítimo %s intacto',
    (valor) => {
      expect(returnUrlSeguro(valor)).toBe(valor);
    },
  );
});

describe('destinoDepoisDoLogin', () => {
  const ID = '019a0000-0000-7000-8000-0000000000e1';

  it.each(['/fatias', '/fatias?aba=prontas', '/entregas', '/entregas/pedir-hotfix', '/aguardando', '//evil.example/' + ID, ''])('de %s cai no Início', (de) => {
    expect(destinoDepoisDoLogin(de)).toBe('/');
  });

  it.each(['/entregas/' + ID, '/aplicacoes/' + ID + '?aba=pessoas', '/excecoes/' + ID, '/aguardando#item=aprovar-etapa:e1:qa'])('o link de um item (%s) é mantido', (de) => {
    expect(destinoDepoisDoLogin(de)).toBe(de);
  });
});
