import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { AtalhoDecidido, Entrega, EntregaEtapa, EtapaDecidida, LiberacaoDecidida, OrdemDoAtalho, PermissoesDoFluxo } from './entregas.tipos';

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
        // E4: a API sem `Features:E4` omite os campos novos; ausente vira o default da E3.
        estado: f.estado ?? 'em-andamento',
        posicaoNaFila: f.posicaoNaFila ?? null,
        ocupadoPor: f.ocupadoPor ?? null,
        superadoPor: f.superadoPor ?? null,
        // E7: a API sem `Features:E7` omite `liberacao` e `flagsDeProducao`.
        flagsDeProducao: f.flagsDeProducao ?? [],
        permissoes: f.permissoes ? { podeSubstituir: false, podeReexecutar: false, podeLiberar: false, podeDesligar: false, podeReaplicar: false, ...f.permissoes } : SEM_PERMISSAO,
        fatias: (f.fatias ?? []).map((x) => ({ ...x, flagLigadoNoQaAteOProximoDeploy: x.flagLigadoNoQaAteOProximoDeploy ?? false, liberacao: x.liberacao ?? null })),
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
            tentativas: e.tentativas ?? 0,
            deploys: e.deploys ?? [],
            podeReexecutar: e.podeReexecutar ?? false,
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

  /** E4c: o Fluxo da fila toma o `hml` e o ocupante vira Superado (204). Motivo obrigatório. */
  async substituir(entregaId: string, fluxoId: string, motivo: string): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${ENTREGAS}/${encodeURIComponent(entregaId)}/fluxos/${encodeURIComponent(fluxoId)}/substituir`, { motivo }));
  }

  /** E4c: reexecuta a Etapa `falhou` (por Etapa, nunca por Destino). `reconstruir: true` só vai quando marcado: sem ele a API decide. */
  async reexecutar(entregaId: string, fluxoId: string, etapa: string, reconstruir: boolean): Promise<void> {
    const url = `${ENTREGAS}/${encodeURIComponent(entregaId)}/fluxos/${encodeURIComponent(fluxoId)}/etapas/${encodeURIComponent(etapa)}/reexecutar`;
    await firstValueFrom(this.http.post<void>(url, reconstruir ? { reconstruir: true } : {}));
  }

  /** E7c: libera as Fatias marcadas (lista vazia é permitida: conclui sem liberar nada). Motivo só na autoaprovação. 202. */
  liberar(entregaId: string, fatias: string[], motivo?: string | null): Promise<LiberacaoDecidida> {
    return firstValueFrom(this.http.post<LiberacaoDecidida>(`${ENTREGAS}/${encodeURIComponent(entregaId)}/liberacao`, motivo ? { fatias, motivo } : { fatias }));
  }

  /** E7c: reexecuta a Liberação da Fatia em `falha-ao-liberar`. 202. */
  reexecutarLiberacao(entregaId: string, codigoFatia: string): Promise<LiberacaoDecidida> {
    return firstValueFrom(this.http.post<LiberacaoDecidida>(`${ENTREGAS}/${encodeURIComponent(entregaId)}/fatias/${encodeURIComponent(codigoFatia)}/liberacao/reexecutar`, null));
  }
}

function enviar(http: HttpClient, entregaId: string, fluxoId: string, etapa: string, acao: string, corpo: { motivo?: string }): Promise<EtapaDecidida> {
  const url = `${ENTREGAS}/${encodeURIComponent(entregaId)}/fluxos/${encodeURIComponent(fluxoId)}/etapas/${encodeURIComponent(etapa)}/${acao}`;
  return firstValueFrom(http.post<EtapaDecidida>(url, corpo));
}
