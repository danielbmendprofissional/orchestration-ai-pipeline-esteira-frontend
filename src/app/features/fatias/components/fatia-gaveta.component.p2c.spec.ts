import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { AcaoDaFatia, FatiaDoPainel, Gaveta } from '../fatias.tipos';
import { FatiaGavetaComponent } from './fatia-gaveta.component';

const fatia: FatiaDoPainel = {
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo: 'P2c', titulo: 'Reabrir', estado: 'em-revisao', progresso: null,
  emCorrecao: true, formatoAnterior: false, risco: 'alto', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
};
const acaoReabrir: AcaoDaFatia = {
  id: 'r1', tipo: 'reabrir', estado: 'pedida', repositorio: 'api', mrIid: 7, pedidaPor: 'Ana', pedidaEm: '2026-11-23T10:00:00Z',
  atualizadaEm: '2026-11-23T10:00:00Z', codigoErro: null, comentario: null, podeReexecutar: { pode: false, motivo: 'nao-falhou' },
};
const gaveta = (acoesPedidas: AcaoDaFatia[] = []): Gaveta => ({
  aplicacaoId: 'a1', codigo: 'P2c', titulo: 'Reabrir', estado: 'em-revisao', progresso: null, emCorrecao: true, formatoAnterior: false,
  spec: { disponivel: true, caminho: 'specs/p2c.md', link: null, risco: 'alto', formatoAnterior: false },
  mae: null, filhas: [], repositorios: [], tasks: [], acoesPedidas,
});

describe('[P2c] FatiaGavetaComponent: Reabrir MR', () => {
  let fixture: ComponentFixture<FatiaGavetaComponent>;
  let pedidos: number;

  async function montar(entradas: Record<string, unknown> = {}, g = gaveta()) {
    fixture = TestBed.createComponent(FatiaGavetaComponent);
    fixture.componentRef.setInput('aberta', true);
    fixture.componentRef.setInput('fatia', fatia);
    fixture.componentRef.setInput('gaveta', g);
    fixture.componentRef.setInput('acoesLigadas', true);
    fixture.componentRef.setInput('permissaoReabrir', { pode: true, motivo: null });
    for (const [nome, valor] of Object.entries(entradas)) fixture.componentRef.setInput(nome, valor);
    pedidos = 0;
    fixture.componentInstance.reabrirMr.subscribe(() => pedidos++);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const botao = () => document.querySelector<HTMLButtonElement>('[data-testid="gaveta-reabrir"]');

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('com permissão: botão Reabrir MR habilitado, e o clique emite o pedido', async () => {
    await montar();
    expect(botao()!.textContent).toContain('Reabrir MR');
    expect(botao()!.disabled).toBe(false);
    botao()!.click();
    expect(pedidos).toBe(1);
  });

  it('sem permissão: desativado, com o motivo no title, e não emite', async () => {
    await montar({ permissaoReabrir: { pode: false, motivo: 'papel' } });
    expect(botao()!.disabled).toBe(true);
    expect(botao()!.title).toBe('Seu papel não permite esta ação.');
    botao()!.click();
    expect(pedidos).toBe(0);
  });

  it('sem MR fechada: o title traz o motivo', async () => {
    await montar({ permissaoReabrir: { pode: false, motivo: 'sem-mr-fechada' } });
    expect(botao()!.title).toBe('A Fatia não tem merge request fechada para reabrir.');
  });

  it('sem oferta (Fatia fora de correção, nulo): nenhum botão', async () => {
    await montar({ permissaoReabrir: null });
    expect(botao()).toBeNull();
  });

  it('flag desligada: nenhum botão', async () => {
    await montar({ acoesLigadas: false });
    expect(botao()).toBeNull();
  });

  it('Ação reabrir no histórico: rótulo "Reabrir MR" e estado em andamento', async () => {
    await montar({}, gaveta([acaoReabrir]));
    const linha = document.querySelector('[data-testid="gaveta-acao"]')!;
    expect(linha.textContent).toContain('Reabrir MR');
    expect(linha.textContent).toContain('pedida');
  });
});
