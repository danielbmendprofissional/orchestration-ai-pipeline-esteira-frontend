import { Injectable, computed, inject, signal } from '@angular/core';
import type { Pagina } from '../../core/http/paginacao';
import { ListaDeEntregasApiService } from './lista-entregas-api.service';
import type { ContagemDasAbasDeEntrega, EntregaNaLista, GrupoDeEntrega } from './lista-entregas.tipos';

export const TAMANHO_DA_PAGINA_DE_ENTREGAS = 10;

/** Domínio da lista de Entregas (E1c): aba, página lida e contagens. Lista de outra consulta nunca fica na tela. */
@Injectable({ providedIn: 'root' })
export class ListaDeEntregasService {
  private readonly api = inject(ListaDeEntregasApiService);

  private readonly grupo$ = signal<GrupoDeEntrega>('abertas');
  private readonly lida = signal<Pagina<EntregaNaLista> | null>(null);
  private readonly contagens$ = signal<ContagemDasAbasDeEntrega | null>(null);
  private readonly emCarga = signal(false);
  private readonly falhou$ = signal(false);
  private consulta = 0;

  readonly grupo = this.grupo$.asReadonly();
  /** `null` enquanto não há contagem válida (antes da primeira resposta ou depois de erro). */
  readonly contagens = this.contagens$.asReadonly();
  readonly carregando = this.emCarga.asReadonly();
  /** A última consulta falhou; é diferente de vazio. */
  readonly falhou = this.falhou$.asReadonly();
  readonly itens = computed(() => this.lida()?.itens ?? []);
  readonly vazio = computed(() => this.lida() !== null && this.itens().length === 0);

  /** Entrada na tela: aba Abertas, sem nada da visita anterior. */
  abrir(): Promise<void> {
    this.grupo$.set('abertas');
    this.contagens$.set(null);
    return this.carregar();
  }

  trocarGrupo(grupo: GrupoDeEntrega): Promise<void> {
    this.grupo$.set(grupo);
    return this.carregar();
  }

  async carregar(): Promise<void> {
    const minha = ++this.consulta;
    this.lida.set(null);
    this.falhou$.set(false);
    this.emCarga.set(true);
    try {
      const [pagina, contagens] = await Promise.all([
        this.api.listar(this.grupo$(), { pagina: 1, tamanho: TAMANHO_DA_PAGINA_DE_ENTREGAS }),
        this.api.contagens(),
      ]);
      if (minha !== this.consulta) return;
      this.lida.set(pagina);
      this.contagens$.set({
        abertas: Number(contagens.abertas), concluidas: Number(contagens.concluidas),
        canceladas: Number(contagens.canceladas), todas: Number(contagens.todas),
      });
    } catch {
      if (minha !== this.consulta) return;
      this.contagens$.set(null);
      this.falhou$.set(true);
    } finally {
      if (minha === this.consulta) this.emCarga.set(false);
    }
  }
}
