import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Excecao } from '../excecoes.tipos';
import { ExcecoesListaComponent } from './excecoes-lista.component';

const HOJE = new Date(2026, 10, 28, 12, 0, 0);

const exc = (id: string, extra: Partial<Excecao> = {}): Excecao => ({
  id, aplicacaoId: 'a1', aplicacaoNome: 'Valuto', chaveDoTipo: 'k', achadoTitulo: 'SQL montado com interpolação', achadoFonte: 'Opengrep',
  achadoRegraId: 'csharp.sqli', achadoSeveridade: 'alta', tipo: 'falso-positivo', ambientes: ['qa', 'hml'], validaAte: '2027-01-20', motivo: 'm',
  estado: 'pendente', vencida: false, vencendo: false, origem: 'pedido', pedidaPorNome: 'Carla Mendes', pedidaEm: '2026-11-01T10:00:00Z', autoaprovacao: false, ...extra,
});

describe('[E2b] ExcecoesListaComponent', () => {
  let fixture: ComponentFixture<ExcecoesListaComponent>;
  let el: HTMLElement;
  const aberto = vi.fn<(id: string) => void>();
  const tentar = vi.fn<() => void>();

  function montar(entradas: Record<string, unknown> = {}) {
    fixture = TestBed.createComponent(ExcecoesListaComponent);
    for (const [k, v] of Object.entries({
      itens: [exc('x1')], grupo: 'pendentes', carregando: false, falhou: false, vazio: false, comFiltro: false, hoje: HOJE, ...entradas,
    })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.abrir.subscribe((id) => aberto(id));
    fixture.componentInstance.tentarDeNovo.subscribe(() => tentar());
    fixture.detectChanges();
    el = fixture.nativeElement;
  }
  const linhas = () => Array.from(el.querySelectorAll<HTMLElement>('[data-testid="excecao"]'));

  beforeEach(() => { aberto.mockClear(); tentar.mockClear(); });

  it('uma linha por Exceção: Achado, regra, Aplicação, severidade, Ambientes, validade e quem pediu', () => {
    montar();

    const t = linhas()[0].textContent!.replace(/\s+/g, ' ');
    expect(linhas()).toHaveLength(1);
    expect(t).toContain('SQL montado com interpolação');
    expect(t).toContain('Opengrep');
    expect(t).toContain('csharp.sqli');
    expect(t).toContain('Valuto');
    expect(t).toContain('Alta');
    expect(t).toContain('pedida até 20/01/2027');
    expect(t).toContain('Carla Mendes');
  });

  it('o estado tem ícone e texto, nunca só cor', () => {
    montar({ itens: [exc('x1'), exc('x2', { estado: 'ativa', vencida: true }), exc('x3', { estado: 'ativa', vencendo: true, validaAte: '2026-12-02' })] });

    const estados = linhas().map((l) => l.querySelector('[data-testid="estado"]')!);
    expect(estados.map((e) => e.textContent!.trim())).toEqual(['Aguardando aprovação', 'Vencida · bloqueia de novo', 'Vence em 4 dias']);
    for (const e of estados) expect(e.querySelector('ng-icon')).not.toBeNull();
  });

  it('os três Ambientes aparecem; o que a Exceção não cobre diz que continua bloqueando', () => {
    montar();

    const ambientes = Array.from(linhas()[0].querySelectorAll<HTMLElement>('[data-testid="ambiente"]'));
    expect(ambientes.map((a) => a.textContent!.trim())).toEqual(['QA', 'HML', 'PRD']);
    expect(ambientes.map((a) => a.getAttribute('title'))).toEqual(['QA: não bloqueia', 'HML: não bloqueia', 'PRD: continua bloqueando']);
  });

  it('clicar na linha abre a Exceção; a linha é um botão', () => {
    montar({ itens: [exc('x1'), exc('x2')] });

    expect(linhas()[1].tagName).toBe('BUTTON');
    linhas()[1].click();

    expect(aberto).toHaveBeenCalledWith('x2');
  });

  it('título e nomes vêm de terceiro: aparecem como texto, nunca como HTML', () => {
    montar({ itens: [exc('x1', { achadoTitulo: '<script>alert(1)</script><img src=x onerror=alert(2)>', pedidaPorNome: '<b>Eve</b>' })] });

    expect(el.querySelector('script, img, b')).toBeNull();
    expect(linhas()[0].textContent).toContain('<script>alert(1)</script>');
    expect(linhas()[0].textContent).toContain('<b>Eve</b>');
  });

  it('título longo é cortado com reticências e fica inteiro no title', () => {
    montar({ itens: [exc('x1', { achadoTitulo: 'a'.repeat(300) })] });

    const titulo = linhas()[0].querySelector<HTMLElement>('[data-testid="titulo"]')!;
    expect(titulo.className).toContain('tit');
    expect(titulo.getAttribute('title')).toBe('a'.repeat(300));
  });

  it('carregando, sem itens ainda: aviso de carregamento acessível', () => {
    montar({ itens: [], carregando: true });

    expect(el.querySelector('[role="status"]')!.textContent).toContain('Carregando');
    expect(linhas()).toHaveLength(0);
  });

  it('falha: erro com tentativa de novo, e não o vazio', () => {
    montar({ itens: [], falhou: true, vazio: false });

    expect(el.querySelector('[role="alert"]')!.textContent).toContain('Não foi possível carregar');
    el.querySelector<HTMLButtonElement>('[data-testid="tentar-de-novo"]')!.click();
    expect(tentar).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[data-testid="vazio"]')).toBeNull();
  });

  it('vazio diz qual aba está sem Exceção; com filtro, "com esses filtros"', () => {
    montar({ itens: [], vazio: true, grupo: 'vencidas' });
    expect(el.querySelector('[data-testid="vazio"]')!.textContent).toContain('Nenhuma exceção vencida');

    fixture.componentRef.setInput('comFiltro', true);
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="vazio"]')!.textContent).toContain('Nenhuma exceção com esses filtros');
    expect(el.querySelector('[data-testid="vazio"] ng-icon')).not.toBeNull();
  });
});
