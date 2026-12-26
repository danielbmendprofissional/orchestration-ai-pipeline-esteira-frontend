import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** Flags que o build `preview` liga por cima do `features.json` servido, para o cenário da fatia aparecer sem mexer no arquivo de produção. */
export const FLAGS_LIGADAS_NO_PREVIEW: readonly string[] = ['E1b', 'E1c', 'E3b', 'E3c', 'E7b', 'E8', 'E8b', 'X2', 'X4'];

/**
 * Feature flags do build `preview` (ADR-0022): mesma superfície de `feature-flags.service.ts` (conferida em
 * `feature-flags.service.preview.spec.ts`). Lê o `features.json` como o serviço real e liga as de `FLAGS_LIGADAS_NO_PREVIEW`
 * (E7b: aba Aguardando liberação do Painel; E1c e a E1b: lista de Entregas, `/entregas`). O `features.json` de produção não muda.
 */
@Injectable({ providedIn: 'root' })
export class FeatureFlagsService {
  private readonly http = inject(HttpClient);
  private readonly ligados = signal<ReadonlySet<string>>(new Set(FLAGS_LIGADAS_NO_PREVIEW));

  async carregar(): Promise<void> {
    let lidos: string[] = [];
    try {
      const corpo = await firstValueFrom(this.http.get<unknown>('/features.json'));
      if (typeof corpo === 'object' && corpo !== null && !Array.isArray(corpo)) {
        lidos = Object.entries(corpo).filter(([, valor]) => valor === true).map(([codigo]) => codigo);
      }
    } catch {
      // sem arquivo: só as flags do preview
    }
    this.ligados.set(new Set([...lidos, ...FLAGS_LIGADAS_NO_PREVIEW]));
  }

  isEnabled(codigo: string): boolean {
    return this.ligados().has(codigo);
  }
}
