import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ExcecoesApiService } from './excecoes-api.service';
import { ExcecoesApiService as Preview, reiniciarExcecoesDoPreview } from './excecoes-api.service.preview';
import { reiniciarEntregasDoPreview } from '../entregas/entregas-api.service.preview';

describe('[E2b] ExcecoesApiService (Exceção em lote)', () => {
  const ordem = { ordenadoPor: 'Diretoria', motivo: 'Risco aceito até o próximo ciclo.', validaAte: '2026-12-20', ambientes: ['hml'] };

  it('POST na Etapa da Entrega com a ordem no corpo e o resultado do lote', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const api = TestBed.inject(ExcecoesApiService);
    const http = TestBed.inject(HttpTestingController);
    const resultado = api.aceitarEmLote('e 1', 'f1', 'hml', ordem);
    const req = http.expectOne('/api/v1/entregas/e%201/fluxos/f1/etapas/hml/excecoes-em-lote');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(ordem);
    req.flush({ criadas: 2, jaCobertas: 1, etapaLiberada: true });
    expect(await resultado).toEqual({ criadas: 2, jaCobertas: 1, etapaLiberada: true });
    http.verify();
  });

  it('preview: o lote libera a Etapa bloqueada de exemplo', async () => {
    reiniciarExcecoesDoPreview();
    reiniciarEntregasDoPreview();
    const { ENTREGA_BLOQUEADA_DO_PREVIEW, FLUXO_BLOQUEADO_DO_PREVIEW } = await import('../entregas/analises-api.service.preview');
    const { EntregasApiService } = await import('../entregas/entregas-api.service.preview');
    const r = await new Preview().aceitarEmLote(ENTREGA_BLOQUEADA_DO_PREVIEW, FLUXO_BLOQUEADO_DO_PREVIEW, 'hml', ordem);
    expect(r.etapaLiberada).toBe(true);
    const entrega = await new EntregasApiService().obter(ENTREGA_BLOQUEADA_DO_PREVIEW);
    expect(entrega.fluxos[0].etapas.find((x) => x.etapa === 'hml')?.estado).toBe('aguardando-aprovacao');
  });
});
