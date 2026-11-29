import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { codigoDoErro } from '../../core/http/erro-api';
import { ExcecoesApiService } from '../excecoes/excecoes-api.service';
import { ExcecoesService } from '../excecoes/excecoes.service';
import type { AchadoParaPedido, OrdemDeLote, PedidoDeExcecao } from '../excecoes/excecoes.tipos';
import { AnalisesApiService } from './analises-api.service';
import { AnalisesService } from './analises.service';
import type { PedidoDoAchado } from './analises.tipos';
import { EntregasService } from './entregas.service';

export const FLAG_EXCECOES = 'E2b';

/** Onde o pedido nasce: a Aplicação, a Entrega e o Fluxo da tela. */
export interface ContextoDoPedido {
  aplicacao: { id: string; nome: string };
  entregaId: string;
  fluxoId: string;
}

/** Um tipo de Achado bloqueante que o lote cobriria (um por `chaveDoTipo`). */
export interface TipoDoLote {
  chaveDoTipo: string;
  severidade: string;
  titulo: string;
  regraId: string | null;
}

const SEVERIDADES_DO_LOTE = ['critica', 'alta'] as const;
const TAMANHO = 50;
const MAX_PAGINAS = 20;

/**
 * Exceções na tela da Entrega (E2b), atrás de `Features:E2b` (ausente = desligado): permissões da Aplicação, o pedido
 * a partir de um Achado (reusa a gaveta e o serviço de `features/excecoes`) e a Exceção em lote da Etapa bloqueada.
 * Depois de um pedido ou lote, recarrega a Entrega e as Análises na hora. Os demais serviços são resolvidos só quando
 * a flag está ligada (a tela da Entrega não paga por eles com a fatia desligada).
 */
@Injectable({ providedIn: 'root' })
export class ExcecoesDaEntregaService {
  private readonly flags = inject(FeatureFlagsService);
  private readonly injector = inject(Injector);

  readonly habilitado = computed(() => this.flags.isEnabled(FLAG_EXCECOES));

  private readonly podePedir$ = signal(false);
  private readonly podeLote$ = signal(false);
  readonly podePedir = this.podePedir$.asReadonly();
  readonly podeLote = this.podeLote$.asReadonly();
  private consultaPermissao = 0;

  /** A pessoa pode pedir/aceitar o lote? A API é quem decide; sem resposta, tudo fica escondido. */
  async carregarPermissoes(aplicacaoId: string): Promise<void> {
    const minha = ++this.consultaPermissao;
    this.podePedir$.set(false);
    this.podeLote$.set(false);
    if (!this.habilitado()) return;
    try {
      const p = await this.injector.get(ExcecoesApiService).permissoes(aplicacaoId);
      if (minha !== this.consultaPermissao) return;
      this.podePedir$.set(p.podePedirExcecao);
      this.podeLote$.set(p.podeAceitarExcecaoEmLote);
    } catch {
      /* sem permissão lida, nada aparece */
    }
  }

  // pedido a partir do Achado
  private readonly achadoDoPedido$ = signal<AchadoParaPedido | null>(null);
  private readonly pedindo$ = signal(false);
  private readonly erroDoPedido$ = signal<string | null>(null);
  readonly achadoDoPedido = this.achadoDoPedido$.asReadonly();
  readonly pedindo = this.pedindo$.asReadonly();
  readonly erroDoPedido = this.erroDoPedido$.asReadonly();

  abrirPedido(contexto: ContextoDoPedido, { achado, fonte }: PedidoDoAchado): void {
    this.erroDoPedido$.set(null);
    this.achadoDoPedido$.set({
      aplicacaoId: contexto.aplicacao.id,
      aplicacaoNome: contexto.aplicacao.nome,
      chaveDoTipo: achado.chaveDoTipo,
      titulo: achado.titulo,
      fonte,
      regraId: achado.regraId,
      severidade: achado.severidade,
      entregaId: contexto.entregaId,
      fluxoId: contexto.fluxoId,
    });
  }

  fecharPedido(): void {
    this.achadoDoPedido$.set(null);
    this.erroDoPedido$.set(null);
  }

  /** `true` = pedido criado (a gaveta fecha e a tela recarrega). */
  async enviarPedido(pedido: PedidoDeExcecao): Promise<boolean> {
    if (this.pedindo$()) return false;
    this.pedindo$.set(true);
    this.erroDoPedido$.set(null);
    try {
      const excecoes = this.injector.get(ExcecoesService);
      const criada = await excecoes.pedir(pedido);
      if (!criada) {
        this.erroDoPedido$.set(excecoes.erroDoPedido());
        return false;
      }
      this.achadoDoPedido$.set(null);
      await this.recarregar();
      return true;
    } finally {
      this.pedindo$.set(false);
    }
  }

