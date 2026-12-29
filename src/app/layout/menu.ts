import type { Routes } from '@angular/router';
import { perfilPermite, type RotaData } from '../shared/guards/rota-data';

export interface ItemMenu {
  rotulo: string;
  icone: string;
  caminho: string;
  /** Submenu: aparece recuado abaixo do item anterior. */
  filho?: boolean;
}

/**
 * Monta o menu dos metadados das rotas (`data.menu`). O mesmo `data.perfis` que o `perfilGuard` confere
 * filtra o item: quem não abre a rota também não a vê no menu. Feature nova só declara a rota.
 */
export function itensDeMenu(rotas: Routes, perfisDoUsuario: readonly string[],
  featureLigada: (codigo: string) => boolean = () => false,
  podeVer: () => boolean = () => true,
  prefixo = '',
): ItemMenu[] {
  return rotas.flatMap((rota) => {
    const segmento = rota.path ?? '';
    const caminho = segmento ? `${prefixo}/${segmento}` : prefixo || '/';
    const data = (rota.data ?? {}) as RotaData;

    // Flag desligado (ou sem função de flags) esconde a rota e os filhos, como o `featureGuard` a barra.
    if (data.feature && !featureLigada(data.feature)) return [];

    if (data.requer && !featureLigada(data.requer)) return [];

    // `featurePapel` ligado: só quem a API disse que pode ver (`podeVer`); o front só lê o booleano.
    if (data.featurePapel && featureLigada(data.featurePapel) && !podeVer()) return [];

    // Rota restrita esconde também os filhos: quem não abre o pai não vê o filho (o guard do pai o barraria).
    if (!perfilPermite(data.perfis, perfisDoUsuario)) return [];

    const proprio: ItemMenu[] = data.menu ? [{ ...data.menu, caminho }] : [];
    const filhos = rota.children ? itensDeMenu(rota.children, perfisDoUsuario, featureLigada, podeVer, caminho === '/' ? '' : caminho) : [];
    return [...proprio, ...filhos];
  });
}
