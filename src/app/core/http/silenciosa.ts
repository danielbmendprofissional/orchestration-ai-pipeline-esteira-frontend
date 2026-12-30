import { HttpContext, HttpContextToken } from '@angular/common/http';

/** Leitura de apoio, em segundo plano: não liga o carregando global nem abre toast se falhar. */
export const SILENCIOSA = new HttpContextToken<boolean>(() => false);

export const emSilencio = (): HttpContext => new HttpContext().set(SILENCIOSA, true);
