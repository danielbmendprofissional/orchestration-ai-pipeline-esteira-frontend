import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import type { HotfixPedido } from '../hotfixes-pedidos.tipos';
import type { EntregaNaLista } from '../lista-entregas.tipos';
import { EntregasListaPage } from './entregas-lista.page';

@Component({ template: '' })
class Vazia {}

const APP = '019a0000-0000-7000-8000-000000000001';
const permissoes = { podeAprovar: false, podeReprovar: false, podeReabrir: false, podeAbrirEntrega: false, autoaprovacao: false };
const hotfix = (extra: Partial<HotfixPedido> = {}): HotfixPedido => ({
  aplicacao: { id: APP, nome: 'Valuto' }, issue: 152, motivo: 'Botão de download quebrado no Safari', linkIssue: 'https://gitlab/i/152', projeto: { id: 'p', nome: 'valuto-frontend' },
  executor: 'humano', pedidoPor: { nome: 'Ana' }, pedidoEm: new Date(Date.now() - 2 * 3_600_000).toISOString(), estado: 'mr-aberta', entregaId: null, decisaoEmAndamento: null,
  mr: { repositorio: 'valuto-frontend', iid: 73, titulo: 'fix', estado: 'opened', branch: 'hotfix/152', link: 'https://gitlab/mr/73', statusPipeline: 'success' },
  permissoes, ...extra,
});
const entrega = (extra: Partial<EntregaNaLista> = {}): EntregaNaLista => ({
  id: '019a0000-0000-7000-8000-0000000000e1', nome: 'Correção de juros', aplicacao: { id: APP, nome: 'Valuto' }, situacao: 'aberta', estado: 'em-andamento', vezDe: null,
  atualizadaEm: new Date().toISOString(), liberacao: null, fatias: [], fluxos: [], ...extra,
});

