import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription, debounceTime, filter } from 'rxjs';
import { TempoRealService } from '../../core/tempo-real/tempo-real.service';
import { AguardandoApiService } from './aguardando-api.service';
import { DEBOUNCE_DA_CAIXA_MS, EVENTOS_DA_CAIXA } from './aguardando-contador.service';
import { resumoDaCaixa, separarPorSecao } from './aguardando.apresentacao';
import type { ItemDaCaixa } from './aguardando.tipos';

/** Tamanho da página pedida à API (o máximo dela); a caixa é lida página a página até o total, sem paginação na tela. */
export const TAMANHO_DA_CAIXA = 100;

/** Domínio da tela Aguardando você (ADR-0005): itens por seção, resumo, seletor de Aplicação e recarga pelo tempo real. */
@Injectable({ providedIn: 'root' })
export class AguardandoService {
  private readonly api = inject(AguardandoApiService);
  private readonly tempoReal = inject(TempoRealService);
  private readonly itens$ = signal<ItemDaCaixa[]>([]);
  private readonly lida = signal(false);
  private readonly selecionada$ = signal<string | undefined>(undefined);
  private readonly opcoes$ = signal<{ id: string; nome: string }[]>([]);
  private readonly carregando$ = signal(false);
  private readonly falhou$ = signal(false);
  private assinatura: Subscription | null = null;
  private consulta = 0;

  private readonly secoes = computed(() => separarPorSecao(this.itens$()));
  readonly decisoes = computed(() => this.secoes().decisoes);
  readonly paraCorrigir = computed(() => this.secoes().paraCorrigir);
  readonly paraAcompanhar = computed(() => this.secoes().paraAcompanhar);
  readonly resumo = computed(() => resumoDaCaixa(this.itens$()));
  readonly aplicacoes = this.opcoes$.asReadonly();
  readonly aplicacaoSelecionada = this.selecionada$.asReadonly();
  /** Seletor some com menos de 2 Aplicações. */
  readonly mostrarSeletor = computed(() => this.opcoes$().length >= 2);
  readonly carregando = this.carregando$.asReadonly();
  readonly falhou = this.falhou$.asReadonly();
  /** Consulta feita, sem falha e sem item (falha não é vazio). */
  readonly vazio = computed(() => this.lida() && !this.falhou$() && this.itens$().length === 0);

  async carregar(): Promise<void> {
    const minha = ++this.consulta;
    const aplicacao = this.selecionada$();
    this.carregando$.set(true);
    try {
      let pagina = await this.api.listar({ pagina: 1, tamanho: TAMANHO_DA_CAIXA }, aplicacao);
      const itens = [...pagina.itens];
      for (let n = 2; n <= pagina.totalPaginas; n++) {
        if (minha !== this.consulta) return;
        pagina = await this.api.listar({ pagina: n, tamanho: TAMANHO_DA_CAIXA }, aplicacao);
        itens.push(...pagina.itens);
      }
      if (minha !== this.consulta) return;
      this.itens$.set(itens);
      if (!aplicacao) this.opcoes$.set(aplicacoesDe(itens));
      this.falhou$.set(false);
      this.lida.set(true);
    } catch {
      if (minha !== this.consulta) return;
      this.falhou$.set(true);
    } finally {
      if (minha === this.consulta) this.carregando$.set(false);
    }
  }

  filtrarPorAplicacao(id: string | undefined): Promise<void> {
    this.selecionada$.set(id || undefined);
    return this.carregar();
  }

  /** Uma recarga por rajada de `entrega.atualizada`, `fatias.mudaram` e `recarga`. Não para o SSE ao sair (o contador do menu o usa). */
  observar(): void {
    this.parar();
    this.assinatura = this.tempoReal.eventos
      .pipe(filter((e) => EVENTOS_DA_CAIXA.includes(e.tipo)), debounceTime(DEBOUNCE_DA_CAIXA_MS))
      .subscribe(() => void this.carregar());
  }

  parar(): void {
    this.assinatura?.unsubscribe();
    this.assinatura = null;
  }
}

function aplicacoesDe(itens: readonly ItemDaCaixa[]): { id: string; nome: string }[] {
  const porId = new Map<string, string>();
  for (const i of itens) if (!porId.has(i.aplicacao.id)) porId.set(i.aplicacao.id, i.aplicacao.nome);
  return [...porId].map(([id, nome]) => ({ id, nome }));
}
