import { ordemDosFluxos, versaoPrevista } from './abertura.apresentacao';

describe('[E1a] abertura.apresentacao', () => {
  describe('versaoPrevista (ADR-0023)', () => {
    it('minor soma 1 no Y e zera o Z', () => expect(versaoPrevista('3.7.4', false)).toBe('3.8.0'));
    it('major soma 1 no X e zera Y e Z', () => expect(versaoPrevista('3.7.4', true)).toBe('4.0.0'));
    it('Projeto sem versão em produção: a primeira é sempre 1.0.0 (VersaoPublicada.Proxima)', () => {
      expect(versaoPrevista(null, false)).toBe('1.0.0');
      expect(versaoPrevista(null, true)).toBe('1.0.0');
    });
    it('versão ilegível cai em 1.0.0 em vez de produzir NaN', () => expect(versaoPrevista('x.y', false)).toBe('1.0.0'));
  });

  describe('ordemDosFluxos', () => {
    const api = { id: 'api', dependeDe: [] as string[] };
    const front = { id: 'front', dependeDe: ['api'] };
    const outro = { id: 'outro', dependeDe: [] as string[] };

    it('API antes do front, qualquer que seja a ordem de entrada', () => {
      expect(ordemDosFluxos([front, api]).map((p) => p.id)).toEqual(['api', 'front']);
    });
    it('dependência fora da seleção não conta e a ordem estável se mantém', () => {
      expect(ordemDosFluxos([front, outro]).map((p) => p.id)).toEqual(['front', 'outro']);
    });
    it('ciclo não trava: devolve todos', () => {
      const a = { id: 'a', dependeDe: ['b'] };
      const b = { id: 'b', dependeDe: ['a'] };
      expect(ordemDosFluxos([a, b]).map((p) => p.id).sort()).toEqual(['a', 'b']);
    });
  });
});
