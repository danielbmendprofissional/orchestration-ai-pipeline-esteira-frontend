import { emSilencio } from '../../core/http/silenciosa';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { cabecalhosDePaginacao } from '../../core/http/paginacao';
import type { AcoesPedidas, FatiaExcluida, FatiaLiberadaDepois, FiltroFatias, Gaveta, Hotfixes, PainelLista, PedidoDePagina } from './fatias.tipos';

const FATIAS = '/api/v1/fatias';
const APLICACOES = '/api/v1/aplicacoes';

/** Camada API do Painel de Fatias (ADR-0005): só HttpClient e URL, sem regra nem signal. Só leitura (o POST de atualizar apenas descarta o guardado). */
@Injectable({ providedIn: 'root' })
export class FatiasApiService {
  private readonly http = inject(HttpClient);

  /** O corpo já traz página e totais; os headers `X-*` vão na requisição por contrato (ADR-0002). */
  listar(filtro: FiltroFatias, pedido: PedidoDePagina, silenciosa = false): Promise<PainelLista> {
    let params = new HttpParams().set('aba', filtro.aba);
    if (filtro.fatia) params = params.set('fatia', filtro.fatia);
    if (filtro.projeto) params = params.set('projeto', filtro.projeto);
    if (filtro.aplicacoes?.length) params = params.set('aplicacoes', filtro.aplicacoes.join(','));
    if (filtro.sort) params = params.set('sort', filtro.sort);
    if (filtro.order) params = params.set('order', filtro.order);

    return firstValueFrom(this.http.get<PainelLista>(FATIAS, { params, headers: cabecalhosDePaginacao(pedido), ...(silenciosa ? { context: emSilencio() } : {}) }));
  }

  async atualizar(aplicacaoId: string): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${APLICACOES}/${aplicacaoId}/fatias/atualizar`, null));
  }

  gaveta(aplicacaoId: string, codigo: string): Promise<Gaveta> {
    return firstValueFrom(this.http.get<Gaveta>(`${APLICACOES}/${aplicacaoId}/fatias/${encodeURIComponent(codigo)}`));
  }

  /** Decisões da P2 (202 + ações pedidas): a Esteira só registra; quem executa no GitLab é a P2b. */
  abrirReview(aplicacaoId: string, codigo: string): Promise<AcoesPedidas> {
    return this.decidir(aplicacaoId, codigo, 'review', null);
  }

  aprovar(aplicacaoId: string, codigo: string): Promise<AcoesPedidas> {
    return this.decidir(aplicacaoId, codigo, 'aprovar', null);
  }

  reprovar(aplicacaoId: string, codigo: string, comentario: string): Promise<AcoesPedidas> {
    return this.decidir(aplicacaoId, codigo, 'reprovar', { comentario });
  }

  /** Reabrir a MR fechada pela reprovação (P2c): POST sem corpo, 202 com a Ação pedida. */
  reabrir(aplicacaoId: string, codigo: string): Promise<AcoesPedidas> {
    return this.decidir(aplicacaoId, codigo, 'reabrir', null);
  }

  /** Prorroga o preview: roda de novo o pipeline de preview com a validade pedida (até 365 dias). 202. */
  prorrogarPreview(aplicacaoId: string, codigo: string, dias: number): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${APLICACOES}/${aplicacaoId}/fatias/${encodeURIComponent(codigo)}/preview/prorrogar`, { dias }));
  }

  /** Apaga o preview agora (pipeline preview-destroy); a MR continua aberta. 202. */
  apagarPreview(aplicacaoId: string, codigo: string): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${APLICACOES}/${aplicacaoId}/fatias/${encodeURIComponent(codigo)}/preview/apagar`, null));
  }

  private decidir(aplicacaoId: string, codigo: string, rota: string, corpo: { comentario: string } | null): Promise<AcoesPedidas> {
    return firstValueFrom(this.http.post<AcoesPedidas>(`${APLICACOES}/${aplicacaoId}/fatias/${encodeURIComponent(codigo)}/${rota}`, corpo));
  }

  /** Reexecutar uma Ação `falhou` (P2b): POST sem corpo, 202 com a Ação nova. */
  reexecutar(aplicacaoId: string, codigo: string, acaoId: string): Promise<AcoesPedidas> {
    return firstValueFrom(
      this.http.post<AcoesPedidas>(`${APLICACOES}/${aplicacaoId}/fatias/${encodeURIComponent(codigo)}/acoes/${encodeURIComponent(acaoId)}/reexecutar`, null),
    );
  }

  /** Liberar depois (E7b): 202; sem smoke nem ZAP. Corpo vazio quando não há motivo de autoaprovação. */
  liberarDepois(aplicacaoId: string, codigo: string, motivoAutoaprovacao?: string | null): Promise<FatiaLiberadaDepois> {
    const corpo = motivoAutoaprovacao ? { motivoAutoaprovacao } : {};
    return firstValueFrom(this.http.post<FatiaLiberadaDepois>(`${APLICACOES}/${aplicacaoId}/fatias/${encodeURIComponent(codigo)}/liberar`, corpo));
  }

  /** Excluir a Fatia aguardando (E7b): 200 com estado `excluida`; motivo obrigatório. */
  excluir(aplicacaoId: string, codigo: string, motivo: string): Promise<FatiaExcluida> {
    return firstValueFrom(this.http.post<FatiaExcluida>(`${APLICACOES}/${aplicacaoId}/fatias/${encodeURIComponent(codigo)}/excluir`, { motivo }));
  }

  /** Pedir a limpeza de novo (E8): POST sem corpo; a Esteira reenvia (idempotente) a issue "Limpeza da Fatia <código>". */
  pedirLimpeza(aplicacaoId: string, codigo: string): Promise<FatiaExcluida> {
    return firstValueFrom(this.http.post<FatiaExcluida>(`${APLICACOES}/${aplicacaoId}/fatias/${encodeURIComponent(codigo)}/limpeza`, null));
  }

  hotfixes(aplicacaoId: string): Promise<Hotfixes> {
    return firstValueFrom(this.http.get<Hotfixes>(`${APLICACOES}/${aplicacaoId}/hotfixes`));
  }
}
