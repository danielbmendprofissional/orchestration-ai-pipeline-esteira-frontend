import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { errosDaResposta } from '../../core/http/erro-api';
import { EntregasApiService } from './entregas-api.service';
import { EntregasService } from './entregas.service';
import type { PedidoDeCancelamentoDeEntrega, PedidoDeCancelamentoDeFluxo, PedidoDeRollback } from './entregas.tipos';

export const FLAG_REVERSAO = 'E6';
const GENERICO = 'Não foi possível concluir a ação. Tente de novo.';
/** Estado mudado por outra pessoa ou pelo bot: a tela recarrega e mostra o estado real (além da mensagem). */
const CODES_DE_ESTADO_VELHO = ['cancelamento.fluxo-invalido', 'rollback.fluxo-invalido', 'rollback.ja-em-rollback', 'rollback.reexecucao-invalida'];

/**
 * Cancelar (Fluxo e Entrega), Rollback, Voltar a Entrega e Reexecutar o rollback (E6), atrás de `Features:E6` (ausente =
 * desligado: nada é enviado). Quem pode o quê vem de `permissoes`; aqui só se envia uma vez por vez, mostra a mensagem
 * de domínio da API (sem estado intermediário: a Entrega só muda quando a API aceita e a tela recarrega) e recarrega.
 */
@Injectable({ providedIn: 'root' })
export class ReversaoDaEntregaService {
  private readonly flags = inject(FeatureFlagsService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  readonly habilitado = computed(() => this.flags.isEnabled(FLAG_REVERSAO));
  /** Só para mostrar o campo "seguir mesmo assim"; quem recusa o `ignorarContract` de quem não é MOR é a API (403). */
  readonly ehMor = computed(() => this.auth.usuario()?.perfis.includes('mor') ?? false);

  private readonly enviando$ = signal(false);
  private readonly erro$ = signal<string | null>(null);
  private readonly codigo$ = signal<string | null>(null);

  readonly enviando = this.enviando$.asReadonly();
  /** Mensagem da API do último erro (ou texto genérico); `null` sem erro. */
  readonly erro = this.erro$.asReadonly();
  /** `code` do último erro (ex.: `rollback.contract-aplicado`), para a gaveta decidir o que mostrar. */
  readonly codigoDoErro = this.codigo$.asReadonly();

  limparErro(): void {
    this.erro$.set(null);
    this.codigo$.set(null);
  }

  cancelarFluxo(entregaId: string, fluxoId: string, pedido: PedidoDeCancelamentoDeFluxo): Promise<boolean> {
    return this.enviar(() => this.injector.get(EntregasApiService).cancelarFluxo(entregaId, fluxoId, pedido));
  }

  cancelarEntrega(entregaId: string, pedido: PedidoDeCancelamentoDeEntrega): Promise<boolean> {
    return this.enviar(() => this.injector.get(EntregasApiService).cancelarEntrega(entregaId, pedido));
  }

  reverter(entregaId: string, fluxoId: string, pedido: PedidoDeRollback): Promise<boolean> {
    return this.enviar(() => this.injector.get(EntregasApiService).pedirRollback(entregaId, fluxoId, pedido));
  }

  voltarEntrega(entregaId: string, pedido: PedidoDeRollback): Promise<boolean> {
    return this.enviar(() => this.injector.get(EntregasApiService).voltarEntrega(entregaId, pedido));
  }

  reexecutarRollback(entregaId: string, fluxoId: string): Promise<boolean> {
    return this.enviar(() => this.injector.get(EntregasApiService).reexecutarRollback(entregaId, fluxoId));
  }

  private async enviar(chamada: () => Promise<unknown>): Promise<boolean> {
    if (!this.habilitado() || this.enviando$()) return false;
    this.enviando$.set(true);
    this.limparErro();
    try {
      await chamada();
      await this.injector.get(EntregasService).recarregar();
      return true;
    } catch (erro) {
      const primeiro = errosDaResposta(erro)[0];
      this.erro$.set(primeiro?.message || GENERICO);
      this.codigo$.set(primeiro?.code ?? null);
      if (primeiro && CODES_DE_ESTADO_VELHO.includes(primeiro.code)) await this.injector.get(EntregasService).recarregar();
      return false;
    } finally {
      this.enviando$.set(false);
    }
  }
}
