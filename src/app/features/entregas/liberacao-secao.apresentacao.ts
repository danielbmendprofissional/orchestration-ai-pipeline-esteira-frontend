import { fatiasMarcaveis } from './entregas.apresentacao';
import type { Entrega, EntregaFluxo } from './entregas.tipos';

export const MOTIVO_DO_LIBERAR_DESATIVADO = 'Requer o papel Aprovador de negócio (ou MOR); quem abriu o Fluxo não libera (exceto o MOR).';
export const MOTIVO_DA_FATIA_EM_DOIS_FLUXOS = 'Uma Fatia api + frontend só é liberada quando os dois Fluxos estão em produção.';

export type SituacaoDaFatia = 'marcavel' | 'sem-flag' | 'espera-fluxos' | 'decidida';
export interface FatiaDaLiberacao {
  codigo: string;
  projetos: string[];
  situacao: SituacaoDaFatia;
}

const vivos = (e: Pick<Entrega, 'fluxos'>): EntregaFluxo[] => e.fluxos.filter((f) => f.estado !== 'superado');

/** Fatias da Entrega, uma linha por código, na ordem dos Fluxos (a ordem API → front é da API; aqui só se mostra). */
export function fatiasDaLiberacao(entrega: Entrega): FatiaDaLiberacao[] {
  const marcaveis = fatiasMarcaveis(entrega);
  const linhas: FatiaDaLiberacao[] = [];
  for (const fluxo of vivos(entrega)) {
    for (const fatia of fluxo.fatias) {
      const existente = linhas.find((l) => l.codigo === fatia.codigo);
      if (existente) {
        if (!existente.projetos.includes(fluxo.projeto.nome)) existente.projetos.push(fluxo.projeto.nome);
        continue;
      }
      const liberacao = fatia.liberacao;
      let situacao: SituacaoDaFatia;
      if (!fatia.comFlag || liberacao?.semFlag) situacao = 'sem-flag';
      else if (marcaveis.includes(fatia.codigo)) situacao = 'marcavel';
      else if (liberacao?.estado === 'aguardando') situacao = 'espera-fluxos';
      else situacao = 'decidida';
      linhas.push({ codigo: fatia.codigo, projetos: [fluxo.projeto.nome], situacao });
    }
  }
  return linhas;
}

/** Liberar é da Entrega: habilita quando algum Fluxo vivo traz `podeLiberar` (a tela nunca decide papel). */
export const podeLiberar = (entrega: Pick<Entrega, 'fluxos'>): boolean => vivos(entrega).some((f) => !!f.permissoes?.podeLiberar);

/** Autoaprovação do MOR (E3): algum Fluxo vivo avisa que a decisão será autoaprovada; a gaveta então pede o motivo. */
export const seraAutoaprovacaoDaLiberacao = (entrega: Pick<Entrega, 'fluxos'>): boolean => vivos(entrega).some((f) => !!f.permissoes?.seraAutoaprovacao);
