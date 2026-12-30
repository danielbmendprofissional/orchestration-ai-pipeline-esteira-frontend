import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { defer, finalize } from 'rxjs';
import { ehDaApi } from '../http/erro-api';
import { SILENCIOSA } from '../http/silenciosa';
import { CarregandoService } from './carregando.service';

/** Liga o indicador enquanto uma chamada à API está no ar, com sucesso, erro ou cancelamento. */
export const carregandoInterceptor: HttpInterceptorFn = (req, next) => {
  if (!ehDaApi(req.url) || req.context.get(SILENCIOSA)) return next(req);
  const carregando = inject(CarregandoService);
  return defer(() => {
    carregando.comecar();
    return next(req).pipe(finalize(() => carregando.terminar()));
  });
};
