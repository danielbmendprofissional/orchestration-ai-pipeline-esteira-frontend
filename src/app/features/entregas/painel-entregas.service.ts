import { Injectable, computed, inject, signal } from '@angular/core';
import { PainelDeEntregasApiService } from './painel-entregas-api.service';
import type { EstadoDoPainel, PainelDeEntregas } from './painel-entregas.tipos';

const soma = (xs: ArrayLike<number | string>) => Array.from(xs).reduce<number>((t, x) => t + Number(x), 0);

/** Sem nada para mostrar: nenhuma Entrega aberta, nada publicado nem decidido no gate, nenhum Ambiente. */
function semDado(p: PainelDeEntregas): boolean {
  return (
    Number(p.indicadores.abertas.total) === 0 &&
    Number(p.indicadores.bloqueadasOuComFalha.total) === 0 &&
    Number(p.indicadores.aguardandoVoce?.total ?? 0) === 0 &&
    soma(p.publicacoesPorSemana.map((s) => s.total)) === 0 &&
    soma(p.gatePorSemana.map((s) => Number(s.liberado) + Number(s.bloqueado))) === 0 &&
    p.ambientes.length === 0
  );
}

/**
 * Domínio do painel de indicadores (X2). Lê ao abrir, ao mudar filtro e no Atualizar; enquanto lê (ou depois de erro) não guarda
 * o painel anterior, para que número antigo nunca apareça como atual. Resposta de consulta velha é descartada.
 */
@Injectable({ providedIn: 'root' })
export class PainelDeEntregasService {
  private readonly api = inject(PainelDeEntregasApiService);

  private readonly lido = signal<PainelDeEntregas | null>(null);
  private readonly falhou = signal(false);
  private carga = 0;

  readonly dados = this.lido.asReadonly();
  readonly estado = computed<EstadoDoPainel>(() => {
    const p = this.lido();
    if (this.falhou()) return 'erro';
    if (!p) return 'carregando';
    return semDado(p) ? 'vazio' : 'ok';
  });

  reiniciar(): void {
    this.carga++;
    this.lido.set(null);
    this.falhou.set(false);
  }

  async carregar(aplicacaoIds: string[] = []): Promise<void> {
    const minha = ++this.carga;
    this.lido.set(null);
    this.falhou.set(false);
    try {
      const painel = await this.api.obter(aplicacaoIds);
      if (minha === this.carga) this.lido.set(painel);
    } catch {
      if (minha === this.carga) this.falhou.set(true);
    }
  }
}
