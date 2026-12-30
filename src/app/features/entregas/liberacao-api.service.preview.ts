import { Injectable } from '@angular/core';

/** Dados falsos do build `preview`: a mesma superfície do serviço real; o estado da Entrega de exemplo vem de `EntregasApiService` (preview). */
@Injectable({ providedIn: 'root' })
export class LiberacaoApiService {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real
  desligarFlag(_aplicacaoId: string, _codigoFatia: string, _motivo: string, _projetoId: string | null = null): Promise<void> {
    return Promise.resolve();
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real
  reaplicarFlag(_aplicacaoId: string, _codigoFatia: string): Promise<void> {
    return Promise.resolve();
  }
}
