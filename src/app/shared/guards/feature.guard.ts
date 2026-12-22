import { inject } from '@angular/core';
import { CanMatchFn } from '@angular/router';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import type { RotaData } from './rota-data';

/**
 * `canMatch`, e não `canActivate`: com o flag desligado a rota nem casa, e a URL cai no `**` (Não encontrado),
 * como se a tela não existisse (critério 17 da A1).
 */
export const featureGuard: CanMatchFn = (route) => {
  const { feature, requer } = (route.data ?? {}) as RotaData;
  const exigidas = [feature, requer].filter((c) => c !== undefined);
  if (!exigidas.length) return true;
  const flags = inject(FeatureFlagsService);
  return exigidas.every((c) => flags.isEnabled(c));
};
