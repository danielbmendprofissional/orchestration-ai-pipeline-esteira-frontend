import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { AplicacoesService } from '../../features/aplicacoes/aplicacoes.service';
import type { RotaData } from './rota-data';

/**
 * A1b: com o flag de `data.featurePapel` ligado, a rota só abre para quem a API disse `podeVer`
 * (`/aplicacoes/permissoes`); senão vai a `/sem-acesso`. Flag desligado: não consulta, vale a regra da A1.
 * O front só lê o booleano, nunca decide por papel.
 */
export const podeVerGuard: CanActivateFn = async (route) => {
  const flag = (route.data as RotaData).featurePapel;
  if (!flag || !inject(FeatureFlagsService).isEnabled(flag)) return true;
  const aplicacoes = inject(AplicacoesService);
  const router = inject(Router);
  return (await aplicacoes.podeVerAplicacoes()) || router.createUrlTree(['/sem-acesso']);
};
