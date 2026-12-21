import { linkDaIssue } from './fatias.apresentacao';

describe('[E8] linkDaIssue', () => {
  it('compõe a base do GitLab com o caminho da API', () => {
    expect(linkDaIssue('/ws/-/issues/5', 'https://gl.local')).toBe('https://gl.local/ws/-/issues/5');
    expect(linkDaIssue('/ws/-/issues/5', 'https://gl.local/')).toBe('https://gl.local/ws/-/issues/5');
  });
  it('sem base ou com base/link inseguro não vira link', () => {
    expect(linkDaIssue('/ws/-/issues/5', null)).toBeNull();
    expect(linkDaIssue('/ws/-/issues/5', 'javascript:alert(1)')).toBeNull();
    expect(linkDaIssue('javascript:alert(1)', 'https://gl.local')).toBeNull();
    expect(linkDaIssue('//evil.com/x', 'https://gl.local')).toBeNull();
    expect(linkDaIssue(null, 'https://gl.local')).toBeNull();
  });
  it('link já completo http(s) passa', () => {
    expect(linkDaIssue('https://gl.local/ws/-/issues/5', null)).toBe('https://gl.local/ws/-/issues/5');
  });
});
