import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { errosDaResposta } from '../../core/http/erro-api';
import { EntregasApiService } from './entregas-api.service';
import { EntregasService } from './entregas.service';

export const FLAG_ORQUESTRACAO = 'E4c';
const GENERICO = 'Não foi possível concluir a ação. Tente de novo.';
/** Estado mudado por outra pessoa ou pelo bot: a tela recarrega e mostra o estado real. */
const CODES_DE_ESTADO_VELHO = ['fluxo.nao-esta-na-fila', 'etapa.reexecucao-invalida'];

/**
 * Substituir (Fluxo em fila) e Reexecutar (Etapa que falhou) na tela da Entrega (E4c), atrás de `Features:E4c`
 * (ausente = desligado: nada é enviado). Quem pode o quê vem de `permissoes`; aqui só se envia uma vez por vez,
 * mostra a mensagem da API e recarrega a Entrega.
 */
@Injectable({ providedIn: 'root' })
export class OrquestracaoDaEntregaService {
  private readonly flags = inject(FeatureFlagsService);
  private readonly injector = inject(Injector);

  readonly habilitado = computed(() => this.flags.isEnabled(FLAG_ORQUESTRACAO));

  private readonly enviando$ = signal(false);
  private readonly erro$ = signal<string | null>(null);

  readonly enviando = this.enviando$.asReadonly();
  /** Mensagem da API do último erro (ou texto genérico); `null` sem erro. */
  readonly erro = this.erro$.asReadonly();

  limparErro(): void {
    this.erro$.set(null);
  }

  /** `true` = Fluxo da fila tomou o hml (a gaveta fecha e a Entrega recarrega). */
  substituir(entregaId: string, fluxoId: string, motivo: string): Promise<boolean> {
    return this.enviar(() => this.injector.get(EntregasApiService).substituir(entregaId, fluxoId, motivo));
  }

  /** `reconstruir` falso deixa a API decidir entre reaproveitar e reconstruir a imagem. */
  reexecutar(entregaId: string, fluxoId: string, etapa: string, reconstruir: boolean): Promise<boolean> {
    return this.enviar(() => this.injector.get(EntregasApiService).reexecutar(entregaId, fluxoId, etapa, reconstruir));
  }

  private async enviar(chamada: () => Promise<unknown>): Promise<boolean> {
    if (!this.habilitado() || this.enviando$()) return false;
    this.enviando$.set(true);
    this.erro$.set(null);
    try {
      await chamada();
      await this.injector.get(EntregasService).recarregar();
      return true;
    } catch (erro) {
      const primeiro = errosDaResposta(erro)[0];
      this.erro$.set(primeiro?.message || GENERICO);
      if (primeiro && CODES_DE_ESTADO_VELHO.includes(primeiro.code)) await this.injector.get(EntregasService).recarregar();
      return false;
    } finally {
      this.enviando$.set(false);
    }
  }
}
