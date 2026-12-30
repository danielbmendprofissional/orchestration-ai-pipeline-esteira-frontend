import { ApplicationConfig, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
// Pelo arquivo, e não pelo índice: o índice traria o tailwind-merge para o bundle inicial.
import { provideSpartanHlm } from './shared/ui/utils/src/lib/provide-spartan-hlm';
import { routes } from './app.routes';
import { carregarFeatures, iniciarApp } from './core/boot';
import { carregandoInterceptor } from './core/carregando/carregando.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';
import { sessaoInterceptor } from './core/http/sessao.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // carregando por fora de todos (a repetição após o refresh conta como uma só); sessaoInterceptor antes, errorInterceptor por dentro: o 401 passa pela sessão antes do toast.
    provideHttpClient(withFetch(), withInterceptors([carregandoInterceptor, sessaoInterceptor, errorInterceptor])),
    // Config e sessão, nessa ordem, antes de qualquer rota (ver core/boot.ts).
    provideAppInitializer(iniciarApp),
    // Flags em runtime (`/features.json`); ausente = desligado.
    provideAppInitializer(carregarFeatures),
    provideRouter(routes),
    provideSpartanHlm(),
  ],
};
