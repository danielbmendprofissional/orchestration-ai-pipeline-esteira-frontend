import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { AberturaApiService } from '../../entregas/abertura-api.service';
import { FatiasApiService } from '../fatias-api.service';
import type { FatiaDoPainel, PainelLista } from '../fatias.tipos';
import { FatiasPage } from './fatias.page';

const fatia = (codigo: string, extra: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo: `Fatia ${codigo}`, estado: 'pronta-para-entrega', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag: true, dependeDe: [], entregaId: null, ...extra,
});
const lista = (): PainelLista => ({
  itens: [fatia('V6'), fatia('V7'), fatia('V8', { flag: false })], pagina: 1, tamanhoPagina: 20, total: 3, totalPaginas: 1, avisos: [],
  aplicacoes: [{ id: 'a1', nome: 'Valuto', sigla: 'VLT', geradoEm: null, desatualizado: false }], geradoEm: null, desatualizado: false,
});

describe('[E1a] FatiasPage: Abrir Entrega', () => {
  let fixture: ComponentFixture<FatiasPage>;
  let raiz: HTMLElement;
  let router: Router;

  async function montar(flag = true, podeAbrir = true) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: FatiasApiService, useValue: { listar: vi.fn(async () => lista()) } },
        { provide: AberturaApiService, useValue: { obter: vi.fn(async () => ({ permissoes: { podeAbrir } })) } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => flag && c === 'E1a' } },
      ],
    });
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(FatiasPage);
    raiz = fixture.nativeElement;
    await estavel();
    raiz.querySelector<HTMLButtonElement>('#aba-prontas')!.click();
    await estavel();
  }
  const estavel = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 10));
      fixture.detectChanges();
      await fixture.whenStable();
    }
  };
  const caixa = (c: string) => raiz.querySelector<HTMLInputElement>(`[data-codigo="${c}"] [data-testid="fatia-selecao"]`)!;
  const abrir = () => raiz.querySelector<HTMLButtonElement>('[data-testid="abrir-entrega"]')!;

  it('flag desligada: nenhuma caixa e nenhum botão', async () => {
    await montar(false);
    expect(raiz.querySelector('[data-testid="fatia-selecao"]')).toBeNull();
    expect(abrir()).toBeNull();
  });

  it('aba Prontas: caixas (a sem flag travada) e botão desativado até marcar uma Fatia', async () => {
    await montar();
    expect(caixa('V8').checked).toBe(true);
    expect(caixa('V8').disabled).toBe(true);
    expect(abrir().disabled).toBe(true);
    expect(abrir().title).toBe('Marque ao menos uma Fatia.');
  });

  it('marcar e Abrir Entrega navega com a Aplicação e as Fatias', async () => {
    await montar();
    caixa('V6').click();
    caixa('V7').click();
    await estavel();
    expect(abrir().disabled).toBe(false);
    abrir().click();
    expect(router.navigate).toHaveBeenCalledWith(['/entregas/abrir'], { queryParams: { aplicacao: 'a1', fatias: 'V6,V7,V8' } });
  });

  it('sem permissão: botão desativado com o motivo no title e sem navegar', async () => {
    await montar(true, false);
    caixa('V6').click();
    await estavel();
    expect(abrir().disabled).toBe(true);
    expect(abrir().title).toBe('Você não tem permissão para abrir Entrega nesta Aplicação.');
    abrir().click();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('nas outras abas não há caixa nem botão', async () => {
    await montar();
    raiz.querySelector<HTMLButtonElement>('#aba-todas')!.click();
    await estavel();
    expect(raiz.querySelector('[data-testid="fatia-selecao"]')).toBeNull();
    expect(abrir()).toBeNull();
  });
});
