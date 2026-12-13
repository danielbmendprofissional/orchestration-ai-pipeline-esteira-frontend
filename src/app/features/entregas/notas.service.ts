import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription, debounceTime, filter } from 'rxjs';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { errosDaResposta } from '../../core/http/erro-api';
import { TempoRealService } from '../../core/tempo-real/tempo-real.service';
import { DEBOUNCE_ENTREGA_MS } from './entregas.service';
import { NotasApiService } from './notas-api.service';
import type { NotasDoFluxo, VisaoDasNotas } from './notas.tipos';

export const FLAG_NOTAS = 'E5';
export const LIMITE_DO_TEXTO_DA_NOTA = 4000;
const GENERICO = 'Não foi possível concluir a ação. Tente de novo.';
const FALHA_DE_LEITURA = 'Não foi possível carregar as Notas de entrega.';
export const AVISO_DE_CONFLITO = 'A Nota foi alterada por outra pessoa (ou o Fluxo mudou). Recarregamos a versão atual: confira e refaça a ação se ainda fizer sentido.';
/** Estado mudado por outra pessoa ou pelo bot: a tela recarrega e avisa. */
const CODES_DE_CONFLITO = ['notas.conflito-de-edicao', 'notas.fluxo-superado', 'notas.conflito-de-geracao'];

/**
 * Notas de entrega do Fluxo em tela (E5), atrás de `Features:E5` (ausente = desligado: não chama a API).
 * Depois de editar, regenerar ou gerar a API devolve 204: a tela refaz a leitura (a versão sobe). Conflito (409) recarrega e avisa.
 */
@Injectable({ providedIn: 'root' })
export class NotasDoFluxoService {
  private readonly api = inject(NotasApiService);
  private readonly tempoReal = inject(TempoRealService);
  private readonly flags = inject(FeatureFlagsService);

  private readonly dados$ = signal<NotasDoFluxo | null>(null);
  private readonly carregando$ = signal(false);
  private readonly erro$ = signal<string | null>(null);
  private readonly ocupado$ = signal(false);
  private readonly erroDaAcao$ = signal<string | null>(null);
  private readonly aviso$ = signal<string | null>(null);

  private alvo: { entregaId: string; fluxoId: string } | null = null;
  private consulta = 0;
  private assinatura: Subscription | null = null;

  readonly habilitado = computed(() => this.flags.isEnabled(FLAG_NOTAS));
  readonly dados = this.dados$.asReadonly();
  readonly carregando = this.carregando$.asReadonly();
  readonly erro = this.erro$.asReadonly();
  readonly ocupado = this.ocupado$.asReadonly();
  readonly erroDaAcao = this.erroDaAcao$.asReadonly();
  readonly aviso = this.aviso$.asReadonly();
  /** Tudo que a seção mostra, num objeto só. */
  readonly visao = computed<VisaoDasNotas>(() => ({
    dados: this.dados$(), carregando: this.carregando$(), erro: this.erro$(), ocupado: this.ocupado$(), erroDaAcao: this.erroDaAcao$(), aviso: this.aviso$(),
  }));

  async abrir(entregaId: string, fluxoId: string): Promise<void> {
    this.fechar();
    if (!this.habilitado()) return;
    this.alvo = { entregaId, fluxoId };
    this.assinatura = this.tempoReal.eventos
      .pipe(
        filter((e) => e.tipo === 'recarga' || (e.tipo === 'entrega.atualizada' && e.entregaId === this.alvo?.entregaId)),
        debounceTime(DEBOUNCE_ENTREGA_MS),
      )
      .subscribe(() => void this.carregar(false));
    await this.carregar(true);
  }

  fechar(): void {
    this.assinatura?.unsubscribe();
    this.assinatura = null;
    this.alvo = null;
    this.consulta++;
    this.dados$.set(null);
    this.carregando$.set(false);
    this.erro$.set(null);
    this.ocupado$.set(false);
    this.erroDaAcao$.set(null);
    this.aviso$.set(null);
  }

  tentarDeNovo(): Promise<void> {
    return this.carregar(true);
  }

  limparAviso(): void {
    this.aviso$.set(null);
  }

  /** `true` = salvou (a leitura já foi refeita). */
  editar(codigoFatia: string, texto: string, versao: number): Promise<boolean> {
    return this.agir((a) => this.api.editar(a.entregaId, a.fluxoId, codigoFatia, texto, versao));
  }

  regenerar(codigoFatia: string): Promise<boolean> {
    return this.agir((a) => this.api.regenerar(a.entregaId, a.fluxoId, codigoFatia));
  }

  gerar(): Promise<boolean> {
    return this.agir((a) => this.api.gerar(a.entregaId, a.fluxoId));
  }

  private async agir(chamada: (alvo: { entregaId: string; fluxoId: string }) => Promise<void>): Promise<boolean> {
    const alvo = this.alvo;
    if (!alvo || !this.habilitado() || this.ocupado$()) return false;
    this.ocupado$.set(true);
    this.erroDaAcao$.set(null);
    this.aviso$.set(null);
    try {
      await chamada(alvo);
      await this.carregar(false);
      return true;
    } catch (erro) {
      const primeiro = errosDaResposta(erro)[0];
      if (primeiro && CODES_DE_CONFLITO.includes(primeiro.code)) {
        this.aviso$.set(AVISO_DE_CONFLITO);
        await this.carregar(false);
      } else {
        this.erroDaAcao$.set(primeiro?.message || GENERICO);
      }
      return false;
    } finally {
      this.ocupado$.set(false);
    }
  }

  private async carregar(mostrarCarregando: boolean): Promise<void> {
    const alvo = this.alvo;
    if (!alvo) return;
    const minha = ++this.consulta;
    if (mostrarCarregando) this.carregando$.set(true);
    try {
      const dados = await this.api.obter(alvo.entregaId, alvo.fluxoId);
      if (minha !== this.consulta) return;
      this.dados$.set(dados);
      this.erro$.set(null);
    } catch (erro) {
      if (minha !== this.consulta) return;
      this.dados$.set(null);
      this.erro$.set(errosDaResposta(erro)[0]?.message || FALHA_DE_LEITURA);
    } finally {
      if (minha === this.consulta) this.carregando$.set(false);
    }
  }
}
