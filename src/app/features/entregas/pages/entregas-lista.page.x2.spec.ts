import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import type { PainelDeEntregas } from '../painel-entregas.tipos';
import { EntregasListaPage } from './entregas-lista.page';

@Component({ template: '' })
class Vazia {}

const VALUTO = '019a0000-0000-7000-8000-000000000001';
const PORTAL = '019a0000-0000-7000-8000-000000000002';
const ambiente = { estado: 'livre' as const };
const PAINEL: PainelDeEntregas = {
  indicadores: { abertas: { total: 4, aplicacoes: 2 }, bloqueadasOuComFalha: { total: 0, entregas: [] }, tempoMedioAteProducao: { horas: 30, amostra: 3 } },
  publicacoesPorSemana: [{ semana: '2026-12-21', total: 3 }],
  gatePorSemana: [{ semana: '2026-12-21', liberado: 1, bloqueado: 0 }],
  tempoPorEtapa: [],
  ambientes: [{ projeto: { id: 'p', nome: 'valuto-api' }, aplicacao: { id: VALUTO, nome: 'Valuto' }, qa: ambiente, hml: ambiente, prd: ambiente }],
};
const PAINEL_VAZIO: PainelDeEntregas = {
  indicadores: { abertas: { total: 0, aplicacoes: 0 }, bloqueadasOuComFalha: { total: 0, entregas: [] }, tempoMedioAteProducao: { horas: null, amostra: 0 } },
  publicacoesPorSemana: [], gatePorSemana: [], tempoPorEtapa: [], ambientes: [],
};

