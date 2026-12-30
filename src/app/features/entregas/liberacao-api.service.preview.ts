import { Injectable } from '@angular/core';
import type { components } from '../../core/api/esteira-api';

export type FlagsDaFatia = components['schemas']['FlagsDaFatiaDto'];

/** Dados falsos do build `preview`: a mesma superfície do serviço real; o estado da Entrega de exemplo vem de `EntregasApiService` (preview). */
@Injectable({ providedIn: 'root' })
export class LiberacaoApiService {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real
  obterFlags(_aplicacaoId: string, _codigoFatia: string): Promise<FlagsDaFatia> {
    return Promise.resolve({
      podeDesligar: true,
      projetos: [
        { projetoId: 'preview-api', nome: 'contracts-api', stack: 'api', ligado: true },
        { projetoId: 'preview-front', nome: 'contracts-web', stack: 'front', ligado: true },
      ],
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real
  desligarFlag(_aplicacaoId: string, _codigoFatia: string, _motivo: string, _projetoId: string | null = null): Promise<void> {
    return Promise.resolve();
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real
  reaplicarFlag(_aplicacaoId: string, _codigoFatia: string): Promise<void> {
    return Promise.resolve();
  }
}
