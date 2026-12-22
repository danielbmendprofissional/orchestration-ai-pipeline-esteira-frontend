import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { cabecalhosDePaginacao, lerPagina, type Pagina } from '../../core/http/paginacao';
import type { ContagemDaCaixa, ItemDaCaixa, PedidoDePagina } from './aguardando.tipos';

const AGUARDANDO = '/api/v1/aguardando';

/** Camada API da caixa Aguardando você (ADR-0005): só HttpClient e URL, sem regra nem signal. */
@Injectable({ providedIn: 'root' })
export class AguardandoApiService {
  private readonly http = inject(HttpClient);

  /** Array puro; a paginação vem nos headers `X-*` (ADR-0002). `aplicacao` filtra por Aplicação. */
  async listar(pedido: PedidoDePagina, aplicacao?: string): Promise<Pagina<ItemDaCaixa>> {
    let params = new HttpParams();
    if (aplicacao) params = params.set('aplicacao', aplicacao);
    const resposta = await firstValueFrom(this.http.get<ItemDaCaixa[]>(AGUARDANDO, { params, headers: cabecalhosDePaginacao(pedido), observe: 'response' }));
    return lerPagina(resposta);
  }

  contagem(): Promise<ContagemDaCaixa> {
    return firstValueFrom(this.http.get<ContagemDaCaixa>(`${AGUARDANDO}/contagem`));
  }
}