describe('[X2] alternância Lista | Painel em /entregas', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const el = () => harness.fixture.nativeElement as HTMLElement;
  const q = <T extends Element = HTMLElement>(s: string) => el().querySelector<T>(s);
  const todos = (s: string) => Array.from(el().querySelectorAll<HTMLElement>(s));
  const texto = (n: Element | null | undefined) => n?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const url = () => TestBed.inject(Router).url;
  const estavel = async () => {
    await new Promise((r) => setTimeout(r));
    await harness.fixture.whenStable();
  };

  async function abrir(endereco: string, flags = ['E1b', 'E1c', 'X2']) {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        provideRouter([{ path: 'entregas', component: EntregasListaPage }, { path: 'entregas/:id', component: Vazia }, { path: 'fatias', component: Vazia }]),
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => flags.includes(c) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create(endereco);
    await estavel();
  }

  const painelReqs = () => http.match((r) => r.url === '/api/v1/entregas/painel');
  const listaReqs = () => http.match((r) => r.url === '/api/v1/entregas');
  const abas = () => todos('[data-testid="visao"]');
  const aba = (nome: string) => abas().find((b) => texto(b) === nome)!;

  async function responderPainel(corpo: PainelDeEntregas = PAINEL) {
    for (const r of painelReqs()) r.flush(corpo);
    await estavel();
  }

  describe('critério 4: flag', () => {
    it('sem X2 não há alternância e ?visao=painel cai na Lista, sem chamar o painel', async () => {
      await abrir('/entregas?visao=painel', ['E1b', 'E1c']);
      expect(q('[data-testid="visao"]')).toBeNull();
      expect(q('[data-testid="painel-entregas"]')).toBeNull();
      expect(painelReqs()).toEqual([]);
      expect(listaReqs().length).toBe(1);
    });

    it('com X2 a alternância tem Lista e Painel, e a Lista é o padrão', async () => {
      await abrir('/entregas');
      expect(q('[data-testid="visao"]')).not.toBeNull();
      expect(abas().map(texto)).toEqual(['Lista', 'Painel']);
      expect(aba('Lista').getAttribute('aria-pressed')).toBe('true');
      expect(aba('Painel').getAttribute('aria-pressed')).toBe('false');
      expect(painelReqs()).toEqual([]);
    });
  });

  describe('critério 14: visão e Aplicações na URL', () => {
    it('clicar em Painel põe ?visao=painel na URL, lê o painel e mostra a visão no lugar da lista', async () => {
      await abrir('/entregas');
      listaReqs().forEach((r) => r.flush([], { headers: new HttpHeaders({ 'X-Total-Count': '0', 'X-Total-Pages': '0', 'X-Page': '1', 'X-Page-Size': '10' }) }));
      aba('Painel').click();
      await estavel();

      expect(url()).toBe('/entregas?visao=painel');
      expect(aba('Painel').getAttribute('aria-pressed')).toBe('true');
      expect(painelReqs().length).toBe(1);
      expect(q('est-entregas-lista')).toBeNull();
    });

    it('voltar para Lista tira visao da URL e relê a lista', async () => {
      await abrir('/entregas?visao=painel');
      await responderPainel();
      aba('Lista').click();
      await estavel();

      expect(url()).toBe('/entregas');
      expect(q('[data-testid="painel-entregas"]')).toBeNull();
      expect(listaReqs().length).toBe(1);
    });

    it('recarregar a URL restaura a visão e as Aplicações: o painel é pedido com aplicacaoId repetido', async () => {
      await abrir(`/entregas?visao=painel&aplicacaoId=${VALUTO}&aplicacaoId=${PORTAL}`);
      expect(aba('Painel').getAttribute('aria-pressed')).toBe('true');
      const reqs = painelReqs();
      expect(reqs.length).toBe(1);
      expect(reqs[0].request.params.getAll('aplicacaoId')).toEqual([VALUTO, PORTAL]);
      expect(listaReqs()).toEqual([]);
    });

    it('trocar de visão mantém as Aplicações escolhidas na URL', async () => {
      await abrir(`/entregas?aplicacaoId=${VALUTO}`);
      aba('Painel').click();
      await estavel();
      expect(url()).toBe(`/entregas?aplicacaoId=${VALUTO}&visao=painel`);
    });

    it('escolher Aplicação com o Painel aberto mantém visao e relê o painel filtrado', async () => {
      await abrir('/entregas?visao=painel');
      for (const r of http.match((r) => r.url === '/api/v1/aplicacoes')) {
        r.flush([{ id: VALUTO, nome: 'Valuto', sigla: 'VLT' }], { headers: new HttpHeaders({ 'X-Page': '1', 'X-Page-Size': '100', 'X-Total-Count': '1', 'X-Total-Pages': '1' }) });
      }
      await responderPainel();
      await estavel();
      q<HTMLButtonElement>('[data-testid="filtro-aplicacao"]')!.click();
      await estavel();
      q<HTMLInputElement>(`[data-testid="opcao-aplicacao"][value="${VALUTO}"]`)!.click();
      await estavel();

      expect(url()).toBe(`/entregas?aplicacaoId=${VALUTO}&visao=painel`);
      expect(painelReqs().at(-1)!.request.params.getAll('aplicacaoId')).toEqual([VALUTO]);
    });
  });

  describe('critério 16: estados da visão Painel', () => {
    it('enquanto carrega mostra carregando e nenhum número', async () => {
      await abrir('/entregas?visao=painel');
      expect(q('[data-testid="painel-carregando"]')).not.toBeNull();
      expect(q('[data-testid="painel-ok"]')).toBeNull();
    });

    it('com dado mostra o contêiner ok', async () => {
      await abrir('/entregas?visao=painel');
      await responderPainel();
      expect(q('[data-testid="painel-ok"]')).not.toBeNull();
      expect(q('[data-testid="painel-carregando"]')).toBeNull();
    });

    it('sem dado mostra o estado vazio', async () => {
      await abrir('/entregas?visao=painel');
      await responderPainel(PAINEL_VAZIO);
      expect(q('[data-testid="painel-vazio"]')).not.toBeNull();
      expect(q('[data-testid="painel-ok"]')).toBeNull();
    });

    it('erro da API mostra o alerta com "Tentar de novo", que refaz a chamada', async () => {
      await abrir('/entregas?visao=painel');
      painelReqs().forEach((r) => r.flush({}, { status: 500, statusText: 'erro' }));
      await estavel();

      expect(q('[data-testid="painel-erro"]')).not.toBeNull();
      expect(q('[data-testid="painel-ok"]')).toBeNull();
      expect(texto(q('[data-testid="painel-erro"]'))).toContain('Não foi possível carregar o painel');
      q<HTMLButtonElement>('[data-testid="painel-tentar-de-novo"]')!.click();
      await estavel();

      expect(painelReqs().length).toBe(1);
      expect(q('[data-testid="painel-carregando"]')).not.toBeNull();
    });

    it('"Atualizar" refaz a chamada e tira o número antigo enquanto a nova leitura não chega', async () => {
      await abrir('/entregas?visao=painel');
      await responderPainel();
      expect(q('[data-testid="painel-ok"]')).not.toBeNull();

      q<HTMLButtonElement>('[data-testid="painel-atualizar"]')!.click();
      await estavel();

      expect(painelReqs().length).toBe(1);
      expect(q('[data-testid="painel-ok"]')).toBeNull();
      expect(q('[data-testid="painel-carregando"]')).not.toBeNull();
    });
  });

  describe('URL e carga do Painel', () => {
    it('ir para o Painel descarta busca, grupo e página e mantém só aplicacaoId e visao', async () => {
      await abrir(`/entregas?aba=todas&busca=pix&pagina=2&aplicacaoId=${VALUTO}`);
      aba('Painel').click();
      await estavel();
      expect(url()).toBe(`/entregas?aplicacaoId=${VALUTO}&visao=painel`);
    });

    it('com o Painel aberto, escolher Aplicação não carrega busca/grupo/página que vieram na URL', async () => {
      await abrir('/entregas?visao=painel&busca=pix&pagina=3');
      for (const r of http.match((r) => r.url === '/api/v1/aplicacoes')) {
        r.flush([{ id: VALUTO, nome: 'Valuto', sigla: 'VLT' }], { headers: new HttpHeaders({ 'X-Page': '1', 'X-Page-Size': '100', 'X-Total-Count': '1', 'X-Total-Pages': '1' }) });
      }
      await responderPainel();
      q<HTMLButtonElement>('[data-testid="filtro-aplicacao"]')!.click();
      await estavel();
      q<HTMLInputElement>(`[data-testid="opcao-aplicacao"][value="${VALUTO}"]`)!.click();
      await estavel();
      expect(url()).toBe(`/entregas?aplicacaoId=${VALUTO}&visao=painel`);
    });

    it('"Limpar filtros" não aparece no Painel só porque há busca na URL; aparece com Aplicação escolhida', async () => {
      await abrir('/entregas?visao=painel&busca=pix');
      await responderPainel();
      expect(q('[data-testid="limpar-filtros"]')).toBeNull();
      await TestBed.inject(Router).navigateByUrl(`/entregas?visao=painel&aplicacaoId=${VALUTO}`);
      await estavel();
      await responderPainel();
      expect(q('[data-testid="limpar-filtros"]')).not.toBeNull();
    });

    it('mudança só de busca ou página na URL não recarrega o painel; mudança de Aplicação recarrega', async () => {
      await abrir('/entregas?visao=painel');
      await responderPainel();
      const router = TestBed.inject(Router);
      await router.navigateByUrl('/entregas?visao=painel&busca=x&pagina=2');
      await estavel();
      expect(painelReqs()).toEqual([]);
      await router.navigateByUrl(`/entregas?visao=painel&aplicacaoId=${VALUTO}`);
      await estavel();
      expect(painelReqs().length).toBe(1);
    });
  });
});