describe('[E3c] EntregasListaPage: Hotfixes pedidos', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const el = () => harness.fixture.nativeElement as HTMLElement;
  const q = <T extends Element = HTMLElement>(s: string) => el().querySelector<T>(s);
  const todos = (s: string) => Array.from(el().querySelectorAll<HTMLElement>(s));
  const texto = (n: Element | null | undefined) => n?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const estavel = async () => {
    await new Promise((r) => setTimeout(r));
    await harness.fixture.whenStable();
  };

  async function abrir(flags = ['E1b', 'E1c', 'E3c']) {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        provideRouter([{ path: 'entregas', component: EntregasListaPage }, { path: 'entregas/:id', component: Vazia }, { path: 'entregas/abrir', component: Vazia }]),
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => flags.includes(c) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/entregas');
    await estavel();
  }

  async function responderLista(itens: EntregaNaLista[] = []) {
    for (const r of http.match((r) => r.url === '/api/v1/entregas/contagens')) r.flush({ abertas: 0, concluidas: 0, canceladas: 0, todas: 0 });
    for (const r of http.match((r) => r.url === '/api/v1/entregas')) {
      r.flush(itens, { headers: new HttpHeaders({ 'X-Page': '1', 'X-Page-Size': '10', 'X-Total-Count': String(itens.length), 'X-Total-Pages': '1' }) });
    }
    await estavel();
  }

  async function responderHotfixes(itens: HotfixPedido[], avisos: unknown[] = []) {
    for (const r of http.match((r) => r.url === '/api/v1/hotfixes')) r.flush({ itens, avisos });
    await estavel();
  }

  const linha = (issue: number) => todos('[data-testid="hotfix"]').find((l) => texto(l).includes(`#${issue}`))!;
  const botao = (l: HTMLElement, id: string) => l.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
  const escrever = async (campo: HTMLTextAreaElement, valor: string) => {
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await estavel();
  };

  it('com Features:E3c desligada não pede nem mostra o bloco', async () => {
    await abrir(['E1b', 'E1c']);
    await responderLista();
    expect(http.match((r) => r.url === '/api/v1/hotfixes')).toHaveLength(0);
    expect(q('[data-testid="hotfixes-pedidos"]')).toBeNull();
  });

  it('com Features:E3c ligada mostra o bloco com motivo, Projeto, executor, estado e links da issue e da MR', async () => {
    await abrir();
    await responderLista();
    await responderHotfixes([hotfix()]);
    const l = linha(152);
    expect(texto(q('[data-testid="hotfixes-pedidos"] h2'))).toContain('Hotfixes pedidos');
    expect(texto(l)).toContain('Botão de download quebrado no Safari');
    expect(texto(l)).toContain('valuto-frontend');
    expect(texto(l)).toContain('MR aberta');
    expect(l.querySelector<HTMLAnchorElement>('[data-testid="hotfix-issue"]')?.href).toBe('https://gitlab/i/152');
    expect(l.querySelector<HTMLAnchorElement>('[data-testid="hotfix-mr"]')?.href).toBe('https://gitlab/mr/73');
  });

  it('pedido sem MR diz "Aguardando a correção"; Pronto mostra "Pronto para Entrega"', async () => {
    await abrir();
    await responderLista();
    await responderHotfixes([hotfix({ issue: 1, estado: 'aguardando-a-correcao', mr: null }), hotfix({ issue: 2, estado: 'pronto-para-entrega' })]);
    expect(texto(linha(1))).toContain('Aguardando a correção');
    expect(texto(linha(1))).toContain('sem MR ainda');
    expect(texto(linha(2))).toContain('Pronto para Entrega');
  });

  it('só mostra as ações que as permissões liberam', async () => {
    await abrir();
    await responderLista();
    await responderHotfixes([
      hotfix({ issue: 1, permissoes: { ...permissoes, podeAprovar: true, podeReprovar: true } }),
      hotfix({ issue: 2, estado: 'aguardando-a-correcao', permissoes: { ...permissoes, podeReabrir: true } }),
      hotfix({ issue: 3, estado: 'pronto-para-entrega', permissoes: { ...permissoes, podeAbrirEntrega: true } }),
      hotfix({ issue: 4 }),
    ]);
    const acoes = (n: number) => ['hotfix-aprovar', 'hotfix-reprovar', 'hotfix-reabrir', 'hotfix-abrir-entrega'].filter((id) => linha(n).querySelector(`[data-testid="${id}"]`));
    expect(acoes(1)).toEqual(['hotfix-aprovar', 'hotfix-reprovar']);
    expect(acoes(2)).toEqual(['hotfix-reabrir']);
    expect(acoes(3)).toEqual(['hotfix-abrir-entrega']);
    expect(acoes(4)).toEqual([]);
  });

  it('Aprovar sem autoaprovação envia a decisão direto e recarrega os pedidos', async () => {
    await abrir();
    await responderLista();
    await responderHotfixes([hotfix({ permissoes: { ...permissoes, podeAprovar: true, podeReprovar: true } })]);
    botao(linha(152), 'hotfix-aprovar')!.click();
    await estavel();
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/152/aprovar`);
    expect(r.request.body).toEqual({});
    r.flush({ acoes: [] }, { status: 202, statusText: 'Accepted' });
    await estavel();
    await responderHotfixes([hotfix({ decisaoEmAndamento: 'aprovar', permissoes: { ...permissoes, podeAprovar: true, podeReprovar: true } })]);
    expect(texto(linha(152))).toContain('Aprovação em andamento');
    expect(botao(linha(152), 'hotfix-aprovar')!.disabled).toBe(true);
  });

  it('autoaprovação pede o motivo antes de enviar', async () => {
    await abrir();
    await responderLista();
    await responderHotfixes([hotfix({ permissoes: { ...permissoes, podeAprovar: true, autoaprovacao: true } })]);
    botao(linha(152), 'hotfix-aprovar')!.click();
    await estavel();
    http.expectNone(`/api/v1/aplicacoes/${APP}/hotfixes/152/aprovar`);
    const campo = q<HTMLTextAreaElement>('[data-testid="hotfix-motivo"]')!;
    expect(botao(linha(152), 'hotfix-aprovar-confirmar')!.disabled).toBe(true);
    await escrever(campo, 'Produção fora do ar, sem outro aprovador');
    botao(linha(152), 'hotfix-aprovar-confirmar')!.click();
    await estavel();
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/152/aprovar`);
    expect(r.request.body).toEqual({ motivo: 'Produção fora do ar, sem outro aprovador' });
    r.flush({ acoes: [] }, { status: 202, statusText: 'Accepted' });
    await estavel();
  });

  it('Reprovar exige o comentário (1 a 2000) e o envia', async () => {
    await abrir();
    await responderLista();
    await responderHotfixes([hotfix({ permissoes: { ...permissoes, podeAprovar: true, podeReprovar: true } })]);
    botao(linha(152), 'hotfix-reprovar')!.click();
    await estavel();
    expect(botao(linha(152), 'hotfix-reprovar-confirmar')!.disabled).toBe(true);
    const campo = q<HTMLTextAreaElement>('[data-testid="hotfix-comentario"]')!;
    expect(campo.getAttribute('maxlength')).toBe('2000');
    await escrever(campo, '   ');
    expect(botao(linha(152), 'hotfix-reprovar-confirmar')!.disabled).toBe(true);
    await escrever(campo, ' falta teste de regressão ');
    botao(linha(152), 'hotfix-reprovar-confirmar')!.click();
    await estavel();
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/152/reprovar`);
    expect(r.request.body).toEqual({ comentario: 'falta teste de regressão' });
    r.flush({ acoes: [] }, { status: 202, statusText: 'Accepted' });
    await estavel();
    expect(q('[data-testid="hotfix-comentario"]')).toBeNull();
  });

  it('Reabrir envia sem corpo', async () => {
    await abrir();
    await responderLista();
    await responderHotfixes([hotfix({ estado: 'aguardando-a-correcao', permissoes: { ...permissoes, podeReabrir: true } })]);
    botao(linha(152), 'hotfix-reabrir')!.click();
    await estavel();
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/152/reabrir`);
    expect(r.request.method).toBe('POST');
    r.flush({ acoes: [] }, { status: 202, statusText: 'Accepted' });
    await estavel();
  });

  it('erro da decisão mantém o formulário e mostra mensagem por código', async () => {
    await abrir();
    await responderLista();
    await responderHotfixes([hotfix({ permissoes: { ...permissoes, podeAprovar: true, podeReprovar: true } })]);
    botao(linha(152), 'hotfix-reprovar')!.click();
    await estavel();
    await escrever(q<HTMLTextAreaElement>('[data-testid="hotfix-comentario"]')!, 'não');
    botao(linha(152), 'hotfix-reprovar-confirmar')!.click();
    await estavel();
    http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/152/reprovar`).flush({ errors: [{ code: 'hotfix.sem-mr-aberta', message: 'x' }] }, { status: 409, statusText: 'Conflict' });
    await estavel();
    expect(texto(q('[data-testid="hotfix-erro"]'))).toContain('A MR não está mais aberta');
    expect(q('[data-testid="hotfix-comentario"]')).not.toBeNull();
  });

  it('estados: carregando, erro com tentar de novo e vazio (sem bloco)', async () => {
    await abrir();
    await responderLista();
    expect(q('[data-testid="hotfixes-carregando"]')).not.toBeNull();
    http.expectOne((r) => r.url === '/api/v1/hotfixes').flush({}, { status: 500, statusText: 'erro' });
    await estavel();
    expect(q('[data-testid="hotfixes-erro"]')).not.toBeNull();
    botao(q('[data-testid="hotfixes-erro"]')!, 'hotfixes-tentar-de-novo')!.click();
    await estavel();
    await responderHotfixes([]);
    expect(q('[data-testid="hotfixes-pedidos"]')).toBeNull();
    expect(q('[data-testid="hotfixes-erro"]')).toBeNull();
  });

  it('aviso de Aplicação que não pôde ser lida aparece no bloco', async () => {
    await abrir();
    await responderLista();
    await responderHotfixes([hotfix()], [{ aplicacao: { id: 'x', nome: 'Portal' }, codigo: 'gitlab.indisponivel', mensagem: 'Não foi possível ler o GitLab agora.' }]);
    expect(texto(q('[data-testid="hotfix-aviso"]'))).toContain('Portal');
  });

  it('marca "hotfix" na linha da Entrega de tipo hotfix e só nela', async () => {
    await abrir();
    await responderLista([entrega({ tipo: 'hotfix' }), entrega({ id: '019a0000-0000-7000-8000-0000000000e2', nome: 'Outra', tipo: 'normal' })]);
    await responderHotfixes([]);
    const linhas = todos('[data-testid="entrega"]');
    expect(linhas[0].querySelector('[data-testid="marca-hotfix"]')).not.toBeNull();
    expect(linhas[1].querySelector('[data-testid="marca-hotfix"]')).toBeNull();
  });
});
