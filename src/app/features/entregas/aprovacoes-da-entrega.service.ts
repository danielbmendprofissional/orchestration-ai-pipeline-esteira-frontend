import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { errosDaResposta } from '../../core/http/erro-api';
import { EntregasApiService } from './entregas-api.service';
import { EntregasService } from './entregas.service';
import type { OrdemDoAtalho } from './entregas.tipos';

export const FLAG_APROVACOES = 'E3';
const GENERICO = 'Não foi possível concluir a decisão. Tente de novo.';

/**
 * Aprovar, reprovar e confirmar produção na tela da Entrega (E3), atrás de `Features:E3` (ausente = desligado).
 * Quem pode o quê vem de `permissoes` do Fluxo (a API decide); aqui só se envia, mostra a mensagem do erro e recarrega.
 * Os serviços de API e de tela são resolvidos só ao decidir, para a tela com a flag desligada não pagar por eles.
 */
@Injectable({ providedIn: 'root' })
export class AprovacoesDaEntregaService {
  private readonly flags = inject(FeatureFlagsService);
  private readonly injector = inject(Injector);

  readonly habilitado = computed(() => this.flags.isEnabled(FLAG_APROVACOES));

  private readonly decidindo$ = signal(false);
  private readonly erro$ = signal<string | null>(null);
  private readonly reprovarAberto$ = signal(false);
  private readonly alvoDoAtalho$ = signal<{ entregaId: string; fluxoId: string } | null>(null);
  private readonly alvoDaReprovacao$ = signal<{ entregaId: string; fluxoId: string; etapa: string } | null>(null);

  private readonly producaoBarrada$ = signal(false);
  /** O último Confirmar foi recusado pelo que o QA achou: a tela oferece a Exceção para a produção. */
  readonly producaoBarrada = this.producaoBarrada$.asReadonly();

  limparErro(): void {
    this.erro$.set(null);
    this.producaoBarrada$.set(false);
  }

  readonly decidindo = this.decidindo$.asReadonly();
  /** Mensagem da API do último erro (ou texto genérico); `null` sem erro. */
  readonly erro = this.erro$.asReadonly();
  readonly reprovarAberto = this.reprovarAberto$.asReadonly();
  readonly atalhoAberto = computed(() => this.alvoDoAtalho$() !== null);
  readonly fluxoDoAtalho = computed(() => this.alvoDoAtalho$()?.fluxoId ?? null);
  readonly etapaDaReprovacao = computed(() => this.alvoDaReprovacao$()?.etapa ?? null);

  aprovar(entregaId: string, fluxoId: string, etapa: string, motivo: string | null): Promise<boolean> {
    return this.decidir(() => this.injector.get(EntregasApiService).aprovar(entregaId, fluxoId, etapa, motivo));
  }

  confirmar(entregaId: string, fluxoId: string, motivo: string | null): Promise<boolean> {
    return this.decidir(() => this.injector.get(EntregasApiService).confirmar(entregaId, fluxoId, motivo));
  }

  abrirReprovar(entregaId: string, fluxoId: string, etapa: string): void {
    this.erro$.set(null);
    this.alvoDaReprovacao$.set({ entregaId, fluxoId, etapa });
    this.reprovarAberto$.set(true);
  }

  fecharReprovar(): void {
    this.reprovarAberto$.set(false);
    this.alvoDaReprovacao$.set(null);
    this.erro$.set(null);
  }

  abrirAtalho(entregaId: string, fluxoId: string): void {
    this.erro$.set(null);
    this.alvoDoAtalho$.set({ entregaId, fluxoId });
  }

  fecharAtalho(): void {
    this.alvoDoAtalho$.set(null);
    this.erro$.set(null);
  }

  /** `true` = Atalho usado (a gaveta fecha e a Entrega recarrega). */
  async usarAtalho(ordem: OrdemDoAtalho): Promise<boolean> {
    const alvo = this.alvoDoAtalho$();
    if (!alvo) return false;
    const ok = await this.decidir(() => this.injector.get(EntregasApiService).usarAtalho(alvo.entregaId, alvo.fluxoId, ordem));
    if (ok) this.fecharAtalho();
    return ok;
  }

  /** `true` = reprovada (a gaveta fecha e a Entrega recarrega). */
  async reprovar(motivo: string): Promise<boolean> {
    const alvo = this.alvoDaReprovacao$();
    if (!alvo) return false;
    const ok = await this.decidir(() => this.injector.get(EntregasApiService).reprovar(alvo.entregaId, alvo.fluxoId, alvo.etapa, motivo));
    if (ok) this.fecharReprovar();
    return ok;
  }

  private async decidir(chamada: () => Promise<unknown>): Promise<boolean> {
    if (this.decidindo$()) return false;
    this.decidindo$.set(true);
    this.limparErro();
    try {
      await chamada();
      await this.injector.get(EntregasService).recarregar();
      return true;
    } catch (erro) {
      const erros = errosDaResposta(erro);
      this.erro$.set(erros[0]?.message || GENERICO);
      this.producaoBarrada$.set(erros[0]?.code === 'aprovacao.producao-bloqueada');
      // Estado mudado por outra pessoa ou pelo bot: a tela mostra o estado real, não o que ficou velho.
      if (erros[0]?.code === 'aprovacao.estado-invalido' || erros[0]?.code === 'atalho.etapa-ja-decidida') await this.injector.get(EntregasService).recarregar();
      return false;
    } finally {
      this.decidindo$.set(false);
    }
  }
}
