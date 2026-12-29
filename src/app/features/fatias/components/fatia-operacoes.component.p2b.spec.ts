import { TestBed } from '@angular/core/testing';
import type { AcoesDaLinha } from '../fatias.service';
import type { FatiaDoPainel } from '../fatias.tipos';
import { FatiaOperacoesComponent } from './fatia-operacoes.component';

const fatia: FatiaDoPainel = {
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo: 'P2b', titulo: 'Título', estado: 'em-revisao', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'alto', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
};
const bloqueada = { pode: false, motivo: 'decisao-em-andamento' };
const acoes: AcoesDaLinha = { abrirReview: bloqueada, aprovar: bloqueada, reprovar: bloqueada, reabrir: bloqueada, review: { estado: 'nenhum', link: null }, decisao: 'falhou' };

describe('[P2b] FatiaOperacoesComponent: decisão falhou', () => {
  it('diz "falhou — reexecutar na gaveta"', () => {
    const fixture = TestBed.createComponent(FatiaOperacoesComponent);
    fixture.componentRef.setInput('fatia', fatia);
    fixture.componentRef.setInput('acoes', acoes);
    fixture.detectChanges();

    const estado = fixture.nativeElement.querySelector('[data-testid="decisao-estado"]') as HTMLElement;
    expect(estado.textContent).toContain('falhou — reexecutar na gaveta');
  });
});
