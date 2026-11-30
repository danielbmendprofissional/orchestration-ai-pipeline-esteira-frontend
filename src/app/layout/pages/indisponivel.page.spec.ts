import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { IndisponivelPage } from './indisponivel.page';

describe('[B4] IndisponivelPage', () => {
  const usuario = signal<unknown>(null);
  const indisponivel = signal(true);
  let carregar: ReturnType<typeof vi.fn>;
  let navigateByUrl: ReturnType<typeof vi.fn>;

  const montar = async (returnUrl?: string) => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { usuario, indisponivel, carregar } },
        { provide: Router, useValue: { navigateByUrl } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(returnUrl ? { returnUrl } : {}) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(IndisponivelPage);
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    const botao = () => raiz.querySelector('button') as HTMLButtonElement;
    return { fixture, raiz, botao };
  };

  beforeEach(() => {
    usuario.set(null);
    indisponivel.set(true);
    carregar = vi.fn(async () => undefined);
    navigateByUrl = vi.fn(async () => true);
  });

  it('mostra o aviso e o botão Tentar de novo', async () => {
    const { raiz, botao } = await montar();
    expect(raiz.textContent).toContain('O serviço de login está indisponível. Tente de novo em instantes.');
    expect(botao().textContent).toContain('Tentar de novo');
    expect(raiz.querySelector('[role="status"], [role="alert"], [aria-live]')).not.toBeNull();
  });

  it('sessão de volta: navega ao returnUrl seguro', async () => {
    carregar = vi.fn(async () => usuario.set({ usuario: 'dev' }));
    const { fixture, botao } = await montar('/fatias');
    botao().click();
    await fixture.whenStable();
    expect(carregar).toHaveBeenCalledTimes(1);
    expect(navigateByUrl).toHaveBeenCalledWith('/fatias');
  });

  it('returnUrl inseguro ou ausente vai para /', async () => {
    carregar = vi.fn(async () => usuario.set({ usuario: 'dev' }));
    const { fixture, botao } = await montar('/%2f%2fevil.com');
    botao().click();
    await fixture.whenStable();
    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('provedor ainda fora: fica na página e reabilita o botão', async () => {
    const { fixture, raiz, botao } = await montar('/fatias');
    botao().click();
    await fixture.whenStable();
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(botao().disabled).toBe(false);
    expect(raiz.textContent).toContain('ainda está indisponível');
  });

  it('401 (sem usuário e sem indisponível): não navega', async () => {
    carregar = vi.fn(async () => indisponivel.set(false));
    const { fixture, botao } = await montar('/fatias');
    botao().click();
    await fixture.whenStable();
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('desabilita o botão durante a tentativa e não dispara segunda', async () => {
    let termina!: () => void;
    carregar = vi.fn(() => new Promise<void>((r) => (termina = r)));
    const { fixture, botao } = await montar();
    botao().click();
    fixture.detectChanges();
    expect(botao().disabled).toBe(true);
    botao().click();
    expect(carregar).toHaveBeenCalledTimes(1);
    termina();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
    expect(botao().disabled).toBe(false);
  });
});
