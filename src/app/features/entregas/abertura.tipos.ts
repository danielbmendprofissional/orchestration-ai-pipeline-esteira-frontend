import type { components } from '../../core/api/esteira-api';

/** Tipos da Abertura (E1a): aliases do contrato gerado (nunca interface própria de payload). */
type Esquemas = components['schemas'];

export type Abertura = Esquemas['AberturaDto'];
export type ProjetoDaAbertura = Esquemas['ProjetoDaAberturaDto'];
export type FatiaDaAbertura = Esquemas['FatiaDaAberturaDto'];
export type AvisosDaAbertura = Esquemas['AvisosDaAberturaDto'];
export type PedidoDeAbertura = Esquemas['AbrirEntregaRequest'];

export type TipoDaMudanca = 'minor' | 'major';

/** Um Fluxo como a tela o mostra: um Projeto, as Fatias selecionadas que ele leva e a versão prevista (ADR-0023). */
export interface FluxoDaAbertura {
  projeto: ProjetoDaAbertura;
  fatias: FatiaDaAbertura[];
  major: boolean;
  /** `X.Y.Z` calculada sobre `versaoEmProducao`; o número definitivo só nasce na confirmação em produção. */
  versaoPrevista: string;
}

/** Recusa da API que a tela trata como bloqueio do botão (ADR-0022/0023/0025): `falta` é o texto curto do `title`. */
export interface BloqueioDaAbertura {
  codigo: string;
  mensagem: string;
  falta: string;
}

/** 201 sem `Location`: a Entrega abriu, só não dá para dizer o id. */
export class AberturaSemLocalizacao extends Error {
  constructor() {
    super('A API abriu a Entrega mas não informou o Location.');
  }
}
