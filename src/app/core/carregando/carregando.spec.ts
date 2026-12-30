import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ATRASO_DO_CARREGANDO_MS, CarregandoComponent } from './carregando.component';
import { carregandoInterceptor } from './carregando.interceptor';
import { CarregandoService } from './carregando.service';

describe('Carregando global', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([carregandoInterceptor])),
        provideHttpClientTesting(),
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  function montar() {
    const fixture = TestBed.createComponent(CarregandoComponent);
    fixture.detectChanges();
    const passar = (ms: number) => {
      TestBed.tick();
      vi.advanceTimersByTime(ms);
      fixture.detectChanges();
    };
    const bolinha = () => (fixture.nativeElement as HTMLElement).querySelector('[role="status"]');
    return {
      passar,
      bolinha,
      http: TestBed.inject(HttpClient),
      api: TestBed.inject(HttpTestingController),
    };
  }

  it('aparece só quando a chamada demora e some quando ela responde', () => {
    const { passar, bolinha, http, api } = montar();

    http.get('/api/v1/fatias').subscribe();
    passar(ATRASO_DO_CARREGANDO_MS - 1);
    expect(bolinha()).toBeNull();

    passar(1);
    expect(bolinha()).not.toBeNull();

    api.expectOne('/api/v1/fatias').flush([]);
    passar(0);
    expect(bolinha()).toBeNull();
  });

  it('com duas chamadas, só some quando as duas terminam, mesmo com erro', () => {
    const { passar, bolinha, http, api } = montar();

    http.get('/api/v1/a').subscribe();
    http.get('/api/v1/b').subscribe({ error: () => undefined });
    passar(ATRASO_DO_CARREGANDO_MS);
    api.expectOne('/api/v1/a').flush({});
    passar(0);
    expect(bolinha()).not.toBeNull();

    api.expectOne('/api/v1/b').flush({}, { status: 500, statusText: 'erro' });
    passar(0);
    expect(bolinha()).toBeNull();
  });

  it('chamada cancelada também desliga', () => {
    const { http } = montar();

    const assinatura = http.get('/api/v1/a').subscribe();
    expect(TestBed.inject(CarregandoService).ocupado()).toBe(true);
    assinatura.unsubscribe();
    expect(TestBed.inject(CarregandoService).ocupado()).toBe(false);
  });

  it('arquivo que não é da API não liga o indicador', () => {
    const { http } = montar();

    http.get('/config.json').subscribe();
    expect(TestBed.inject(CarregandoService).ocupado()).toBe(false);
  });
});
