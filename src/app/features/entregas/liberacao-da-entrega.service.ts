import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { errosDaResposta } from '../../core/http/erro-api';
import { fatiasMarcaveis } from './entregas.apresentacao';
import { podemFicarParaDepois, type ParteDaFatia } from './liberacao-secao.apresentacao';
import { EntregasApiService } from './entregas-api.service';
import { EntregasService } from './entregas.service';
import type { Entrega } from './entregas.tipos';
import { LiberacaoApiService } from './liberacao-api.service';
import { FatiasApiService } from '../fatias/fatias-api.service';

export const FLAG_LIBERACAO = 'E7c';
const GENERICO = 'Não foi possível concluir a ação. Tente de novo.';
/** Estado mudado por outra pessoa ou pelo bot: a tela recarrega para mostrar o estado real (a gaveta segue aberta com a mensagem). */
const CODES_DE_ESTADO_VELHO = ['liberacao.ja-decidida', 'liberacao.entrega-nao-publicada', 'liberacao.reexecucao-invalida', 'liberacao.fatia-nao-aguarda', 'flag.nao-esta-ligada'];

/**
 * Liberar, Reexecutar, Desligar e Reaplicar na tela da Entrega (E7c), atrás de `Features:E7c` (ausente = desligado: nada é
 * enviado). A tela não decide papel nem trava (vêm de `permissoes` e da API); aqui só se guarda a seleção, envia uma vez por
 * vez, mostra a mensagem da API sem fechar a gaveta e recarrega a Entrega ao sucesso.
 */
import { urlSegura } from './entregas.apresentacao';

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

  /** Liberar depois: liga a Fatia que ficou desligada. `null` = aceita; senão o code da recusa (a mensagem fica em `erro`). */
  async ligar(aplicacaoId: string, codigo: string, motivo: string | null): Promise<string | null> {
    let code = '';
    const ok = await this.enviar(async () => {
      try {
        await this.injector.get(FatiasApiService).liberarDepois(aplicacaoId, codigo, motivo);
      } catch (erro) {
        code = errosDaResposta(erro)[0]?.code ?? '';
        throw erro;
      }
    });
    return ok ? null : code;
  }

  private readonly retidos$ = signal<{ fatia: string; projetoId: string }[]>([]);
  /** Projetos (o front) que ficam para depois em cada Fatia marcada. */
  readonly retidos = this.retidos$.asReadonly();

  /**
   * Caixa por Projeto (ADR-0029): marcar o front marca a API junto; desmarcar a API desmarca a Fatia; o front nunca vai sozinho.
   */
  alternarProjeto(codigo: string, projetoId: string, partes: readonly ParteDaFatia[]): void {
    const dependentes = podemFicarParaDepois(partes).map((p) => p.id);
    const marcada = this.selecao$().includes(codigo);
    const outros = this.retidos$().filter((r) => r.fatia !== codigo);
    let retidosDaFatia = this.retidos$().filter((r) => r.fatia === codigo).map((r) => r.projetoId);
    if (dependentes.includes(projetoId)) {
      if (!marcada) retidosDaFatia = [];
      else retidosDaFatia = retidosDaFatia.includes(projetoId) ? retidosDaFatia.filter((id) => id !== projetoId) : [...retidosDaFatia, projetoId];
      if (!marcada) this.selecao$.update((s) => [...s, codigo]);
    } else {
      retidosDaFatia = marcada ? [] : dependentes;
      this.selecao$.update((s) => (marcada ? s.filter((c) => c !== codigo) : [...s, codigo]));
    }
    this.retidos$.set([...outros, ...retidosDaFatia.map((id) => ({ fatia: codigo, projetoId: id }))]);
  }

  alternar(codigo: string): void {
    this.retidos$.update((r) => r.filter((x) => x.fatia !== codigo));
    this.selecao$.update((s) => (s.includes(codigo) ? s.filter((c) => c !== codigo) : [...s, codigo]));
  }

  /** Marca todas as marcáveis; a ordem API → front é da API. */
  selecionarTodas(entrega: Entrega): void {
    this.retidos$.set([]);
    this.selecao$.set(fatiasMarcaveis(entrega));
  }

  limpar(): void {
    this.selecao$.set([]);
    this.retidos$.set([]);
  }

  limparErro(): void {
    this.erro$.set(null);
  }

  /** Lista vazia conclui sem liberar nada. `true` = aceita (202): a seleção limpa e a Entrega recarrega. */
  async liberar(entregaId: string, fatias: string[], motivo: string | null): Promise<boolean> {
    const retidos = this.retidos$().filter((r) => fatias.includes(r.fatia));
    const api = () => this.injector.get(EntregasApiService);
    const ok = await this.enviar(() => (retidos.length ? api().liberar(entregaId, fatias, motivo, retidos) : api().liberar(entregaId, fatias, motivo)));
    if (ok) this.limpar();
    return ok;
  }

  reexecutar(entregaId: string, codigoFatia: string): Promise<boolean> {
    return this.enviar(() => this.injector.get(EntregasApiService).reexecutarLiberacao(entregaId, codigoFatia));
  }

  desligar(aplicacaoId: string, codigoFatia: string, motivo: string, projetoId: string | null = null): Promise<boolean> {
    const api = () => this.injector.get(LiberacaoApiService);
    return this.enviar(() => (projetoId ? api().desligarFlag(aplicacaoId, codigoFatia, motivo, projetoId) : api().desligarFlag(aplicacaoId, codigoFatia, motivo)));
  }

  reaplicar(aplicacaoId: string, codigoFatia: string): Promise<boolean> {
    return this.enviar(() => this.injector.get(LiberacaoApiService).reaplicarFlag(aplicacaoId, codigoFatia));
  }

  private readonly excluidas$ = signal<{ codigo: string; issue: string | null }[]>([]);
  /** O que foi excluído nesta visita, para o aviso com o caminho da issue de limpeza. */
  readonly excluidas = this.excluidas$.asReadonly();

  /** Uma chamada por Fatia; parou na primeira recusada e a Entrega recarrega para mostrar o que já saiu. */
  async excluir(aplicacaoId: string, fatias: string[], motivo: string): Promise<boolean> {
    for (const codigo of fatias) {
      const excluir = async () => {
        const feita = await this.injector.get(FatiasApiService).excluir(aplicacaoId, codigo, motivo);
        this.excluidas$.update((l) => [...l.filter((x) => x.codigo !== codigo), { codigo, issue: urlSegura(feita?.issueDeLimpeza?.link ?? null) ? feita.issueDeLimpeza!.link : null }]);
      };
      if (await this.enviar(excluir)) continue;
      await this.recarregarSemFalhar();
      return false;
    }
    return true;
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
