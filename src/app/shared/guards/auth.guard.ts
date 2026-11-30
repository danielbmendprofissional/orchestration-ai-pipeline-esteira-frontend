import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Sem usuário no signal (o `me` do boot não achou sessão), vai ao login com o destino da navegação.
 * Com o provedor de login indisponível, vai a `/indisponivel` (com o mesmo destino) em vez de ao login.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.usuario()) return true;
  if (auth.indisponivel()) {
    return inject(Router).createUrlTree(['/indisponivel'], { queryParams: { returnUrl: state.url } });
  }
  auth.entrar(state.url);
  return false;
};
