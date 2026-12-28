import { Injector, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import type { RotaData } from './rota-data';

/**
 * A1b: com o flag de `data.featurePapel` ligado, a rota só abre para quem a API disse `podeVer`
 * (`/aplicacoes/permissoes`); senão vai a `/sem-acesso`. Flag desligado: não consulta, vale a regra da A1.
 * O front só lê o booleano, nunca decide por papel.
 */
export const podeVerGuard: CanActivateFn = async (route) => {
  const flag = (route.data as RotaData).featurePapel;
  if (!flag || !inject(FeatureFlagsService).isEnabled(flag)) return true;
  const injector = inject(Injector);
  const router = inject(Router);
  // Importado só quando a rota é aberta: o serviço de Aplicações não pesa no bundle inicial.
  const { AplicacoesService } = await import('../../features/aplicacoes/aplicacoes.service');
  const aplicacoes = injector.get(AplicacoesService);
  return (await aplicacoes.podeVerAplicacoes()) || router.createUrlTree(['/sem-acesso']);
};
