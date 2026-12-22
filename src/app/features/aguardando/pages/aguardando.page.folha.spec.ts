import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AguardandoDecisaoService } from '../aguardando-decisao.service';
import { AguardandoService } from '../aguardando.service';
import type { ItemDaCaixa } from '../aguardando.tipos';
import { AguardandoPage } from './aguardando.page';

const item = (id: string, extra: Partial<ItemDaCaixa> = {}): ItemDaCaixa => ({
  id, secao: 'decisoes', tipo: 'aprovar-etapa', titulo: `Aprovar QA ${id}`, referencia: 'Entrega #12', contexto: 'Valuto · 3 Fatias', evidencias: ['Gates verdes'],
  aplicacao: { id: 'a1', nome: 'Valuto' }, papel: 'Publicador', haMinutos: 125, link: `/aguardando#item=${id}`, acoes: ['aprovar', 'reprovar'], ...extra,
});

describe('[E3b] AguardandoPage — folha de decisão', () => {
  const decisoes = signal<ItemDaCaixa[]>([]);
  const servico = {
    carregar: vi.fn(async () => undefined), observar: vi.fn(), parar: vi.fn(), filtrarPorAplicacao: vi.fn(),
    decisoes, paraCorrigir: signal<ItemDaCaixa[]>([]), paraAcompanhar: signal<ItemDaCaixa[]>([]), aplicacoes: signal([]), aplicacaoSelecionada: signal(undefined),
    mostrarSeletor: () => false, resumo: () => '1 decisão', vazio: () => false, carregando: signal(false), falhou: signal(false),
  };
  const decisao = { decidir: vi.fn() };
  let harness: RouterTestingHarness;

  async function abrir(url: string, estreita = false) {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: estreita && q.includes('max-width'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'aguardando', component: AguardandoPage }, { path: 'entregas/:id', component: AguardandoPage }]),
        { provide: AguardandoService, useValue: servico }, { provide: AguardandoDecisaoService, useValue: decisao },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await harness.fixture.whenStable();
    harness.detectChanges();
  }
  const dialogo = () => document.querySelector<HTMLElement>('[role="dialog"]');

  beforeEach(() => {
    decisoes.set([item('aprovar-etapa:e1:qa')]);
    servico.carregar.mockClear(); decisao.decidir.mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = ''));
  });

  it('o link do e-mail #item=<id> abre a folha com a evidência, mesmo no computador, sem decidir nada', async () => {
    await abrir('/aguardando#item=aprovar-etapa:e1:q%61');
    expect(dialogo()).not.toBeNull();
    expect(dialogo()!.textContent).toContain('Gates verdes');
    expect(decisao.decidir).not.toHaveBeenCalled();
  });

  it('id do link que não está na caixa mostra "Esta decisão já foi tomada" e a lista continua', async () => {
    await abrir('/aguardando#item=aprovar-etapa:sumiu:qa');
    expect(dialogo()).toBeNull();
    const aviso = (harness.routeNativeElement as HTMLElement).querySelector('[data-testid="folha-ja-decidida"]')!;
    expect(aviso.textContent).toContain('Esta decisão já foi tomada');
    expect(aviso.getAttribute('role')).toBe('status');
    expect((harness.routeNativeElement as HTMLElement).querySelectorAll('[data-testid="aguardando-item"]')).toHaveLength(1);
  });

  it('abaixo de 760 px, tocar no item abre a folha e não navega', async () => {
    await abrir('/aguardando', true);
    (harness.routeNativeElement as HTMLElement).querySelector<HTMLAnchorElement>('[data-testid="aguardando-item"] a')!.click();
    harness.detectChanges();
    await harness.fixture.whenStable();
    expect(dialogo()).not.toBeNull();
    expect(TestBed.inject(Router).url).toBe('/aguardando');
  });

  it('no computador o clique normal continua levando à tela de origem (sem folha)', async () => {
    await abrir('/aguardando', false);
    (harness.routeNativeElement as HTMLElement).querySelector<HTMLAnchorElement>('[data-testid="aguardando-item"] a')!.click();
    await harness.fixture.whenStable();
    expect(dialogo()).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/entregas/e1');
  });

  it('confirmar na folha chama a decisão do item e a folha fecha', async () => {
    decisao.decidir.mockResolvedValue({ resultado: 'feita' });
    await abrir('/aguardando#item=aprovar-etapa:e1:qa');
    document.querySelector<HTMLButtonElement>('[data-testid="folha-aprovar"]')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(decisao.decidir).toHaveBeenCalledWith(expect.objectContaining({ id: 'aprovar-etapa:e1:qa' }), 'aprovar', '');
    expect(dialogo()).toBeNull();
  });
});
