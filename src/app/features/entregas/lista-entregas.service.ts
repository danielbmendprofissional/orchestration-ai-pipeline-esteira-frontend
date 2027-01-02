import { Injectable, computed, inject, signal } from '@angular/core';
import type { Pagina } from '../../core/http/paginacao';
import { AplicacoesApiService } from '../aplicacoes/aplicacoes-api.service';
import type { AplicacaoDoPainel } from '../fatias/fatias.tipos';
import { proximaOrdem, type Ordem } from '../../shared/ui/ordenar/ordenar';
import { ListaDeEntregasApiService } from './lista-entregas-api.service';
import type { ContagemDasAbasDeEntrega, EntregaNaLista, FiltroDaLista, GrupoDeEntrega } from './lista-entregas.tipos';
import { CONSULTA_PADRAO, type ConsultaDaLista } from './lista-entregas.url';

export const TAMANHO_DA_PAGINA_DE_ENTREGAS = 5;
/** Máximo que a API devolve numa página; o seletor filtra no cliente. */
const MAXIMO_DE_APLICACOES = 100;

const filtroDe = ({ busca, aplicacaoIds }: ConsultaDaLista): FiltroDaLista => ({
  busca: busca || undefined,
  aplicacaoIds: aplicacaoIds.length ? aplicacaoIds : undefined,
});

/** Domínio da lista de Entregas (E1c): consulta (aba, busca, Aplicações, página), página lida e contagens. Lista de outra consulta nunca fica na tela. */
@Injectable({ providedIn: 'root' })
export class ListaDeEntregasService {
  private readonly api = inject(ListaDeEntregasApiService);
  private readonly aplicacoesApi = inject(AplicacoesApiService);

  private readonly consulta$ = signal<ConsultaDaLista>(CONSULTA_PADRAO);
  private readonly lida = signal<Pagina<EntregaNaLista> | null>(null);
  /** Começa na ordem da API: a Entrega aberta por último primeiro. */
  private readonly ordem$ = signal<Ordem>({ coluna: 'abertaEm', sentido: 'desc' });
  readonly ordem = this.ordem$.asReadonly();
  private ordemEscolhida = false;
  private readonly tamanho$ = signal(TAMANHO_DA_PAGINA_DE_ENTREGAS);
  readonly tamanho = this.tamanho$.asReadonly();
  private readonly contagens$ = signal<ContagemDasAbasDeEntrega | null>(null);
  private readonly aplicacoes$ = signal<AplicacaoDoPainel[]>([]);
  private readonly falhouAplicacoes$ = signal(false);
  private readonly emCarga = signal(false);
  private readonly falhou$ = signal(false);
  private carga = 0;

  readonly consulta = this.consulta$.asReadonly();
  readonly grupo = computed(() => this.consulta$().grupo);
  readonly comFiltro = computed(() => !!this.consulta$().busca || this.consulta$().aplicacaoIds.length > 0);
  /** `null` enquanto não há contagem válida (antes da primeira resposta, com filtro novo ou depois de erro). */
  readonly contagens = this.contagens$.asReadonly();
  readonly aplicacoes = this.aplicacoes$.asReadonly();
  readonly falhouAplicacoes = this.falhouAplicacoes$.asReadonly();
  readonly carregando = this.emCarga.asReadonly();
  /** A última consulta falhou; é diferente de vazio. */
  readonly falhou = this.falhou$.asReadonly();
  readonly itens = computed(() => this.lida()?.itens ?? []);
  readonly total = computed(() => this.lida()?.total ?? 0);
  readonly totalPaginas = computed(() => this.lida()?.totalPaginas ?? 0);
  readonly vazio = computed(() => this.lida() !== null && this.itens().length === 0);

  /** Esquece o que ficou da visita anterior. */
  reiniciar(): void {
    this.consulta$.set(CONSULTA_PADRAO);
    this.lida.set(null);
    this.contagens$.set(null);
  }

  /** Entrada na tela sem nada na URL: aba Abertas, sem filtro, página 1. */
  abrir(): Promise<void> {
    this.reiniciar();
    return this.carregar();
  }

  trocarGrupo(grupo: GrupoDeEntrega): Promise<void> {
    return this.aplicar({ ...this.consulta$(), grupo, pagina: 1 });
  }

  aplicar(consulta: ConsultaDaLista): Promise<void> {
    this.definir(consulta);
    return this.carregar();
  }

  /** Só guarda a consulta (a visão Painel usa o filtro de Aplicações sem ler a lista). */
  definir(consulta: ConsultaDaLista): void {
    // Contagem de outro filtro não vale; entre abas e páginas, vale.
    if (JSON.stringify(filtroDe(consulta)) !== JSON.stringify(filtroDe(this.consulta$()))) this.contagens$.set(null);
    this.consulta$.set(consulta);
  }

  /** Opções do seletor: as Aplicações que a API mostra à pessoa. A falha não derruba a lista. */
  async carregarAplicacoes(): Promise<void> {
    this.falhouAplicacoes$.set(false);
    try {
      const { itens } = await this.aplicacoesApi.listar({}, { pagina: 1, tamanho: MAXIMO_DE_APLICACOES });
      this.aplicacoes$.set(itens.map((a) => ({ id: a.id!, nome: a.nome ?? '', sigla: a.sigla ?? '', geradoEm: null, desatualizado: false })));
    } catch {
      this.aplicacoes$.set([]);
      this.falhouAplicacoes$.set(true);
    }
  }

  ordenarPor(coluna: string): Promise<void> {
    this.ordem$.set(proximaOrdem(this.ordem$(), coluna));
    this.ordemEscolhida = true;
    return this.aplicar({ ...this.consulta$(), pagina: 1 });
  }

  mudarTamanho(tamanho: number): Promise<void> {
    this.tamanho$.set(tamanho);
    return this.aplicar({ ...this.consulta$(), pagina: 1 });
  }

  async carregar(): Promise<void> {
    const minha = ++this.carga;
    const consulta = this.consulta$();
    const filtro = filtroDe(consulta);
    this.lida.set(null);
    this.falhou$.set(false);
    this.emCarga.set(true);
    try {
      const [pagina, contagens] = await Promise.all([
        this.api.listar(consulta.grupo, { pagina: consulta.pagina, tamanho: this.tamanho$(), ...filtro, ...(this.ordemEscolhida && { ordem: this.ordem$() }) }),
        this.api.contagens(filtro),
      ]);
      if (minha !== this.carga) return;
      this.lida.set(pagina);
      this.contagens$.set({
        abertas: Number(contagens.abertas), concluidas: Number(contagens.concluidas),
        canceladas: Number(contagens.canceladas), todas: Number(contagens.todas),
        ...(contagens.rollback != null && { rollback: Number(contagens.rollback) }),
        ...(contagens.hotfix != null && { hotfix: Number(contagens.hotfix) }),
      });
    } catch {
      if (minha !== this.carga) return;
      this.contagens$.set(null);
      this.falhou$.set(true);
    } finally {
      if (minha === this.carga) this.emCarga.set(false);
    }
  }
}
