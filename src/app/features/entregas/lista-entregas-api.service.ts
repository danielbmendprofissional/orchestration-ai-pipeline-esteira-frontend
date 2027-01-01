import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { cabecalhosDePaginacao, comOrdem, lerPagina, type Pagina } from '../../core/http/paginacao';
import type { ContagensDeEntrega, EntregaNaLista, FiltroDaLista, GrupoDeEntrega, PedidoDaLista } from './lista-entregas.tipos';

const ENTREGAS = '/api/v1/entregas';

/** `busca` e um `aplicacaoId` por Aplicação; o que está vazio não vai. */
function comFiltro({ busca, aplicacaoIds }: FiltroDaLista, params = new HttpParams()): HttpParams {
  if (busca) params = params.set('busca', busca);
  for (const id of aplicacaoIds ?? []) params = params.append('aplicacaoId', id);
  return params;
}

/** Camada API da lista de Entregas (E1c, ADR-0005): só HttpClient e URL. */
@Injectable({ providedIn: 'root' })
export class ListaDeEntregasApiService {
  private readonly http = inject(HttpClient);

  /** Array puro; a paginação vem nos headers `X-*` (ADR-0002). */
  async listar(grupo: GrupoDeEntrega, pedido: PedidoDaLista): Promise<Pagina<EntregaNaLista>> {
    const resposta = await firstValueFrom(
      this.http.get<EntregaNaLista[]>(ENTREGAS, { params: comOrdem(comFiltro(pedido, new HttpParams().set('grupo', grupo)), pedido.ordem), headers: cabecalhosDePaginacao(pedido), observe: 'response' }),
    );
    return lerPagina(resposta);
  }

  contagens(filtro: FiltroDaLista = {}): Promise<ContagensDeEntrega> {
    return firstValueFrom(this.http.get<ContagensDeEntrega>(`${ENTREGAS}/contagens`, { params: comFiltro(filtro) }));
  }
}