  // Exceção em lote
  private readonly loteAberto$ = signal(false);
  private readonly loteTipos$ = signal<TipoDoLote[]>([]);
  private readonly loteCarregando$ = signal(false);
  private readonly loteErroDosTipos$ = signal(false);
  private readonly loteEnviando$ = signal(false);
  private readonly loteErro$ = signal<string | null>(null);
  private alvoDoLote: { entregaId: string; fluxoId: string; etapa: string } | null = null;
  private consultaLote = 0;
  readonly loteAberto = this.loteAberto$.asReadonly();
  readonly loteTipos = this.loteTipos$.asReadonly();
  readonly loteCarregando = this.loteCarregando$.asReadonly();
  readonly loteErroDosTipos = this.loteErroDosTipos$.asReadonly();
  readonly loteEnviando = this.loteEnviando$.asReadonly();
  readonly loteErro = this.loteErro$.asReadonly();

  /** Abre o diálogo e monta a lista de tipos (crítica e alta, ainda não cobertos) das Análises da Etapa. */
  async abrirLote(entregaId: string, fluxoId: string, etapa: string): Promise<void> {
    const minha = ++this.consultaLote;
    this.alvoDoLote = { entregaId, fluxoId, etapa };
    this.loteAberto$.set(true);
    this.loteTipos$.set([]);
    this.loteErro$.set(null);
    this.loteErroDosTipos$.set(false);
    this.loteCarregando$.set(true);
    try {
      const tipos = await this.tiposBloqueantes(entregaId, fluxoId);
      if (minha !== this.consultaLote) return;
      this.loteTipos$.set(tipos);
    } catch {
      if (minha !== this.consultaLote) return;
      this.loteErroDosTipos$.set(true);
    } finally {
      if (minha === this.consultaLote) this.loteCarregando$.set(false);
    }
  }

  fecharLote(): void {
    this.consultaLote++;
    this.alvoDoLote = null;
    this.loteAberto$.set(false);
    this.loteCarregando$.set(false);
    this.loteErro$.set(null);
    this.loteErroDosTipos$.set(false);
    this.loteTipos$.set([]);
  }

  /** `true` = lote aceito (o diálogo fecha e a Etapa recarrega ao vivo). */
  async confirmarLote(ordem: OrdemDeLote): Promise<boolean> {
    const alvo = this.alvoDoLote;
    if (!alvo || this.loteEnviando$()) return false;
    this.loteEnviando$.set(true);
    this.loteErro$.set(null);
    try {
      await this.injector.get(ExcecoesApiService).aceitarEmLote(alvo.entregaId, alvo.fluxoId, alvo.etapa, ordem);
      this.fecharLote();
      await this.recarregar();
      return true;
    } catch (erro) {
      this.loteErro$.set(codigoDoErro(erro) ?? 'excecao.lote-falhou');
      return false;
    } finally {
      this.loteEnviando$.set(false);
    }
  }

  private async tiposBloqueantes(entregaId: string, fluxoId: string): Promise<TipoDoLote[]> {
    const api = this.injector.get(AnalisesApiService);
    const porTipo = new Map<string, TipoDoLote>();
    for (const analise of this.injector.get(AnalisesService).analises()) {
      for (const severidade of SEVERIDADES_DO_LOTE) {
        let pagina = 1;
        let total = 1;
        while (pagina <= total && pagina <= MAX_PAGINAS) {
          const lida = await api.achados(entregaId, fluxoId, analise.id, { pagina, tamanho: TAMANHO }, severidade);
          for (const a of lida.itens) {
            if (a.coberto || porTipo.has(a.chaveDoTipo)) continue;
            porTipo.set(a.chaveDoTipo, { chaveDoTipo: a.chaveDoTipo, severidade: a.severidade, titulo: a.titulo, regraId: a.regraId });
          }
          total = lida.totalPaginas;
          pagina++;
        }
      }
    }
    return [...porTipo.values()];
  }

  /** Recarga explícita depois da escrita; o `entrega.atualizada` do tempo real chega junto e só repete a leitura. */
  private async recarregar(): Promise<void> {
    await Promise.allSettled([this.injector.get(EntregasService).recarregar(), this.injector.get(AnalisesService).recarregar()]);
  }
}
