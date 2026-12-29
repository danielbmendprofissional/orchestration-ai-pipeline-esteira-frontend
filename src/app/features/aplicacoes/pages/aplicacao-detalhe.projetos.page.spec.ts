import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AplicacoesApiService } from '../aplicacoes-api.service';
import type { AplicacaoDetalhe, PermissoesAplicacao } from '../aplicacoes.tipos';
import { AplicacaoDetalhePage } from './aplicacao-detalhe.page';

const amb = (ambiente: string, habilitado = true, destinos: object[] = []) => ({ id: `${ambiente}-id`, ambiente, habilitado, destinos });
const projeto = (id: string, nome: string, extra = {}) => ({
  id,
  nome,
  caminho: `valuto/${nome}`,
  stack: 'dotnet',
  ativo: true,
  dependeDe: [],
  ambientes: [amb('qa'), amb('hml'), amb('producao')],
  ...extra,
});
const detalhe = (): AplicacaoDetalhe => ({
  id: 'a1',
  nome: 'Valuto',
  sigla: 'VLT',
  grupo: 'valuto',
  ativa: true,
  politicas: [],
  papeis: [],
  projetos: [projeto('p1', 'api'), projeto('p2', 'web', { stack: 'angular' })],
});
const permissoes = (v: boolean): PermissoesAplicacao => ({ podeEditar: v, podeEditarCadastro: v, podeEditarPolitica: v, podeGerenciarPapeis: v, podeEditarTetoCusto: v, podePedirExcecao: false, podeDecidirExcecao: false, podeAceitarExcecaoEmLote: false });
const erroDaApi = (code: string) => new HttpErrorResponse({ status: 422, error: { errors: [{ code, message: 'msg', type: 'Validation' }] } });

