import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AplicacoesApiService } from './aplicacoes-api.service';
import { AplicacoesService } from './aplicacoes.service';
import type { AplicacaoDetalhe } from './aplicacoes.tipos';

const erroDaApi = (code: string, status = 400) =>
  new HttpErrorResponse({ status, error: { errors: [{ code, message: 'msg da API', type: 'Validation' }] } });
const detalhe: AplicacaoDetalhe = { id: 'a1', nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', ativa: true, prazoDias: 30 };

describe('[E8b] AplicacoesService — prazo da limpeza', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let servico: AplicacoesService;

  beforeEach(async () => {
    api = {
      obter: vi.fn(async () => detalhe),
      permissoes: vi.fn(async () => ({ podeEditar: true, podeEditarCadastro: true, podeEditarPolitica: true, podeGerenciarPapeis: true, podeEditarTetoCusto: true })),
      definirPrazoLimpeza: vi.fn(async (_id: string, v: number | null) => ({ prazoDias: v ?? 30 })),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AplicacoesApiService, useValue: api }] });
    servico = TestBed.inject(AplicacoesService);
    await servico.carregarDetalhe('a1');
  });

  it('guarda o prazo devolvido pela API no detalhe depois do 200', async () => {
    const r = await servico.definirPrazoLimpeza('a1', 45);

    expect(api['definirPrazoLimpeza']).toHaveBeenCalledWith('a1', 45);
    expect(r).toEqual({ ok: true });
    expect(servico.detalhe()?.prazoDias).toBe(45);
  });

  it('prazo inválido da API vira mensagem em pt-BR ligada ao campo, sem mexer no detalhe', async () => {
    api['definirPrazoLimpeza'].mockRejectedValue(erroDaApi('aplicacao.prazo-limpeza-invalido'));

    const r = await servico.definirPrazoLimpeza('a1', 400);

    expect(r).toMatchObject({ ok: false, campo: 'prazoLimpeza' });
    expect((r as { mensagem: string }).mensagem).toMatch(/7 a 365/);
    expect(servico.detalhe()?.prazoDias).toBe(30);
  });

  it('conflito de gravação (409 aplicacao.conflito) vira mensagem ligada ao campo', async () => {
    api['definirPrazoLimpeza'].mockRejectedValue(erroDaApi('aplicacao.conflito', 409));

    const r = await servico.definirPrazoLimpeza('a1', 60);

    expect(r).toMatchObject({ ok: false, campo: 'prazoLimpeza' });
    expect((r as { mensagem: string }).mensagem).toMatch(/ao mesmo tempo/);
  });
});
