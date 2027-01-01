import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { EntregasApiService } from '../../entregas/entregas-api.service';
import { LiberacaoApiService } from '../../entregas/liberacao-api.service';
import { FatiasApiService } from '../fatias-api.service';
import type { FatiaDoPainel, LiberacaoDaLinha, PainelLista } from '../fatias.tipos';
import { FatiasPage } from './fatias.page';

const lib = (parcial: Partial<LiberacaoDaLinha> = {}): LiberacaoDaLinha => ({ estado: 'aguardando', idadeDias: 3, liberadaDepois: false, entregaId: 'e1', ...parcial });
const linha = (codigo: string, parcial: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo: `Fatia ${codigo}`, estado: 'aguardando-liberacao', progresso: null, emCorrecao: false,
  formatoAnterior: false, risco: 'medio', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  liberacao: lib(), permissoes: { podeLiberar: true, podeExcluir: true }, ...parcial,
});
const lista = (itens: FatiaDoPainel[], total = itens.length): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total, totalPaginas: 1, avisos: [],
  aplicacoes: [{ id: 'a1', nome: 'Valuto', sigla: 'VLT', geradoEm: '2026-12-19T10:00:00Z', desatualizado: false }],
  geradoEm: '2026-12-19T10:00:00Z', desatualizado: false,
});
const erroApi = (code: string, status = 422) => new HttpErrorResponse({ status, error: { errors: [{ code, message: 'texto do servidor', type: 'x' }] } });

