import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ItemDaCaixa } from '../aguardando.tipos';
import { FolhaDeDecisaoComponent, type PedidoDeDecisao } from './folha-de-decisao.component';

const item = (extra: Partial<ItemDaCaixa> = {}): ItemDaCaixa => ({
  id: 'aprovar-etapa:e1:qa', secao: 'decisoes', tipo: 'aprovar-etapa', titulo: 'Aprovar QA', referencia: 'Entrega #12', contexto: 'Valuto · 3 Fatias',
  evidencias: ['Gates verdes', '1 Exceção ativa'], aplicacao: { id: 'a1', nome: 'Valuto' }, papel: 'Publicador', haMinutos: 125, link: '/aguardando#item=x',
  acoes: ['aprovar', 'reprovar'], ...extra,
});

describe('[E3b] FolhaDeDecisaoComponent', () => {
  let fixture: ComponentFixture<FolhaDeDecisaoComponent>;
  let decisoes: PedidoDeDecisao[];
  let fechou: ReturnType<typeof vi.fn<() => void>>;

  async function montar(entradas: { item?: ItemDaCaixa; enviando?: boolean; erro?: string | null } = {}) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(FolhaDeDecisaoComponent);
    const valores = { item: item(), enviando: false, erro: null, ...entradas };
    for (const [k, v] of Object.entries(valores)) fixture.componentRef.setInput(k, v);
    decisoes = [];
    fechou = vi.fn<() => void>();
    fixture.componentInstance.decidir.subscribe((d) => decisoes.push(d));
    fixture.componentInstance.fechar.subscribe(() => fechou());
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const dialogo = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
  const botao = (id: string) => document.querySelector<HTMLButtonElement>(`[data-testid="folha-${id}"]`)!;
  const motivo = () => document.querySelector<HTMLTextAreaElement>('[data-testid="folha-motivo"]');
  const digitar = async (texto: string) => {
    const campo = motivo()!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
  };

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('é um dialog modal com nome e a evidência na frente', async () => {
    await montar();
    expect(dialogo().getAttribute('aria-labelledby')).toBeTruthy();
    const texto = dialogo().textContent!;
    expect(texto).toContain('Aprovar QA');
    expect(texto).toContain('Gates verdes');
    expect(texto).toContain('1 Exceção ativa');
    expect(texto).toContain('Entrega #12');
  });

  it('Reprovar fica à esquerda e a ação à direita, ambos botões grandes', async () => {
    await montar();
    const botoes = Array.from(dialogo().querySelectorAll<HTMLButtonElement>('[data-testid="folha-reprovar"], [data-testid="folha-aprovar"]'));
    expect(botoes.map((b) => b.dataset['testid'])).toEqual(['folha-reprovar', 'folha-aprovar']);
    expect(botoes.every((b) => b.className.includes('h-12'))).toBe(true);
  });

  it('a ação de cada tipo tem o rótulo do tipo: Confirmar produção, Liberar', async () => {
    await montar({ item: item({ tipo: 'confirmar-producao', acoes: ['confirmar'] }) });
    expect(botao('confirmar').textContent).toContain('Confirmar produção');
    expect(botao('reprovar')).toBeNull();
    await montar({ item: item({ tipo: 'liberar-fatias', acoes: ['liberar'] }) });
    expect(botao('liberar').textContent).toContain('Liberar');
  });

  it('aprovar sem aviso emite direto, sem exigir motivo', async () => {
    await montar();
    botao('aprovar').click();
    expect(decisoes).toEqual([{ acao: 'aprovar', motivo: '' }]);
  });

  it('reprovar exige motivo de 10 caracteres', async () => {
    await montar();
    expect(botao('reprovar').disabled).toBe(true);
    await digitar('curto');
    expect(botao('reprovar').disabled).toBe(true);
    await digitar('falta o teste do fechamento');
    botao('reprovar').click();
    expect(decisoes).toEqual([{ acao: 'reprovar', motivo: 'falta o teste do fechamento' }]);
  });

  it('autoaprovação do MOR mostra o aviso e só deixa aprovar com motivo', async () => {
    await montar({ item: item({ aviso: 'Você abriu esta Entrega; aprovar vira autoaprovação.' }) });
    expect(dialogo().textContent).toContain('aprovar vira autoaprovação');
    expect(botao('aprovar').disabled).toBe(true);
    await digitar('abri e só eu posso decidir hoje');
    botao('aprovar').click();
    expect(decisoes).toEqual([{ acao: 'aprovar', motivo: 'abri e só eu posso decidir hoje' }]);
  });

  it('mostra o erro da decisão em role=alert e trava os botões enquanto envia', async () => {
    await montar({ erro: 'Sem permissão.', enviando: true });
    expect(dialogo().querySelector('[role="alert"]')!.textContent).toContain('Sem permissão.');
    expect(botao('aprovar').disabled).toBe(true);
  });

  it('Esc fecha a folha (o foco volta a quem abriu pelo diálogo)', async () => {
    await montar();
    dialogo().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fechou).toHaveBeenCalled();
  });
});
