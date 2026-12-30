import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AguardandoService } from '../aguardando.service';
import type { ItemDaCaixa } from '../aguardando.tipos';
import { AguardandoPage } from './aguardando.page';

const item = (id: string, extra: Partial<ItemDaCaixa> = {}): ItemDaCaixa => ({
  id, secao: 'decisoes', tipo: 'aprovar-etapa', titulo: `Aprovar QA ${id}`, referencia: 'Entrega #12', contexto: 'Valuto · 3 Fatias', evidencias: ['Gates verdes', '2 Exceções'],
  aplicacao: { id: 'a1', nome: 'Valuto' }, papel: 'Publicador', haMinutos: 125, link: `/aguardando#item=${id}`, acoes: ['aprovar', 'reprovar'], ...extra,
});

describe('[E3b] AguardandoPage', () => {
  const decisoes = signal<ItemDaCaixa[]>([]);
  const paraCorrigir = signal<ItemDaCaixa[]>([]);
  const paraAcompanhar = signal<ItemDaCaixa[]>([]);
  const aplicacoes = signal<{ id: string; nome: string }[]>([]);
  const servico = {
    carregar: vi.fn(async () => undefined), observar: vi.fn(), parar: vi.fn(), filtrarPorAplicacao: vi.fn(async () => undefined),
    decisoes, paraCorrigir, paraAcompanhar, aplicacoes, aplicacaoSelecionada: signal<string | undefined>(undefined),
    mostrarSeletor: () => aplicacoes().length >= 2, resumo: () => `${decisoes().length} decisões`,
    vazio: () => !decisoes().length && !paraCorrigir().length && !paraAcompanhar().length, carregando: signal(false), falhou: signal(false),
  };
  let el: HTMLElement;

  async function abrir() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'aguardando', component: AguardandoPage }, { path: 'entregas/:id', component: AguardandoPage }]), { provide: AguardandoService, useValue: servico }],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/aguardando');
    harness.detectChanges();
    el = harness.routeNativeElement as HTMLElement;
  }

  beforeEach(() => {
    servico.carregar.mockClear();
    decisoes.set([]); paraCorrigir.set([]); paraAcompanhar.set([]); aplicacoes.set([]);
  });

  it('carrega e passa a observar o tempo real ao abrir; para ao sair', async () => {
    await abrir();
    expect(servico.carregar).toHaveBeenCalled();
    expect(servico.observar).toHaveBeenCalled();
    TestBed.resetTestingModule();
    expect(servico.parar).toHaveBeenCalled();
  });

  it('caixa vazia mostra "Nada esperando por você" e nenhuma seção', async () => {
    await abrir();
    expect(el.textContent).toContain('Nada esperando por você');
    expect(el.querySelectorAll('h2')).toHaveLength(0);
  });

  it('cada seção com item tem um h2 e as linhas mostram título, referência, contexto, evidências, papel e há quanto tempo', async () => {
    decisoes.set([item('1')]);
    paraCorrigir.set([item('2', { secao: 'para-corrigir', tipo: 'corrigir-gate', titulo: 'Corrigir gate' })]);
    paraAcompanhar.set([item('3', { secao: 'para-acompanhar', tipo: 'excecao-vencendo', titulo: 'Exceção vencendo' })]);
    await abrir();

    expect([...el.querySelectorAll('h2')].map((h) => h.textContent?.trim())).toEqual(['Decisões', 'Para corrigir', 'Para acompanhar']);
    const linha = el.querySelector('[data-testid="item-aprovar-etapa-1"], [data-testid="aguardando-item"]') as HTMLElement;
    const texto = linha.textContent ?? '';
    for (const t of ['Aprovar QA 1', 'Entrega #12', 'Valuto · 3 Fatias', 'Gates verdes', '2 Exceções', 'Publicador', 'há 2 h']) expect(texto).toContain(t);
  });

  it('seção sem item não aparece', async () => {
    decisoes.set([item('1')]);
    await abrir();
    expect([...el.querySelectorAll('h2')].map((h) => h.textContent?.trim())).toEqual(['Decisões']);
  });

  it('o resumo fica numa região que anuncia a mudança (aria-live)', async () => {
    decisoes.set([item('1')]);
    await abrir();
    const resumo = el.querySelector('[data-testid="aguardando-resumo"]') as HTMLElement;
    expect(resumo.textContent).toContain('1 decisões');
    expect(resumo.getAttribute('aria-live')).toBe('polite');
  });

  it('seletor de Aplicação só com 2 ou mais Aplicações', async () => {
    decisoes.set([item('1')]);
    await abrir();
    expect(el.querySelector('[data-testid="filtro-aplicacao"]')).toBeNull();

    aplicacoes.set([{ id: 'a1', nome: 'Valuto' }, { id: 'a2', nome: 'Portal' }]);
    await abrir();
    el.querySelector<HTMLButtonElement>('[data-testid="filtro-aplicacao"]')!.click();
    TestBed.tick();
    el.querySelector<HTMLInputElement>('[data-testid="opcao-aplicacao"][value="a2"]')!.click();
    expect(servico.filtrarPorAplicacao).toHaveBeenCalledWith('a2');
  });

  it('no computador o item é um link para a tela da Entrega; o aviso e o status aparecem em texto', async () => {
    decisoes.set([item('1', { id: 'aprovar-etapa:e1:qa', aviso: 'Você abriu esta Entrega: aprovar é autoaprovação.' })]);
    await abrir();
    const link = el.querySelector('a[href="/entregas/e1"]') as HTMLAnchorElement;
    expect(link).not.toBeNull();
    expect(el.textContent).toContain('autoaprovação');
  });
});
