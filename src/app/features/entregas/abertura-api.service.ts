import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AberturaSemLocalizacao } from './abertura.tipos';
import type { Abertura, PedidoDeAbertura } from './abertura.tipos';

// Reexporta: a classe mora em abertura.tipos.ts porque o build de preview troca este arquivo inteiro.
export { AberturaSemLocalizacao };

const APLICACOES = '/api/v1/aplicacoes';

/** Camada API da Abertura (E1a, ADR-0005): só HttpClient e URL. A API omite campo nulo; aqui ausente vira `null` ou lista vazia. */
@Injectable({ providedIn: 'root' })
export class AberturaApiService {
  private readonly http = inject(HttpClient);

  async obter(aplicacaoId: string): Promise<Abertura> {
    const c = await firstValueFrom(this.http.get<Abertura>(`${APLICACOES}/${encodeURIComponent(aplicacaoId)}/abertura`));
    return {
      ...c,
      projetos: (c.projetos ?? []).map((p) => ({ ...p, repositorio: p.repositorio ?? null, versaoEmProducao: p.versaoEmProducao ?? null, dependeDe: p.dependeDe ?? [] })),
      fatias: (c.fatias ?? []).map((f) => ({ ...f, projetos: f.projetos ?? [], risco: f.risco ?? null, dependeDe: f.dependeDe ?? [], entregaId: f.entregaId ?? null })),
      avisos: {
        vaoJunto: (c.avisos?.vaoJunto ?? []).map((v) => ({ ...v, arrasta: v.arrasta ?? [] })),
        limpezasPendentes: (c.avisos?.limpezasPendentes ?? []).map((l) => ({ ...l, itens: l.itens ?? [] })),
        dependenciaNaoPublicada: c.avisos?.dependenciaNaoPublicada ?? [],
        jaEmProducao: c.avisos?.jaEmProducao ?? [],
      },
    };
  }

  /** `201` com `Location: /api/v1/entregas/<id>` e sem corpo: o id sai do cabeçalho. */
  async abrir(aplicacaoId: string, pedido: PedidoDeAbertura): Promise<string> {
    const resposta = await firstValueFrom(
      this.http.post<void>(`${APLICACOES}/${encodeURIComponent(aplicacaoId)}/entregas`, pedido, { observe: 'response' }),
    );
    const id = resposta.headers.get('Location')?.replace(/\/+$/, '').split('/').pop();
    if (!id) throw new AberturaSemLocalizacao();
    return id;
  }
}
