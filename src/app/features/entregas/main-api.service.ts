import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { emSilencio } from '../../core/http/silenciosa';

export interface MainDoProjeto {
  projetoId: string;
  nome: string;
  repositorio: string;
  estado: 'verde' | 'rodando' | 'manual' | 'falhou' | 'sem-pipeline' | 'indisponivel';
  link?: string | null;
}

/** Camada API: como está a pipeline da main de cada Projeto da Aplicação. */
@Injectable({ providedIn: 'root' })
export class MainApiService {
  private readonly http = inject(HttpClient);

  async obter(aplicacaoId: string): Promise<MainDoProjeto[]> {
    const url = `/api/v1/aplicacoes/${encodeURIComponent(aplicacaoId)}/main`;
    const lista = await firstValueFrom(
      this.http.get<MainDoProjeto[]>(url, { context: emSilencio() }),
    );
    return Array.isArray(lista) ? lista : [];
  }
}
