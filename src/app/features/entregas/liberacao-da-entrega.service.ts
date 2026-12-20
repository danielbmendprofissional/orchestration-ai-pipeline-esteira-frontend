import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { errosDaResposta } from '../../core/http/erro-api';
import { fatiasMarcaveis } from './entregas.apresentacao';
import { EntregasApiService } from './entregas-api.service';
import { EntregasService } from './entregas.service';
import type { Entrega } from './entregas.tipos';
import { LiberacaoApiService } from './liberacao-api.service';

export const FLAG_LIBERACAO = 'E7c';
const GENERICO = 'Não foi possível concluir a ação. Tente de novo.';
/** Estado mudado por outra pessoa ou pelo bot: a tela recarrega para mostrar o estado real (a gaveta segue aberta com a mensagem). */
const CODES_DE_ESTADO_VELHO = ['liberacao.ja-decidida', 'liberacao.entrega-nao-publicada', 'liberacao.reexecucao-invalida', 'flag.nao-esta-ligada'];

/**
 * Liberar, Reexecutar, Desligar e Reaplicar na tela da Entrega (E7c), atrás de `Features:E7c` (ausente = desligado: nada é
 * enviado). A tela não decide papel nem trava (vêm de `permissoes` e da API); aqui só se guarda a seleção, envia uma vez por
 * vez, mostra a mensagem da API sem fechar a gaveta e recarrega a Entrega ao sucesso.
 */
@Injectable({ providedIn: 'root' })
export class LiberacaoDaEntregaService {
  private readonly flags = inject(FeatureFlagsService);
  private readonly injector = inject(Injector);

  readonly habilitado = computed(() => this.flags.isEnabled(FLAG_LIBERACAO));

  private readonly selecao$ = signal<string[]>([]);
  private readonly enviando$ = signal(false);
  private readonly erro$ = signal<string | null>(null);

  /** Códigos das Fatias marcadas, na ordem em que foram marcadas. */
  readonly selecao = this.selecao$.asReadonly();
  readonly enviando = this.enviando$.asReadonly();
  /** Mensagem da API do último erro (ou texto genérico); `null` sem erro. */
  readonly erro = this.erro$.asReadonly();

  alternar(codigo: string): void {
    this.selecao$.update((s) => (s.includes(codigo) ? s.filter((c) => c !== codigo) : [...s, codigo]));
  }

  /** Marca todas as marcáveis; a ordem API → front é da API. */
  selecionarTodas(entrega: Entrega): void {
    this.selecao$.set(fatiasMarcaveis(entrega));
  }

  limpar(): void {
    this.selecao$.set([]);
  }

  limparErro(): void {
    this.erro$.set(null);
  }

  /** Lista vazia conclui sem liberar nada. `true` = aceita (202): a seleção limpa e a Entrega recarrega. */
  async liberar(entregaId: string, fatias: string[], motivo: string | null): Promise<boolean> {
    const ok = await this.enviar(() => this.injector.get(EntregasApiService).liberar(entregaId, fatias, motivo));
    if (ok) this.limpar();
    return ok;
  }

  reexecutar(entregaId: string, codigoFatia: string): Promise<boolean> {
    return this.enviar(() => this.injector.get(EntregasApiService).reexecutarLiberacao(entregaId, codigoFatia));
  }

  desligar(aplicacaoId: string, codigoFatia: string, motivo: string): Promise<boolean> {
    return this.enviar(() => this.injector.get(LiberacaoApiService).desligarFlag(aplicacaoId, codigoFatia, motivo));
  }

  reaplicar(aplicacaoId: string, codigoFatia: string): Promise<boolean> {
    return this.enviar(() => this.injector.get(LiberacaoApiService).reaplicarFlag(aplicacaoId, codigoFatia));
  }

  private async enviar(chamada: () => Promise<unknown>): Promise<boolean> {
    if (!this.habilitado() || this.enviando$()) return false;
    this.enviando$.set(true);
    this.erro$.set(null);
    try {
      try {
        await chamada();
      } catch (erro) {
        const primeiro = errosDaResposta(erro)[0];
        this.erro$.set(primeiro?.message || GENERICO);
        if (primeiro && CODES_DE_ESTADO_VELHO.includes(primeiro.code)) await this.recarregarSemFalhar();
        return false;
      }
      // Ação aceita: falha só na recarga não a desfaz (o usuário não deve reenviar); o tempo real/próxima leitura alcança o estado.
      await this.recarregarSemFalhar();
      return true;
    } finally {
      this.enviando$.set(false);
    }
  }

  private async recarregarSemFalhar(): Promise<void> {
    try {
      await this.injector.get(EntregasService).recarregar();
    } catch {
      // ignorado de propósito: ver `enviar`
    }
  }
}
