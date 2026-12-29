import { TestBed } from '@angular/core/testing';
import type { AcoesDaLinha } from '../fatias.service';
import type { FatiaDoPainel } from '../fatias.tipos';
import { FatiaOperacoesComponent } from './fatia-operacoes.component';

const fatia = (codigo: string): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo: `Título ${codigo}`, estado: 'em-revisao', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'alto', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
});
const livre = { pode: true, motivo: null };
const acoes: AcoesDaLinha = { abrirReview: livre, aprovar: livre, reprovar: livre, reabrir: livre, review: { estado: 'nenhum', link: null }, decisao: 'nenhuma' };

describe('[P2] FatiaOperacoesComponent: decisão na gaveta', () => {
  function montar(mapa: AcoesDaLinha | null) {
    const fixture = TestBed.createComponent(FatiaOperacoesComponent);
    fixture.componentRef.setInput('fatia', fatia('P2'));
    fixture.componentRef.setInput('acoes', mapa);
    const pedidos: string[] = [];
    fixture.componentInstance.decidir.subscribe((p) => pedidos.push(`${p.tipo}:${p.fatia.codigo}`));
    fixture.detectChanges();
    return { raiz: fixture.nativeElement as HTMLElement, pedidos };
  }

  it('sem ações (flag desligada) não há botão', () => {
    expect(montar(null).raiz.querySelectorAll('button')).toHaveLength(0);
  });

  it('com ações, os três botões pedem a decisão daquela Fatia', () => {
    const { raiz, pedidos } = montar(acoes);
    expect(raiz.querySelectorAll('button[data-testid^="acao-"]')).toHaveLength(3);
    for (const id of ['acao-aprovar', 'acao-reprovar', 'acao-abrir-review']) raiz.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)!.click();
    expect(pedidos).toEqual(['aprovar:P2', 'reprovar:P2', 'abrirReview:P2']);
  });
});
