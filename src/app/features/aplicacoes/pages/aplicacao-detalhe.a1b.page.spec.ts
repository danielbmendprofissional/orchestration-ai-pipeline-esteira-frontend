import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AplicacoesApiService } from '../aplicacoes-api.service';
import { LIMITES } from '../aplicacoes.limites';
import type { AplicacaoDetalhe } from '../aplicacoes.tipos';
import { AplicacaoDetalhePage } from './aplicacao-detalhe.page';

const amb = (ambiente: string) => ({ id: `${ambiente}-id`, ambiente, habilitado: true, destinos: [] });
const detalhe: AplicacaoDetalhe = {
  id: 'a1',
  nome: 'Valuto',
  sigla: 'VLT',
  grupo: 'valuto',
  ativa: true,
  politicas: [],
  papeis: [],
  projetos: [{ id: 'p1', nome: 'api', caminho: 'valuto/api', stack: 'dotnet', ativo: true, dependeDe: [], ambientes: [amb('qa'), amb('hml'), amb('producao')] }],
};
const todas = { podeEditar: true, podeEditarCadastro: true, podeEditarPolitica: true, podeGerenciarPapeis: true, podeEditarTetoCusto: true };
const erroDaApi = (code: string, message: string) =>
  new HttpErrorResponse({ status: 422, error: { errors: [{ code, message, type: 'Validation' }] } });

describe('[A1b] editor chave→valor do Destino mostra o erro da API', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<AplicacaoDetalhePage>;

  const estavel = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const botao = (nome: string, contexto: ParentNode = document) =>
    Array.from(contexto.querySelectorAll<HTMLButtonElement>('button')).find((b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === nome);
  const digitar = (el: HTMLInputElement, texto: string) => {
    el.value = texto;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const porId = (id: string) => document.getElementById(id) as HTMLInputElement;

  async function abrirEditor() {
    api = {
      obter: vi.fn(async () => detalhe),
      permissoes: vi.fn(async () => todas),
      criarDestino: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AplicacoesApiService, useValue: api },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'a1' })) } },
      ],
    });
    fixture = TestBed.createComponent(AplicacaoDetalhePage);
    await estavel();
    const raiz = fixture.nativeElement as HTMLElement;
    Array.from(raiz.querySelectorAll<HTMLElement>('[role=tab]')).find((t) => t.textContent?.includes('Ambientes e destinos'))!.click();
    await estavel();
    botao('Adicionar destino de valuto/api em hml', raiz)!.click();
    await estavel();
  }

  async function salvar(nome: string, chave: string, valor: string) {
    digitar(porId('destino-nome'), nome);
    digitar(porId('destino-chave-0'), chave);
    digitar(porId('destino-valor-0'), valor);
    botao('Salvar destino')!.click();
    await estavel();
  }

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('segredo recusado: o aviso fica junto do editor, sem lista de palavras no front', async () => {
    await abrirEditor();
    api['criarDestino'].mockRejectedValue(erroDaApi('destino.configuracao-com-segredo', 'A chave "URL" parece guardar segredo.'));
    await salvar('x', 'URL', 'https://u:senha@h'); // betterleaks:allow

    const aviso = document.querySelector('[role=dialog] [role=alert]')?.textContent ?? '';
    expect(aviso).toContain('A chave "URL" parece guardar segredo.');
    expect(aviso).not.toMatch(/PASSWORD|SENHA|TOKEN|CREDENTIAL/);
    expect(document.querySelector('[role=dialog]')).not.toBeNull();
  });

  it.each(['destino.configuracao-grande', 'destino.nome-grande'])('%s: mostra a mensagem da API', async (codigo) => {
    await abrirEditor();
    api['criarDestino'].mockRejectedValue(erroDaApi(codigo, 'Mensagem fiel da API.'));
    await salvar('x', 'A', 'b');

    expect(document.querySelector('[role=dialog] [role=alert]')?.textContent).toContain('Mensagem fiel da API.');
  });

  it('maxlength do nome do Destino, da chave e do valor', async () => {
    await abrirEditor();

    expect(porId('destino-nome').getAttribute('maxlength')).toBe(String(LIMITES.nomeDestino));
    expect(porId('destino-chave-0').getAttribute('maxlength')).toBe(String(LIMITES.chaveDestino));
    expect(porId('destino-valor-0').getAttribute('maxlength')).toBe(String(LIMITES.valorDestino));
  });
});