describe('[A1] AplicacaoDetalhePage — abas Projetos e Ambientes e destinos', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<AplicacaoDetalhePage>;
  let raiz: HTMLElement;

  async function montar(pode = true, dados: AplicacaoDetalhe = detalhe()) {
    api = {
      obter: vi.fn(async () => dados),
      permissoes: vi.fn(async () => permissoes(pode)),
      projetosDoGrupo: vi.fn(async () => [
        { projetoGitLabId: 1, caminho: 'valuto/api', nome: 'api', cadastrado: true, stackSugerida: 'dotnet' },
        { projetoGitLabId: 7, caminho: 'valuto/worker', nome: 'worker', cadastrado: false, stackSugerida: 'dotnet' },
        { projetoGitLabId: 8, caminho: 'valuto/docs', nome: 'docs', cadastrado: false, stackSugerida: null },
      ]),
      cadastrarProjeto: vi.fn(async (_id: string, p: { projetoGitLabId: number }) => projeto(`n${p.projetoGitLabId}`, 'worker')),
      substituirDependencias: vi.fn(async (id: string, dependeDe: string[]) => ({ ...projeto(id, 'web', { stack: 'angular' }), dependeDe })),
      alterarAmbiente: vi.fn(async (id: string, _ambiente: string, habilitado: boolean) => ({
        ...projeto(id, 'api'),
        ambientes: [amb('qa'), amb('hml', habilitado), amb('producao')],
      })),
      criarDestino: vi.fn(async (_p: string, _a: string, d: object) => ({ id: 'd-novo', ...d })),
      alterarDestino: vi.fn(),
      removerDestino: vi.fn(async () => undefined),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AplicacoesApiService, useValue: api },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'a1' })) } },
      ],
    });
    fixture = TestBed.createComponent(AplicacaoDetalhePage);
    raiz = fixture.nativeElement as HTMLElement;
    await estavel();
  }

  const estavel = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const botao = (nome: string | RegExp, contexto: ParentNode = document) =>
    Array.from(contexto.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      typeof nome === 'string' ? (b.getAttribute('aria-label') ?? b.textContent?.trim()) === nome : nome.test(b.textContent ?? ''),
    );
  const abrirAba = async (nome: string) => {
    Array.from(raiz.querySelectorAll<HTMLElement>('[role=tab]')).find((t) => t.textContent?.includes(nome))!.click();
    await estavel();
  };
  const painel = () => raiz.querySelector('[role=tabpanel]:not([hidden])') as HTMLElement;
  const digitar = (el: HTMLInputElement, texto: string) => {
    el.value = texto;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const campo = (rotulo: string) => {
    const direto = document.querySelector<HTMLInputElement>(`[aria-label="${rotulo}"]`);
    if (direto) return direto;
    const label = Array.from(document.querySelectorAll('label')).find((l) => l.textContent?.trim().startsWith(rotulo));
    return document.getElementById(label!.getAttribute('for')!) as HTMLInputElement;
  };

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  const abrirProjeto = async (caminho: string) => {
    Array.from(painel().querySelectorAll<HTMLElement>('tbody tr')).find((l) => l.textContent?.includes(caminho))!.click();
    await estavel();
  };
  const marcar = async (rotulo: string) => {
    (document.querySelector(`[role=dialog] input[aria-label="${rotulo}"]`) as HTMLInputElement).click();
    await estavel();
    botao('Salvar projeto')!.click();
    await estavel();
  };

  describe('Projetos', () => {
    it('lista os projetos cadastrados com stack e dependências', async () => {
      await montar();
      await abrirAba('Projetos');

      const texto = painel().textContent ?? '';
      expect(texto).toContain('valuto/api');
      expect(texto).toContain('.NET');
      expect(texto).toContain('valuto/web');
      expect(texto).toContain('Angular');
    });

    it('"Adicionar projetos" lista os do grupo ainda não cadastrados, com a stack sugerida editável', async () => {
      await montar();
      await abrirAba('Projetos');
      botao('Adicionar projetos', raiz)!.click();
      await estavel();

      expect(api['projetosDoGrupo']).toHaveBeenCalledWith('a1');
      const dialogo = document.querySelector('[role=dialog]')!;
      expect(dialogo.textContent).toContain('valuto/worker');
      expect(dialogo.textContent).toContain('já cadastrado');
      expect(campo('Stack de valuto/worker').value).toBe('dotnet');
      expect(campo('Stack de valuto/docs').value).toBe('outro');
    });

    it('cadastra só os projetos marcados, com a stack digitada, e fecha a gaveta', async () => {
      await montar();
      await abrirAba('Projetos');
      botao('Adicionar projetos', raiz)!.click();
      await estavel();

      (document.querySelector('input[type=checkbox][aria-label="Selecionar valuto/worker"]') as HTMLInputElement).click();
      (document.querySelector('input[type=checkbox][aria-label="Selecionar valuto/docs"]') as HTMLInputElement).click();
      const stack = campo('Stack de valuto/docs') as unknown as HTMLSelectElement;
      stack.value = 'angular';
      stack.dispatchEvent(new Event('change', { bubbles: true }));
      await estavel();
      botao('Adicionar 2 projetos')!.click();
      await estavel();

      expect(api['cadastrarProjeto']).toHaveBeenCalledTimes(2);
      expect(api['cadastrarProjeto']).toHaveBeenCalledWith('a1', { projetoGitLabId: 7, stack: 'dotnet' });
      expect(api['cadastrarProjeto']).toHaveBeenCalledWith('a1', { projetoGitLabId: 8, stack: 'angular' });
      expect(document.querySelector('[role=dialog]')).toBeNull();
    });

    it('declara dependência entre projetos e manda a lista de ids (substitui)', async () => {
      await montar();
      await abrirAba('Projetos');

      await abrirProjeto('valuto/web');
      await marcar('valuto/web depende de valuto/api');

      expect(api['substituirDependencias']).toHaveBeenCalledWith('p2', ['p1']);
    });

    it('mostra o erro de dependência inválida junto da lista (ciclo, outra Aplicação)', async () => {
      await montar();
      api['substituirDependencias'].mockRejectedValue(erroDaApi('projeto.dependencia-invalida'));
      await abrirAba('Projetos');

      await abrirProjeto('valuto/web');
      await marcar('valuto/web depende de valuto/api');

      expect(document.querySelector('[role=dialog] [role=alert]')?.textContent).toContain('dependência');
    });

    it('sem permissão, escondem-se Adicionar projetos e as caixas de dependência (critério 18)', async () => {
      await montar(false);
      await abrirAba('Projetos');

      expect(botao(/Adicionar projetos/, raiz)).toBeUndefined();
      expect(painel().querySelector('input[type=checkbox]')).toBeNull();
      expect(painel().textContent).toContain('valuto/api');
    });
  });

  describe('Ambientes e destinos', () => {
    it('mostra a matriz Projeto × Ambiente (qa, hml, produção) e produção sempre habilitada', async () => {
      await montar();
      await abrirAba('Ambientes e destinos');

      const cabecalho = Array.from(painel().querySelectorAll('thead th')).map((t) => t.textContent?.trim());
      expect(cabecalho).toEqual(['Projeto', 'QA', 'HML', 'PRD']);
      expect(painel().querySelectorAll('tbody tr')).toHaveLength(2);
      await abrirAba('Projetos');
      await abrirProjeto('valuto/api');
      const dialogo = document.querySelector('[role=dialog]')!;
      expect(dialogo.textContent).toContain('PRD');
      expect(dialogo.querySelector('input[aria-label="valuto/api em produção"]')).toBeNull();
    });

    it('desabilitar o ambiente chama a API', async () => {
      await montar();
      await abrirAba('Projetos');
      await abrirProjeto('valuto/api');
      await marcar('valuto/api em hml');

      expect(api['alterarAmbiente']).toHaveBeenCalledWith('p1', 'hml', false);
    });

    it('cria um destino com configuração chave→valor na gaveta', async () => {
      await montar();
      await abrirAba('Ambientes e destinos');
      botao('Adicionar destino de valuto/api em hml', painel())!.click();
      await estavel();

      digitar(campo('Nome'), 'cluster-a');
      digitar(campo('Chave 1'), 'KUBE_CONTEXT');
      digitar(campo('Valor 1'), 'ctx-a');
      botao('Salvar destino')!.click();
      await estavel();

      expect(api['criarDestino']).toHaveBeenCalledWith('p1', 'hml', {
        nome: 'cluster-a',
        configuracao: { KUBE_CONTEXT: 'ctx-a' },
        ordem: 1,
      });
      expect(document.querySelector('[role=dialog]')).toBeNull();
    });

    it('mostra na gaveta a recusa de chave com nome de segredo', async () => {
      await montar();
      api['criarDestino'].mockRejectedValue(erroDaApi('destino.configuracao-com-segredo'));
      await abrirAba('Ambientes e destinos');
      botao('Adicionar destino de valuto/api em hml', painel())!.click();
      await estavel();

      digitar(campo('Nome'), 'x');
      digitar(campo('Chave 1'), 'DB_PASSWORD');
      digitar(campo('Valor 1'), 'segredo');
      botao('Salvar destino')!.click();
      await estavel();

      const aviso = document.querySelector('[role=dialog] [role=alert]');
      expect(aviso?.textContent).toContain('msg'); // A1b, critério 14: a mensagem da API, não texto do front
      expect(document.querySelector('[role=dialog]')).not.toBeNull();
    });

    it('remove um destino existente', async () => {
      const d = detalhe();
      d.projetos![0].ambientes![1].destinos = [{ id: 'd1', nome: 'cluster-a', configuracao: { KUBE_CONTEXT: 'a' }, ordem: 1 }];
      await montar(true, d);
      await abrirAba('Ambientes e destinos');

      vi.spyOn(window, 'confirm').mockReturnValue(true);
      botao('Editar destino cluster-a', painel())!.click();
      await estavel();
      botao('Excluir')!.click();
      await estavel();

      expect(api['removerDestino']).toHaveBeenCalledWith('p1', 'hml', 'd1');
    });

    it('sem permissão, as ações de ambiente e destino não aparecem (critério 18)', async () => {
      await montar(false);
      await abrirAba('Ambientes e destinos');

      expect(botao(/Adicionar destino/, painel())).toBeUndefined();
      await abrirAba('Projetos');
      await abrirProjeto('valuto/api');
      expect((document.querySelector('[role=dialog] input[aria-label="valuto/api em hml"]') as HTMLInputElement).disabled).toBe(true);
    });
  });
});
