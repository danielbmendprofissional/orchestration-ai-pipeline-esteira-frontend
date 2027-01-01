import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { cabecalhosDePaginacao, comOrdem, lerPagina, type Pagina } from '../../core/http/paginacao';
import type {
  Contagens, Excecao, ExcecaoDetalhe, FiltroDeExcecoes, MotivoDaDecisao, OrdemDeLote, PedidoDePagina, PedidoDeExcecao, PermissoesDaAplicacao, ResultadoDoLote, TipoDoLoteDaApi,
} from './excecoes.tipos';

const EXCECOES = '/api/v1/excecoes';

const urlDoLote = (entregaId: string, fluxoId: string, etapa: string) =>
  `/api/v1/entregas/${encodeURIComponent(entregaId)}/fluxos/${encodeURIComponent(fluxoId)}/etapas/${encodeURIComponent(etapa)}/excecoes-em-lote`;

/** Query dos filtros: só o que foi pedido. As contagens não levam o grupo (são de todas as abas). */
function params(filtro: FiltroDeExcecoes, comGrupo: boolean): HttpParams {
  let p = new HttpParams();
  if (comGrupo) p = p.set('grupo', filtro.grupo);
  if (filtro.aplicacaoId) p = p.set('aplicacaoId', filtro.aplicacaoId);
  if (filtro.busca) p = p.set('busca', filtro.busca);
  return p;
}

/** Camada API das Exceções (ADR-0005): só HttpClient e URL, sem regra nem signal. */
@Injectable({ providedIn: 'root' })
export class ExcecoesApiService {
  private readonly http = inject(HttpClient);

  /** Array puro; a paginação vem nos headers `X-*` (ADR-0002). */
  async listar(filtro: FiltroDeExcecoes, pedido: PedidoDePagina): Promise<Pagina<Excecao>> {
    const resposta = await firstValueFrom(
      this.http.get<Excecao[]>(EXCECOES, { params: comOrdem(params(filtro, true), pedido.ordem), headers: cabecalhosDePaginacao(pedido), observe: 'response' }),
    );
    return lerPagina(resposta);
  }

  contagens(filtro: FiltroDeExcecoes): Promise<Contagens> {
    return firstValueFrom(this.http.get<Contagens>(`${EXCECOES}/contagens`, { params: params(filtro, false) }));
  }

  detalhe(id: string): Promise<ExcecaoDetalhe> {
    return firstValueFrom(this.http.get<ExcecaoDetalhe>(`${EXCECOES}/${encodeURIComponent(id)}`));
  }

  /** O que a pessoa pode fazer na Aplicação da Exceção (`podePedirExcecao`, `podeDecidirExcecao`…). */
  permissoes(aplicacaoId: string): Promise<PermissoesDaAplicacao> {
    return firstValueFrom(this.http.get<PermissoesDaAplicacao>(`/api/v1/aplicacoes/${encodeURIComponent(aplicacaoId)}/permissoes`));
  }

  pedir(pedido: PedidoDeExcecao): Promise<ExcecaoDetalhe> {
    return firstValueFrom(this.http.post<ExcecaoDetalhe>(EXCECOES, pedido));
  }

  /** Os tipos de Achado que o lote cobriria agora nesta Etapa. */
  tiposDoLote(entregaId: string, fluxoId: string, etapa: string): Promise<TipoDoLoteDaApi[]> {
    return firstValueFrom(this.http.get<TipoDoLoteDaApi[]>(urlDoLote(entregaId, fluxoId, etapa)));
  }

  /** Lote: cobre de uma vez os Achados bloqueantes da Etapa (`etapa` = qa, hml ou prd). Só o Publicador da Aplicação ou o MOR. */
  aceitarEmLote(entregaId: string, fluxoId: string, etapa: string, ordem: OrdemDeLote): Promise<ResultadoDoLote> {
    return firstValueFrom(this.http.post<ResultadoDoLote>(urlDoLote(entregaId, fluxoId, etapa), ordem));
  }

  aprovar(id: string, motivo?: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, 'aprovar', motivo);
  }

  reprovar(id: string, motivo: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, 'reprovar', motivo);
  }

  revogar(id: string, motivo: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, 'revogar', motivo);
  }

  cancelar(id: string, motivo?: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, 'cancelar', motivo);
  }

  excluir(id: string, motivo: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, 'excluir', motivo);
  }

  private decidir(id: string, acao: 'aprovar' | 'reprovar' | 'revogar' | 'cancelar' | 'excluir', motivo?: string): Promise<ExcecaoDetalhe> {
    const corpo: MotivoDaDecisao = { motivo: motivo ?? null };
    return firstValueFrom(this.http.post<ExcecaoDetalhe>(`${EXCECOES}/${encodeURIComponent(id)}/${acao}`, corpo));
  }
}