describe('[E7b] FatiasPage: Aguardando liberação', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let liberacao: Record<string, ReturnType<typeof vi.fn>>;
  let entregas: Record<string, ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<FatiasPage>;

  async function montar(opcoes: { flag?: boolean; itens?: FatiaDoPainel[]; total?: number; link?: Record<string, string> } = {}) {
    const itens = opcoes.itens ?? [linha('Q1'), linha('Q2', { repositorios: ['api', 'frontend'] })];
    api = {
      listar: vi.fn(async (filtro: { aba: string; fatia?: string }) => (filtro.aba === 'aguardando' || filtro.fatia ? lista(itens, opcoes.total ?? itens.length) : lista([]))),
      atualizar: vi.fn(),
      gaveta: vi.fn(),
      hotfixes: vi.fn(async () => ({ aplicacaoId: 'a1', itens: [], aviso: null })),
      liberarDepois: vi.fn(async () => ({ codigoFatia: 'Q1', estado: 'liberando' })),
      excluir: vi.fn(async () => ({ codigoFatia: 'Q1', estado: 'excluida' })),
    };
    liberacao = {
      desligarFlag: vi.fn(async () => undefined),
      reaplicarFlag: vi.fn(async () => undefined),
      obterFlags: vi.fn(async () => ({
        podeDesligar: true,
        projetos: [
          { projetoId: 'p-api', nome: 'contracts-api', stack: 'api', ligado: true },
          { projetoId: 'p-web', nome: 'contracts-web', stack: 'front', ligado: true },
        ],
      })),
    };
    entregas = { reexecutarLiberacao: vi.fn(async () => ({})) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        ...(opcoes.link ? [{ provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(opcoes.link) } } }] : []),
        { provide: FatiasApiService, useValue: api },
        { provide: LiberacaoApiService, useValue: liberacao },
        { provide: EntregasApiService, useValue: entregas },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => (opcoes.flag ?? true) && c === 'E7b' } },
      ],
    });
    // o desligar leva à Entrega; aqui não há rota para ela
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(FatiasPage);
    await estavel();
  }
  const estavel = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 10));
      fixture.detectChanges();
      await fixture.whenStable();
    }
    fixture.detectChanges();
  };
  const q = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const abas = () => Array.from(document.querySelectorAll<HTMLElement>('[role="tab"]')).map((a) => {
    const n = a.querySelector('.n')?.textContent;
    const rotulo = a.textContent!.replace(n ?? '', '').trim();
    return n && n !== '0' && /^(Aguardando|Limpeza)/.test(rotulo) ? `${rotulo} (${n})` : rotulo;
  });
  const irParaAguardando = async () => {
    document.querySelector<HTMLElement>('#aba-aguardando')!.click();
    await estavel();
  };
  const digitar = async (id: string, valor: string) => {
    const campo = q<HTMLTextAreaElement>(id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await estavel();
  };
  const linhaDe = (codigo: string) => document.querySelector<HTMLElement>(`[data-testid="fatia-linha"][data-codigo="${codigo}"]`)!;
  const abrirLinha = async (codigo: string) => {
    q('gaveta-fechar')?.click();
    await estavel();
    linhaDe(codigo).click();
    await estavel();
  };

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('flag ligada: abas Aguardando liberação (com contagem) e Liberadas entre Prontas e Todas; conta ao abrir', async () => {
    await montar({ total: 3 });
    expect(abas()).toEqual(['Em andamento', 'Prontas para Entrega', 'Aguardando liberação (3)', 'Liberadas', 'Todas']);
    expect(api['listar']).toHaveBeenCalledWith({ aba: 'aguardando' }, { pagina: 1, tamanho: 1 });
  });

  it('flag desligada: só as abas de antes e nenhuma contagem pedida', async () => {
    await montar({ flag: false });
    expect(abas()).toEqual(['Em andamento', 'Prontas para Entrega', 'Todas']);
    expect(api['listar']).not.toHaveBeenCalledWith({ aba: 'aguardando' }, expect.anything());
  });

  it('a aba Aguardando liberação lista as linhas com Liberar e Excluir', async () => {
    await montar();
    await irParaAguardando();
    expect(document.querySelectorAll('[data-testid="fatia-linha"]').length).toBe(2);
    await abrirLinha('Q1');
    expect(q('liberar-depois')).not.toBeNull();
    expect(q('excluir-fatia')).not.toBeNull();
  });

  it('Liberar abre a gaveta com o aviso, uma chamada por clique, e fecha ao aceitar', async () => {
    await montar();
    await irParaAguardando();
    await abrirLinha('Q1');
    q('liberar-depois')!.click();
    await estavel();
    expect(q('liberar-depois-aviso')!.textContent).toContain('não roda smoke nem ZAP');
    q('liberar-depois-confirmar')!.click();
    q('liberar-depois-confirmar')!.click();
    await estavel();
    expect(api['liberarDepois']).toHaveBeenCalledExactlyOnceWith('a1', 'Q1', null);
    expect(q('liberar-depois-gaveta')).toBeNull();
  });

  it('Fatia api + frontend na gaveta Liberar diz a ordem', async () => {
    await montar();
    await irParaAguardando();
    await abrirLinha('Q2');
    q('liberar-depois')!.click();
    await estavel();
    expect(q('liberar-depois-ordem')!.textContent).toContain('liga a API e depois o front');
  });

  it('erro da API fica dentro da gaveta e ela continua aberta', async () => {
    await montar();
    await irParaAguardando();
    api['liberarDepois'].mockRejectedValueOnce(erroApi('flag.dependencia-nao-liberada'));
    await abrirLinha('Q1');
    q('liberar-depois')!.click();
    await estavel();
    q('liberar-depois-confirmar')!.click();
    await estavel();
    expect(q('liberar-depois-erro')!.textContent).toContain('Libere aquela primeiro');
    expect(q('liberar-depois-motivo')).toBeNull();
  });

  it('autoaprovação: o campo de motivo aparece depois de a API pedir, e o reenvio leva o motivo', async () => {
    await montar();
    await irParaAguardando();
    api['liberarDepois'].mockRejectedValueOnce(erroApi('liberacao.motivo-invalido', 400));
    await abrirLinha('Q1');
    q('liberar-depois')!.click();
    await estavel();
    expect(q('liberar-depois-motivo')).toBeNull();
    q('liberar-depois-confirmar')!.click();
    await estavel();
    expect(q('liberar-depois-motivo')).not.toBeNull();
    expect(q('liberar-depois-autoaprovacao')!.textContent).toContain('autoaprovação');
    await digitar('liberar-depois-motivo', 'urgência da folha de pagamento');
    q('liberar-depois-confirmar')!.click();
    await estavel();
    expect(api['liberarDepois']).toHaveBeenLastCalledWith('a1', 'Q1', 'urgência da folha de pagamento');
  });

  it('autoaprovação conhecida pela Entrega de origem: o campo de motivo aparece já na abertura', async () => {
    await montar();
    entregas['obter'] = vi.fn(async () => ({ fluxos: [{ estado: 'concluido', permissoes: { seraAutoaprovacao: true } }] }));
    await irParaAguardando();
    await abrirLinha('Q1');
    q('liberar-depois')!.click();
    await estavel();
    expect(entregas['obter']).toHaveBeenCalledWith('e1');
    expect(q('liberar-depois-motivo')).not.toBeNull();
    expect(q('liberar-depois-confirmar')!.disabled).toBe(true);
  });

  it('a gaveta Liberar abre limpa: erro e campo de motivo da vez anterior somem', async () => {
    await montar();
    await irParaAguardando();
    api['liberarDepois'].mockRejectedValueOnce(erroApi('liberacao.motivo-invalido', 400));
    await abrirLinha('Q1');
    q('liberar-depois')!.click();
    await estavel();
    q('liberar-depois-confirmar')!.click();
    await estavel();
    q('liberar-depois-cancelar')!.click();
    await estavel();
    await abrirLinha('Q2');
    q('liberar-depois')!.click();
    await estavel();
    expect(q('liberar-depois-erro')).toBeNull();
    expect(q('liberar-depois-motivo')).toBeNull();
  });

  it('Excluir exige o motivo, envia uma vez e fecha', async () => {
    await montar();
    await irParaAguardando();
    await abrirLinha('Q1');
    q('excluir-fatia')!.click();
    await estavel();
    expect(q('excluir-confirmar')!.disabled).toBe(true);
    await digitar('excluir-motivo', 'escopo cancelado pela área');
    q('excluir-confirmar')!.click();
    q('excluir-confirmar')!.click();
    await estavel();
    expect(api['excluir']).toHaveBeenCalledExactlyOnceWith('a1', 'Q1', 'escopo cancelado pela área');
    expect(q('excluir-gaveta')).toBeNull();
  });

  it('erro ao excluir fica na gaveta', async () => {
    await montar();
    await irParaAguardando();
    api['excluir'].mockRejectedValueOnce(erroApi('liberacao.fatia-nao-aguarda', 409));
    await abrirLinha('Q1');
    q('excluir-fatia')!.click();
    await estavel();
    await digitar('excluir-motivo', 'escopo cancelado pela área');
    q('excluir-confirmar')!.click();
    await estavel();
    expect(q('excluir-erro')!.textContent).toContain('não está mais aguardando');
  });

  it('falha ao liberar: Reexecutar e Reaplicar chamam as rotas da E7c; Desligar abre a gaveta com motivo', async () => {
    await montar({ itens: [linha('Q7', { estado: 'liberada', liberacao: lib({ estado: 'falha-ao-liberar', liberadaDepois: true }) })] });
    await irParaAguardando();
    await abrirLinha('Q7');
    q('reexecutar-liberacao')!.click();
    await estavel();
    expect(entregas['reexecutarLiberacao']).toHaveBeenCalledExactlyOnceWith('e1', 'Q7');
    q('reaplicar-flag')!.click();
    await estavel();
    expect(liberacao['reaplicarFlag']).toHaveBeenCalledExactlyOnceWith('a1', 'Q7');
    q('desligar-flag')!.click();
    await estavel();
    document.querySelectorAll<HTMLInputElement>('[data-testid="desligar-projeto"]').forEach((c) => c.click());
    await digitar('desligar-motivo', 'flag causando erro em produção');
    q('desligar-confirmar')!.click();
    await estavel();
    expect(liberacao['desligarFlag']).toHaveBeenCalledExactlyOnceWith('a1', 'Q7', 'flag causando erro em produção', null);
  });

  it('[ADR-0029] Cancelar o Desligar volta para a gaveta da Fatia, que não fecha', async () => {
    await montar({ itens: [linha('Q8', { estado: 'liberada', liberacao: lib({ estado: 'liberada' }) })] });
    await irParaAguardando();
    await abrirLinha('Q8');
    q('desligar-flag')!.click();
    await estavel();
    expect(q('gaveta')).not.toBeNull();
    q('desligar-cancelar')!.click();
    await estavel();
    expect(q('gaveta')).not.toBeNull();
    expect(q('desligar-flag')).not.toBeNull();
  });

  it('link da Entrega (?aplicacao=&fatia=) abre a gaveta da Fatia, com o link de volta para a Entrega', async () => {
    await montar({ itens: [linha('Q80'), linha('Q8', { estado: 'liberada', liberacao: lib({ estado: 'liberada' }) })], link: { aplicacao: 'a1', fatia: 'Q8' } });
    expect(q('gaveta')!.textContent).toContain('Q8');
    expect(q('gaveta')!.textContent).not.toContain('Q80');
    expect(q<HTMLAnchorElement>('gaveta-entrega')!.getAttribute('href')).toBe('/entregas/e1');
    expect(api['listar']).toHaveBeenCalledWith({ aba: 'todas', aplicacoes: ['a1'], fatia: 'Q8' }, { pagina: 1, tamanho: 100 });
  });

  it('[ADR-0029] Fatia liberada: Desligar… abre o diálogo e desliga só o Projeto marcado, sem botões de review', async () => {
    await montar({ itens: [linha('Q8', { estado: 'liberada', liberacao: lib({ estado: 'liberada' }) })] });
    await irParaAguardando();
    await abrirLinha('Q8');
    expect(q('review-link')).toBeNull();
    expect(document.body.textContent).not.toContain('Abrir review');
    q('desligar-flag')!.click();
    await estavel();
    document.querySelectorAll<HTMLInputElement>('[data-testid="desligar-projeto"]')[0].click();
    await digitar('desligar-motivo', 'erro na API em produção');
    q('desligar-confirmar')!.click();
    await estavel();
    expect(liberacao['desligarFlag']).toHaveBeenCalledExactlyOnceWith('a1', 'Q8', 'erro na API em produção', 'p-api');
    // o desligar é uma pipeline: a tela leva à Entrega, onde se acompanha
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledExactlyOnceWith(['/entregas', 'e1'], { queryParams: { ver: 'liberacao' } });
  });

  it('erro de Reaplicar aparece no aviso da gaveta, como texto', async () => {
    await montar({ itens: [linha('Q7', { estado: 'liberada', liberacao: lib({ estado: 'falha-ao-liberar', liberadaDepois: true }) })] });
    await irParaAguardando();
    liberacao['reaplicarFlag'].mockRejectedValueOnce(erroApi('flag.em-aplicacao', 409));
    await abrirLinha('Q7');
    q('reaplicar-flag')!.click();
    await estavel();
    expect(q('gaveta-aviso')!.textContent).toContain('sendo aplicado');
  });

  it('sem permissão: nenhuma linha tem botão de ação', async () => {
    await montar({ itens: [linha('Q4', { permissoes: { podeLiberar: false, podeExcluir: false } })] });
    await irParaAguardando();
    expect(document.querySelectorAll('[data-testid="fatia-linha"]').length).toBe(1);
    await abrirLinha('Q4');
    expect(q('liberar-depois')).toBeNull();
    expect(q('excluir-fatia')).toBeNull();
  });
});
