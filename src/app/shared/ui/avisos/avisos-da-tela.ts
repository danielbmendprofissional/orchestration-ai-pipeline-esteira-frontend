import { Injectable, signal } from '@angular/core';

/** O que o sino guarda de um aviso: o suficiente para reler (e agir) depois que ele saiu da tela. */
export interface AvisoGuardado {
  chave: string;
  titulo: string;
  texto: string;
  tom: 'bad' | 'run' | 'cinza';
  acao: string | null;
  link: string | null;
  /** A condição que gerou o aviso já acabou. */
  terminou: boolean;
  /** Clica no botão do aviso original; nulo quando ele já não existe. */
  agir: (() => void) | null;
}

/** Os avisos de uma tela (cada page provê o seu): fica aqui o que a pessoa ainda não tratou. */
@Injectable()
export class AvisosDaTela {
  private readonly lista = signal<readonly AvisoGuardado[]>([]);
  readonly guardados = this.lista.asReadonly();

  guardar(aviso: AvisoGuardado): void {
    this.lista.update((l) => (l.some((a) => a.chave === aviso.chave) ? l.map((a) => (a.chave === aviso.chave ? aviso : a)) : [aviso, ...l]));
  }

  encerrar(chave: string): void {
    this.lista.update((l) => l.map((a) => (a.chave === chave ? { ...a, terminou: true, agir: null } : a)));
  }

  tirar(chave: string): void {
    this.lista.update((l) => l.filter((a) => a.chave !== chave));
  }
}
