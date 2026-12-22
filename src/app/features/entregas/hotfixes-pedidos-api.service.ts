import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { AcoesPedidas, HotfixPedido, HotfixPedidoCriado, ListaDeHotfixesPedidos, PedidoDeHotfix } from './hotfixes-pedidos.tipos';

const SEM_PERMISSAO = { podeAprovar: false, podeReprovar: false, podeReabrir: false, podeAbrirEntrega: false, autoaprovacao: false };
const aplicacao = (id: string) => `/api/v1/aplicacoes/${encodeURIComponent(id)}/hotfixes`;

/** Camada API dos Hotfixes pedidos (E3c, ADR-0005): só HttpClient e URL. A API omite campo nulo; aqui ausente vira `null`. */
@Injectable({ providedIn: 'root' })
export class HotfixesPedidosApiService {
  private readonly http = inject(HttpClient);

  /** Pedidos das Aplicações em que a pessoa tem papel (todas, para o MOR). */
  async listar(): Promise<ListaDeHotfixesPedidos> {
    const corpo = await firstValueFrom(this.http.get<ListaDeHotfixesPedidos>('/api/v1/hotfixes'));
    return {
      itens: (corpo.itens ?? []).map(
        (h): HotfixPedido => ({
          ...h,
          linkIssue: h.linkIssue ?? null, projeto: h.projeto ?? null, executor: h.executor ?? null, pedidoPor: h.pedidoPor ?? null, pedidoEm: h.pedidoEm ?? null,
          mr: h.mr ? { ...h.mr, repositorio: h.mr.repositorio ?? null, link: h.mr.link ?? null, statusPipeline: h.mr.statusPipeline ?? null } : null,
          entregaId: h.entregaId ?? null, decisaoEmAndamento: h.decisaoEmAndamento ?? null, permissoes: { ...SEM_PERMISSAO, ...h.permissoes },
        }),
      ),
      avisos: corpo.avisos ?? [],
    };
  }

  /** Pede o hotfix: a Esteira cria a issue no workspace. 200 com o número e o link (a API omite o link nulo). */
  async pedir(aplicacaoId: string, pedido: PedidoDeHotfix): Promise<HotfixPedidoCriado> {
    const c = await firstValueFrom(this.http.post<HotfixPedidoCriado>(aplicacao(aplicacaoId), pedido));
    return { ...c, issue: Number(c.issue), linkIssue: c.linkIssue ?? null };
  }

  /** Aprova a MR `hotfix/*`. O motivo só vai na autoaprovação do MOR. 202. */
  aprovar(aplicacaoId: string, issue: number | string, motivo: string | null): Promise<AcoesPedidas> {
    return firstValueFrom(this.http.post<AcoesPedidas>(`${aplicacao(aplicacaoId)}/${issue}/aprovar`, motivo ? { motivo } : {}));
  }

  /** Reprova a MR com o comentário (1 a 2000 caracteres, validado pela API). 202. */
  reprovar(aplicacaoId: string, issue: number | string, comentario: string): Promise<AcoesPedidas> {
    return firstValueFrom(this.http.post<AcoesPedidas>(`${aplicacao(aplicacaoId)}/${issue}/reprovar`, { comentario }));
  }

  /** Abre a Entrega do pedido Pronto (sem corpo). 201 `{ id }`. */
  async abrirEntrega(aplicacaoId: string, issue: number | string): Promise<string> {
    const c = await firstValueFrom(this.http.post<{ id: string }>(`${aplicacao(aplicacaoId)}/${issue}/entrega`, null));
    return c.id;
  }

  /** Reabre a MR fechada por reprovação (sem corpo). 202. */
  reabrir(aplicacaoId: string, issue: number | string): Promise<AcoesPedidas> {
    return firstValueFrom(this.http.post<AcoesPedidas>(`${aplicacao(aplicacaoId)}/${issue}/reabrir`, null));
  }
}
