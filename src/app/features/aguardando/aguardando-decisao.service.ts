import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, Injector, inject } from '@angular/core';
import { errosDaResposta } from '../../core/http/erro-api';
import { fatiasMarcaveis } from '../entregas/entregas.apresentacao';
import { EntregasApiService } from '../entregas/entregas-api.service';
import type { EntregaFluxo } from '../entregas/entregas.tipos';
import { ExcecoesApiService } from '../excecoes/excecoes-api.service';
import { FatiasApiService } from '../fatias/fatias-api.service';
import type { ItemDaCaixa } from './aguardando.tipos';

export type AcaoDaFolha = 'aprovar' | 'reprovar' | 'confirmar' | 'liberar' | 'abrir-entrega';
export type ResultadoDaDecisao = { resultado: 'feita' } | { resultado: 'ja-decidida' } | { resultado: 'erro'; mensagem: string };

const GENERICO = 'Não foi possível concluir a decisão. Tente de novo.';
const JA_DECIDIDA = { resultado: 'ja-decidida' } as const;
/** Códigos que a tela de origem já trata como "estado mudou por outra pessoa" (E3, E4, E7c, Exceções). */
const CODES_DE_ESTADO_VELHO = [
  'aprovacao.estado-invalido', 'atalho.etapa-ja-decidida', 'liberacao.ja-decidida', 'liberacao.entrega-nao-publicada', 'excecao.estado-invalido',
];

/**
 * Decisão pela folha (E3b.6): sem regra própria — traduz o item da caixa na chamada que a tela de origem já faz (mesmos serviços de
 * API, mesmas permissões, que a API valida). O que a API disser sobre estado velho vira "já decidida".
 */
@Injectable({ providedIn: 'root' })
export class AguardandoDecisaoService {
  private readonly injector = inject(Injector);
  // Resolvidos só ao decidir: a tela da caixa não paga por eles (nem exige HttpClient) enquanto ninguém decide.
  private get entregas() { return this.injector.get(EntregasApiService); }
  private get excecoes() { return this.injector.get(ExcecoesApiService); }
  private get fatias() { return this.injector.get(FatiasApiService); }

  async decidir(item: ItemDaCaixa, acao: AcaoDaFolha, motivo: string): Promise<ResultadoDaDecisao> {
    const [, id = '', etapa = ''] = item.id.split(':');
    const texto = motivo.trim();
    try {
      switch (item.tipo) {
        case 'aprovar-etapa':
          return await this.etapa(id, etapa, acao, texto);
        case 'confirmar-producao':
          return await this.confirmar(id, texto);
        case 'liberar-fatias':
          return await this.liberar(id, texto);
        case 'aprovar-fatia':
          if (acao === 'reprovar') await this.fatias.reprovar(id, etapa, texto);
          else await this.fatias.aprovar(id, etapa);
          return { resultado: 'feita' };
        case 'aprovar-excecao':
          if (acao === 'reprovar') await this.excecoes.reprovar(id, texto);
          else await this.excecoes.aprovar(id, texto || undefined);
          return { resultado: 'feita' };
        default:
          return { resultado: 'erro', mensagem: GENERICO };
      }
    } catch (erro) {
      return resultadoDoErro(erro);
    }
  }

  private async etapa(entregaId: string, etapa: string, acao: AcaoDaFolha, motivo: string): Promise<ResultadoDaDecisao> {
    const entrega = await this.entregas.obter(entregaId);
    // O item é da Entrega e da Etapa, não de um Fluxo: a decisão vale para todos os Fluxos que ainda esperam essa Etapa.
    const chave = acao === 'reprovar' ? 'podeReprovar' : 'podeAprovar';
    const fluxos = entrega.fluxos.filter((f) => vale(f, chave) && f.etapas.some((e) => e.etapa === etapa && e.estado === 'aguardando-aprovacao'));
    if (!fluxos.length) return JA_DECIDIDA;
    for (const fluxo of fluxos) {
      if (acao === 'reprovar') await this.entregas.reprovar(entregaId, fluxo.id, etapa, motivo);
      else await this.entregas.aprovar(entregaId, fluxo.id, etapa, motivo || null);
    }
    return { resultado: 'feita' };
  }

  private async confirmar(entregaId: string, motivo: string): Promise<ResultadoDaDecisao> {
    const entrega = await this.entregas.obter(entregaId);
    const fluxos = entrega.fluxos.filter((f) => vale(f, 'podeConfirmarProducao')
      && f.etapas.some((e) => e.etapa === 'prd' && e.estado === 'aguardando-aprovacao' && !e.confirmadaEm));
    if (!fluxos.length) return JA_DECIDIDA;
    for (const fluxo of fluxos) await this.entregas.confirmar(entregaId, fluxo.id, motivo || null);
    return { resultado: 'feita' };
  }

  private async liberar(entregaId: string, motivo: string): Promise<ResultadoDaDecisao> {
    const marcaveis = fatiasMarcaveis(await this.entregas.obter(entregaId));
    if (!marcaveis.length) return JA_DECIDIDA;
    await this.entregas.liberar(entregaId, marcaveis, motivo || null);
    return { resultado: 'feita' };
  }
}

/** Mesmo recorte da caixa na API: Fluxo vivo (não superado) em que a pessoa pode a ação; o item é da Entrega, não de um Fluxo. */
function vale(fluxo: EntregaFluxo, chave: 'podeAprovar' | 'podeReprovar' | 'podeConfirmarProducao'): boolean {
  return fluxo.estado !== 'superado' && (fluxo.permissoes ? !!fluxo.permissoes[chave] : true);
}

function resultadoDoErro(erro: unknown): ResultadoDaDecisao {
  if (erro instanceof HttpErrorResponse && erro.status === 404) return JA_DECIDIDA;
  const primeiro = errosDaResposta(erro)[0];
  if (primeiro?.code && CODES_DE_ESTADO_VELHO.includes(primeiro.code)) return JA_DECIDIDA;
  return { resultado: 'erro', mensagem: primeiro?.message || GENERICO };
}
