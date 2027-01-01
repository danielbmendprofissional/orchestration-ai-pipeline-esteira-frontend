import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { FatiasApiService } from '../fatias-api.service';
import type { FatiaDoPainel, PainelLista } from '../fatias.tipos';
import { ReviewsPage } from './reviews.page';

const livre = { pode: true, motivo: null };
const fatia = (codigo: string, extra: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo: `Título ${codigo}`, estado: 'em-revisao', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'alto', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  acoes: { podeAbrirReview: livre, podeAprovar: livre, podeReprovar: livre, podeReabrir: livre }, review: { estado: 'nenhum', link: null }, decisao: 'nenhuma',
  mrs: [{ repositorio: 'api', iid: 7, link: 'https://gitlab.exemplo.local/api/-/merge_requests/7', ci: 'success' }],
  ...extra,
});
const lista = (itens: FatiaDoPainel[]): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [],
  aplicacoes: [{ id: 'a1', nome: 'Valuto', sigla: 'VLT', geradoEm: '2026-11-23T10:00:00Z', desatualizado: false }],
  geradoEm: '2026-11-23T10:00:00Z', desatualizado: false,
});

describe('[P2] ReviewsPage', () => {
  let api: Record<'listar' | 'abrirReview' | 'aprovar' | 'reprovar' | 'prorrogarPreview' | 'apagarPreview', ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<ReviewsPage>;
  let raiz: HTMLElement;

  async function montar(itens: FatiaDoPainel[], parametros: Record<string, string> = {}) {
    api = {
      listar: vi.fn(async () => lista(itens)),
      abrirReview: vi.fn(async () => ({ acoes: [] })),
      aprovar: vi.fn(async () => ({ acoes: [] })),
      reprovar: vi.fn(async () => ({ acoes: [] })),
      prorrogarPreview: vi.fn(async () => undefined),
      apagarPreview: vi.fn(async () => undefined),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'fatias', children: [] }]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(parametros) } } },
        { provide: FatiasApiService, useValue: api },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => c === 'P2' } },
      ],
    });
    fixture = TestBed.createComponent(ReviewsPage);
    raiz = fixture.nativeElement;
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
  const linha = (codigo: string) => raiz.querySelector<HTMLElement>(`[data-testid="review-linha"][data-codigo="${codigo}"]`)!;
  const em = <T extends HTMLElement = HTMLElement>(codigo: string, id: string) => linha(codigo).querySelector<T>(`[data-testid="${id}"]`);

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('pede a lista em revisão, filtrada e destacada pela Fatia da URL', async () => {
    await montar([fatia('R1'), fatia('R2')], { fatia: 'R2', aplicacao: 'a1' });
    expect(api.listar).toHaveBeenCalledTimes(1);
    expect(api.listar.mock.calls[0]).toEqual([{ aba: 'em-revisao', aplicacoes: ['a1'] }, { pagina: 1, tamanho: 20 }]);
    expect(linha('R2').classList.contains('foco')).toBe(true);
    expect(linha('R1').classList.contains('foco')).toBe(false);
  });

  it('mostra cada estado do preview com os links', async () => {
    await montar([
      fatia('R1', { review: { estado: 'aberto', link: 'https://review.exemplo.local/r1' } }),
      fatia('R2', { review: { estado: 'pedido', link: null }, pipelineDoReview: 'https://gitlab.exemplo.local/api/-/pipelines/1' }),
      fatia('R3', { review: { estado: 'falhou', link: null }, pipelineDoReview: 'javascript:alert(1)' }),
      fatia('R4'),
    ]);
    expect(em('R1', 'preview-estado')!.textContent!.trim()).toBe('Preview no ar');
    expect(em('R1', 'preview-link')!.getAttribute('href')).toBe('https://review.exemplo.local/r1');
    expect(em('R2', 'preview-estado')!.textContent!.trim()).toBe('Montando o preview');
    expect(em('R2', 'preview-pipeline')!.getAttribute('href')).toBe('https://gitlab.exemplo.local/api/-/pipelines/1');
    expect(em('R2', 'preview-pedir')).toBeNull();
    expect(em('R3', 'preview-pipeline')).toBeNull();
    expect(em('R3', 'preview-pedir')!.textContent!.trim()).toBe('Tentar de novo');
    expect(em('R4', 'preview-pedir')!.textContent!.trim()).toBe('Pedir preview');
    expect(raiz.querySelector('[data-testid="reviews-resumo"]')!.textContent).toContain('4 em revisão · 1 com preview no ar');
  });

  it('Pedir preview chama a API; Aprovar abre o diálogo com as MRs da linha', async () => {
    await montar([fatia('R1')]);
    em<HTMLButtonElement>('R1', 'preview-pedir')!.click();
    await estavel();
    expect(api.abrirReview).toHaveBeenCalledWith('a1', 'R1');

    em<HTMLButtonElement>('R1', 'review-aprovar')!.click();
    await estavel();
    expect(document.querySelectorAll('[data-testid="aprovar-mr"]')).toHaveLength(1);
    document.querySelector<HTMLButtonElement>('[data-testid="aprovar-confirmar"]')!.click();
    await estavel();
    expect(api.aprovar).toHaveBeenCalledWith('a1', 'R1');
  });

  it('com preview no ar, Prorrogar e Apagar ficam à vista e pedem confirmação', async () => {
    const noAr = () => fatia('R1', { repositorios: ['frontend'], review: { estado: 'aberto', link: 'https://review.exemplo.local/r1' } });
    await montar([noAr()]);
    const dialogo = <T extends HTMLElement = HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;

    em<HTMLButtonElement>('R1', 'preview-prorrogar')!.click();
    await estavel();
    document.querySelectorAll<HTMLInputElement>('[data-testid="preview-prazo"]')[2].click();
    dialogo<HTMLButtonElement>('preview-confirmar').click();
    await estavel();
    expect(api.prorrogarPreview).toHaveBeenCalledWith('a1', 'R1', 90);

    em<HTMLButtonElement>('R1', 'preview-apagar')!.click();
    await estavel();
    expect(api.apagarPreview).not.toHaveBeenCalled();
    dialogo<HTMLButtonElement>('preview-confirmar').click();
    await estavel();
    expect(api.apagarPreview).toHaveBeenCalledWith('a1', 'R1');
    expect(raiz.querySelector('[data-testid="preview-aviso"]')!.textContent).toContain('preview apagado');
  });

  it('sem preview no ar não há o que prorrogar nem apagar', async () => {
    await montar([fatia('R1')]);
    expect(em('R1', 'preview-apagar')).toBeNull();
    expect(em('R1', 'preview-prorrogar')).toBeNull();
  });

  it('CI vermelho desativa Aprovar e diz o motivo; sem Fatias mostra o vazio', async () => {
    await montar([fatia('R1', { acoes: { podeAbrirReview: livre, podeAprovar: { pode: false, motivo: 'ci-nao-verde' }, podeReprovar: livre, podeReabrir: livre } })]);
    expect(em<HTMLButtonElement>('R1', 'review-aprovar')!.disabled).toBe(true);
    expect(linha('R1').textContent).toContain('Todas as MRs abertas precisam estar com o CI verde.');
    TestBed.resetTestingModule();
    await montar([]);
    expect(raiz.querySelector('[data-testid="reviews-vazio"]')).not.toBeNull();
  });
});
