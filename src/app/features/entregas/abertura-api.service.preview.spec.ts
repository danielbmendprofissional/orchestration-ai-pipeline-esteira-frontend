import { HttpErrorResponse } from '@angular/common/http';
import { AberturaApiService as Real } from './abertura-api.service';
import { AberturaApiService } from './abertura-api.service.preview';
import { ENTREGAS_DO_PREVIEW } from './entregas-api.service.preview';

const irPara = (cenario: string | null) => history.replaceState({}, '', cenario ? `/entregas/abrir?cenario=${cenario}` : '/entregas/abrir');

describe('[E1a] AberturaApiService (preview)', () => {
  const api = new AberturaApiService();
  afterEach(() => irPara(null));

  it('tem a mesma superfície pública do serviço real', () => {
    const publicos = (c: object) => Object.getOwnPropertyNames(c).filter((n) => n !== 'constructor').sort();
    expect(publicos(AberturaApiService.prototype)).toEqual(publicos(Real.prototype));
  });

  it('cenário normal: dois Projetos (API → front), Fatias com e sem flag, Conferência com o que vai junto', async () => {
    const a = await api.obter('qualquer');
    expect(a.projetos.map((p) => [p.nome, p.versaoEmProducao])).toEqual([['valuto-api', '3.7.0'], ['valuto-frontend', '2.0.3']]);
    expect(a.projetos.find((p) => p.nome === 'valuto-frontend')?.dependeDe).toEqual([a.projetos[0].id]);
    expect(a.fatias.map((f) => [f.codigo, f.flag])).toEqual(expect.arrayContaining([['V6', true], ['V7', true], ['V8', false], ['V15', true]]));
    expect(a.permissoes.podeAbrir).toBe(true);
    expect(a.avisos.vaoJunto.length).toBeGreaterThan(0);
    expect(a.avisos.limpezasPendentes.flatMap((l) => l.itens).some((i) => i.bloqueia)).toBe(false);
  });

  it('abrir devolve o id de uma Entrega de exemplo', async () => {
    const id = await api.abrir('qualquer', { nome: 'x', fluxos: [] });
    expect(ENTREGAS_DO_PREVIEW).toContain(id);
  });

  it('cenário limpeza: uma limpeza bloqueia o Projeto da API', async () => {
    irPara('limpeza');
    const itens = (await api.obter('x')).avisos.limpezasPendentes.flatMap((l) => l.itens);
    expect(itens.find((i) => i.codigo === 'V16-L')?.bloqueia).toBe(true);
  });

  it('cenário dep-pub: V6 depende de V9, na main e ainda não publicada (só avisa)', async () => {
    irPara('dep-pub');
    const a = await api.obter('x');
    expect(a.avisos.dependenciaNaoPublicada).toEqual([{ fatia: 'V6', dependencia: 'V9' }]);
  });

  it.each([
    ['dep-fora', 'entrega.dependencia-ausente'],
    ['vermelha', 'entrega.main-vermelha'],
  ])('cenário %s: abrir é recusado com %s, no formato de erro da API', async (cenario, codigo) => {
    irPara(cenario);
    const a = await api.obter('x');
    const erro = await api
      .abrir('x', { nome: 'x', fluxos: [{ projetoId: a.projetos[0].id, tipoMudanca: 'minor', fatias: ['V7'] }] })
      .catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(HttpErrorResponse);
    expect((erro as HttpErrorResponse).error.errors[0].code).toBe(codigo);
  });
});
