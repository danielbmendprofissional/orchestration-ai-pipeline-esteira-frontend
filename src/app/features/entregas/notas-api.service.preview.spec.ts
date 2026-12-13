import { EntregasApiService, ENTREGAS_DO_PREVIEW } from './entregas-api.service.preview';
import { NotasApiService as Real } from './notas-api.service';
import { CENARIOS_NOTAS, NotasApiService, reiniciarNotasDoPreview } from './notas-api.service.preview';
import { codigoDoErro } from '../../core/http/erro-api';

describe('[E5] NotasApiService (preview)', () => {
  let api: NotasApiService;
  beforeEach(() => {
    reiniciarNotasDoPreview();
    api = new NotasApiService();
  });

  it('tem a mesma superfície pública do serviço real', () => {
    const publicos = (c: object) => Object.getOwnPropertyNames(c).filter((n) => n !== 'constructor').sort();
    expect(publicos(NotasApiService.prototype)).toEqual(publicos(Real.prototype));
  });

  it('cada cenário aponta para um Fluxo com Etapa hml de uma Entrega do preview', async () => {
    for (const c of Object.values(CENARIOS_NOTAS)) {
      expect(ENTREGAS_DO_PREVIEW).toContain(c.entregaId);
      const entrega = await new EntregasApiService().obter(c.entregaId);
      expect(entrega.fluxos.find((f) => f.id === c.fluxoId)?.etapas.some((e) => e.etapa === 'hml')).toBe(true);
    }
  });

  it('editada: Nota editada, com mudanças técnicas (texto de terceiro com HTML) e permissão', async () => {
    const c = CENARIOS_NOTAS.editadaComMudancas;
    const r = await api.obter(c.entregaId, c.fluxoId);
    expect(r.estado).toBe('pronta');
    expect(r.notas.some((n) => n.origem === 'editada' && n.editadaPor)).toBe(true);
    expect(r.mudancasTecnicas?.endpoints.length).toBeGreaterThan(0);
    expect(r.mudancasTecnicas?.screenshots.some((s) => s.url.startsWith('https://'))).toBe(true);
    expect(r.mudancasTecnicas?.screenshots.some((s) => !s.url.startsWith('https://'))).toBe(true);
    expect(r.permissoes.podeEditar).toBe(true);
  });

  it('pendente: sem Notas, podeGerar; gerar leva a pronta', async () => {
    const c = CENARIOS_NOTAS.pendente;
    const antes = await api.obter(c.entregaId, c.fluxoId);
    expect(antes.estado).toBe('pendente');
    expect(antes.notas).toEqual([]);
    expect(antes.permissoes.podeGerar).toBe(true);
    await api.gerar(c.entregaId, c.fluxoId);
    const depois = await api.obter(c.entregaId, c.fluxoId);
    expect(depois.estado).toBe('pronta');
    expect(depois.notas.length).toBeGreaterThan(0);
  });

  it('sem permissão e sem mudanças técnicas: somente leitura', async () => {
    const c = CENARIOS_NOTAS.semPermissao;
    const r = await api.obter(c.entregaId, c.fluxoId);
    expect(r.estado).toBe('pronta');
    expect(r.permissoes).toEqual({ podeEditar: false, podeGerar: false });
    expect(r.mudancasTecnicas).toBeNull();
  });

  it('Fluxo sem cenário: indisponivel e nenhuma Nota', async () => {
    const r = await api.obter(ENTREGAS_DO_PREVIEW[0], 'f-e1-api');
    expect(r.estado).toBe('indisponivel');
    expect(r.notas).toEqual([]);
  });

  it('editar com a versão atual grava, marca editada e sobe a versão; versão velha dá 409 conflito-de-edicao', async () => {
    const c = CENARIOS_NOTAS.pronta;
    const [nota] = (await api.obter(c.entregaId, c.fluxoId)).notas;
    await api.editar(c.entregaId, c.fluxoId, nota.codigoFatia, 'Texto novo', nota.versao);
    const [depois] = (await api.obter(c.entregaId, c.fluxoId)).notas;
    expect(depois).toMatchObject({ texto: 'Texto novo', origem: 'editada', versao: nota.versao + 1 });
    await expect(api.editar(c.entregaId, c.fluxoId, nota.codigoFatia, 'x', nota.versao)).rejects.toSatisfy((e) => codigoDoErro(e) === 'notas.conflito-de-edicao');
  });

  it('regenerar volta ao texto gerado e sobe a versão', async () => {
    const c = CENARIOS_NOTAS.editadaComMudancas;
    const editada = (await api.obter(c.entregaId, c.fluxoId)).notas.find((n) => n.origem === 'editada')!;
    await api.regenerar(c.entregaId, c.fluxoId, editada.codigoFatia);
    const depois = (await api.obter(c.entregaId, c.fluxoId)).notas.find((n) => n.codigoFatia === editada.codigoFatia)!;
    expect(depois.origem).toBe('gerada');
    expect(depois.versao).toBe(editada.versao + 1);
  });

  it('sem permissão: editar dá 403 acesso.papel-insuficiente', async () => {
    const c = CENARIOS_NOTAS.semPermissao;
    const [nota] = (await api.obter(c.entregaId, c.fluxoId)).notas;
    await expect(api.editar(c.entregaId, c.fluxoId, nota.codigoFatia, 'x', nota.versao)).rejects.toSatisfy((e) => codigoDoErro(e) === 'acesso.papel-insuficiente');
  });
});
