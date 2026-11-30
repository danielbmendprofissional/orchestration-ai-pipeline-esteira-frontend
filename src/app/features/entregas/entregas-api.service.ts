import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { AtalhoDecidido, Entrega, EntregaEtapa, EtapaDecidida, OrdemDoAtalho, PermissoesDoFluxo } from './entregas.tipos';

const ENTREGAS = '/api/v1/entregas';
const SEM_PERMISSAO: PermissoesDoFluxo = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };

/** Camada API da tela da Entrega (ADR-0005): só HttpClient e URL. A API omite campo nulo; aqui ausente vira `null`. */
@Injectable({ providedIn: 'root' })
export class EntregasApiService {
  private readonly http = inject(HttpClient);

  async obter(id: string): Promise<Entrega> {
    const corpo = await firstValueFrom(this.http.get<Entrega>(`${ENTREGAS}/${encodeURIComponent(id)}`));
    return {
      ...corpo,
      vezDe: corpo.vezDe ?? null,
      fluxos: (corpo.fluxos ?? []).map((f) => ({
        ...f,
        permissoes: f.permissoes ?? SEM_PERMISSAO,
        etapas: (f.etapas ?? []).map(
          (e): EntregaEtapa => ({
            ...e,
            codigoFalha: e.codigoFalha ?? null,
            pulada: e.pulada ?? null,
            pipelineUrl: e.pipelineUrl ?? null,
            decididaPor: e.decididaPor ?? null,
            decididaEm: e.decididaEm ?? null,
            motivoDaDecisao: e.motivoDaDecisao ?? null,
            autoaprovacao: e.autoaprovacao ?? false,
            confirmadaEm: e.confirmadaEm ?? null,
          }),
        ),
      })),
    };
  }

  /** E3: `qa` ou `hml` de `aguardando-aprovacao` a `concluido`. Motivo só é obrigatório na autoaprovação (a API valida). */
  aprovar(entregaId: string, fluxoId: string, etapa: string, motivo: string | null): Promise<EtapaDecidida> {
    return enviar(this.http, entregaId, fluxoId, etapa, 'aprovar', motivo ? { motivo } : {});
  }

  /** E3: `qa` ou `hml` a `reprovada`; motivo de 10 a 2000 caracteres. */
  reprovar(entregaId: string, fluxoId: string, etapa: string, motivo: string): Promise<EtapaDecidida> {
    return enviar(this.http, entregaId, fluxoId, etapa, 'reprovar', { motivo });
  }

  /** E3: o Publicador confirma a produção (grava `confirmadaEm`; o estado da `prd` não muda). */
  confirmar(entregaId: string, fluxoId: string, motivo: string | null): Promise<EtapaDecidida> {
    return enviar(this.http, entregaId, fluxoId, 'prd', 'confirmar', motivo ? { motivo } : {});
  }

  /** E3: o Atalho pula `qa` e `hml` do Fluxo (só Publicador ou MOR); com `aceitarBloqueantes` cria as Exceções em lote. */
  usarAtalho(entregaId: string, fluxoId: string, ordem: OrdemDoAtalho): Promise<AtalhoDecidido> {
    return firstValueFrom(this.http.post<AtalhoDecidido>(`${ENTREGAS}/${encodeURIComponent(entregaId)}/fluxos/${encodeURIComponent(fluxoId)}/atalho`, ordem));
  }

}

function enviar(http: HttpClient, entregaId: string, fluxoId: string, etapa: string, acao: string, corpo: { motivo?: string }): Promise<EtapaDecidida> {
  const url = `${ENTREGAS}/${encodeURIComponent(entregaId)}/fluxos/${encodeURIComponent(fluxoId)}/etapas/${encodeURIComponent(etapa)}/${acao}`;
  return firstValueFrom(http.post<EtapaDecidida>(url, corpo));
}
