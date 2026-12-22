import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { cabecalhosDePaginacao, lerPagina, type Pagina, type PedidoDePagina } from '../../core/http/paginacao';
import type { ContagensDeEntrega, EntregaNaLista, GrupoDeEntrega } from './lista-entregas.tipos';

const ENTREGAS = '/api/v1/entregas';

/** Camada API da lista de Entregas (E1c, ADR-0005): só HttpClient e URL. */
@Injectable({ providedIn: 'root' })
export class ListaDeEntregasApiService {
  private readonly http = inject(HttpClient);

  /** Array puro; a paginação vem nos headers `X-*` (ADR-0002). */
  async listar(grupo: GrupoDeEntrega, pedido: PedidoDePagina): Promise<Pagina<EntregaNaLista>> {
    const resposta = await firstValueFrom(
      this.http.get<EntregaNaLista[]>(ENTREGAS, { params: new HttpParams().set('grupo', grupo), headers: cabecalhosDePaginacao(pedido), observe: 'response' }),
    );
    return lerPagina(resposta);
  }

  contagens(): Promise<ContagensDeEntrega> {
    return firstValueFrom(this.http.get<ContagensDeEntrega>(`${ENTREGAS}/contagens`));
  }
}
