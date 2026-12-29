import { TestBed } from '@angular/core/testing';
import type { FatiaDoPainel } from '../fatias.tipos';
import { FatiaOperacoesComponent } from './fatia-operacoes.component';
import { FatiasTabelaComponent } from './fatias-tabela.component';

const SAIDAS = ['liberar', 'excluir', 'reexecutarLiberacao', 'reaplicar', 'desligar', 'pedirLimpeza'] as const;

/** A tabela resumida das `itens` e, para cada uma, o que a gaveta dela oferece (num bloco com o `data-codigo`). */
export function montarOperacoes(itens: FatiaDoPainel[], entradas: Record<string, unknown> = {}) {
  const raiz = document.createElement('div');
  const tabela = TestBed.createComponent(FatiasTabelaComponent);
  tabela.componentRef.setInput('itens', itens);
  tabela.detectChanges();
  raiz.append(tabela.nativeElement);
  const eventos: string[] = [];
  for (const item of itens) {
    const f = TestBed.createComponent(FatiaOperacoesComponent);
    f.componentRef.setInput('fatia', item);
    for (const [k, v] of Object.entries(entradas)) f.componentRef.setInput(k, v);
    for (const nome of SAIDAS) f.componentInstance[nome].subscribe((x) => eventos.push(`${nome}:${x.codigo}`));
    f.detectChanges();
    const bloco = document.createElement('div');
    bloco.dataset['codigo'] = item.codigo;
    bloco.append(f.nativeElement);
    raiz.append(bloco);
  }
  return { raiz, eventos };
}
