import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideLock, lucideMonitor, lucideServer, lucideTriangleAlert } from '@ng-icons/lucide';
import { fatiaTravada } from '../../entregas/abertura.apresentacao';
import { rotuloDoProjeto, vencidaDaLinha } from '../fatias.apresentacao';
import { OrdenarColuna, ariaDe, sentidoDe, type Ordem } from '../../../shared/ui/ordenar/ordenar';
import { liberacaoDaLinha, type ColunaOrdenavel, type FatiaDoPainel } from '../fatias.tipos';
import { EstadoBadgeComponent } from './estado-badge.component';

/**
 * Lista de Fatias do Painel, resumida: a linha inteira abre a gaveta e o botão "Abrir" é o alvo de teclado; o resto
 * (progresso, avisos, decisões) fica na gaveta. Todo texto vem do GitLab e entra só por interpolação.
 */
@Component({
  selector: 'est-fatias-tabela',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, EstadoBadgeComponent, OrdenarColuna],
  providers: [provideIcons({ lucideChevronRight, lucideLock, lucideMonitor, lucideServer, lucideTriangleAlert })],
  template: `
    <table class="clic">
      <caption class="sr-only">Fatias do Painel</caption>
      <thead>
        <tr>
          @if (selecionavel()) {
            <th scope="col"><span class="sr-only">Selecionar</span></th>
          }
          <th scope="col" [attr.aria-sort]="aria(ordem(), 'codigo')"><est-ordenar [sentido]="sentido(ordem(), 'codigo')" (alternar)="ordenar.emit('codigo')">Fatia</est-ordenar></th>
          @if (mostrarAplicacao()) {
            <th scope="col" [attr.aria-sort]="aria(ordem(), 'aplicacao')"><est-ordenar [sentido]="sentido(ordem(), 'aplicacao')" (alternar)="ordenar.emit('aplicacao')">Aplicação</est-ordenar></th>
          }
          <th scope="col" [attr.aria-sort]="aria(ordem(), 'projeto')"><est-ordenar [sentido]="sentido(ordem(), 'projeto')" (alternar)="ordenar.emit('projeto')">Projeto</est-ordenar></th>
          <th scope="col" [attr.aria-sort]="aria(ordem(), 'risco')"><est-ordenar [sentido]="sentido(ordem(), 'risco')" (alternar)="ordenar.emit('risco')">Risco</est-ordenar></th>
          <th scope="col" [attr.aria-sort]="aria(ordem(), 'estado')"><est-ordenar [sentido]="sentido(ordem(), 'estado')" (alternar)="ordenar.emit('estado')">Estado</est-ordenar></th>
          <th scope="col"><span class="sr-only">Abrir detalhes</span></th>
        </tr>
      </thead>
      <tbody>
        @for (f of itens(); track f.aplicacaoId + f.codigo) {
          <!-- o clique na linha é só conveniência de mouse; o teclado usa o botão Abrir -->
          <tr data-testid="fatia-linha" [attr.data-codigo]="f.codigo" (click)="abrir.emit(f)">
            @if (selecionavel()) {
              <td class="chk" (click)="$event.stopPropagation()">
                @if (f.entregaId) {
                  <span class="sr-only">Em Entrega</span>
                } @else {
                  <input
                    type="checkbox"
                    data-testid="fatia-selecao"
                    [attr.aria-label]="'Selecionar ' + f.codigo"
                    [checked]="travada(f) || selecionadas().has(f.aplicacaoId + f.codigo)"
                    [disabled]="travada(f) || travadaPorOutraAplicacao(f)"
                    [attr.title]="titulo(f)"
                    (change)="alternar.emit(f)"
                  />
                }
              </td>
            }
            <td>
              <span class="cod">{{ f.codigo }}</span><span class="tt">{{ f.titulo }}</span>
              @if (f.flag === false) {
                <span class="tag" title="Sem flag: vira Liberada ao chegar a produção"><ng-icon name="lucideLock" size="12" aria-hidden="true" />sem flag</span>
              }
              @if (f.entregaId) {
                <span data-testid="fatia-em-entrega" class="tag">Em Entrega</span>
              }
              @if (f.formatoAnterior) {
                <span class="tag">formato anterior ao padrão</span>
              }
              @if (alerta(f); as texto) {
                <span data-testid="fatia-alerta" class="alerta" role="img" [attr.aria-label]="texto" [attr.title]="texto"><ng-icon name="lucideTriangleAlert" size="14" aria-hidden="true" /></span>
              }
            </td>
            @if (mostrarAplicacao()) {
              <td class="app">{{ f.aplicacao }}</td>
            }
            <td>
              <span class="proj">
                @for (r of f.repositorios; track r) {
                  <span class="chip"><ng-icon [name]="r === 'frontend' ? 'lucideMonitor' : 'lucideServer'" aria-hidden="true" />{{ rotulo(r) }}</span>
                }
              </span>
            </td>
            <td><span class="risco" [class.alto]="f.risco === 'alto'">{{ f.risco ?? '—' }}</span></td>
            <!-- só a troca de estado é anunciada: o conteúdo muda quando a Fatia muda de estado -->
            <td><div data-testid="estado-live" aria-live="polite"><est-estado-badge [estado]="f.estado" [emCorrecao]="f.emCorrecao" [liberacao]="liberacao(f)?.estado ?? null" /></div></td>
            <td class="dir">
              <button type="button" class="btn g sm" data-testid="fatia-abrir" [attr.aria-label]="'Abrir ' + f.codigo">Abrir<ng-icon name="lucideChevronRight" size="14" aria-hidden="true" /></button>
            </td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class FatiasTabelaComponent {
  readonly itens = input.required<FatiaDoPainel[]>();
  readonly mostrarAplicacao = input(true);
  readonly abrir = output<FatiaDoPainel>();
  readonly ordem = input<Ordem | null>(null);
  readonly ordenar = output<ColunaOrdenavel>();
  protected readonly aria = ariaDe;
  protected readonly sentido = sentidoDe;
  /** E1a: com `Features:E1a` ligada e na aba Prontas, cada linha ganha uma caixa de seleção. */
  readonly selecionavel = input(false);
  /** Chaves (`aplicacaoId + codigo`) das Fatias marcadas. */
  readonly selecionadas = input<ReadonlySet<string>>(new Set());
  /** Aplicação da seleção em curso: as linhas das outras ficam travadas (a Entrega é de uma Aplicação só). */
  readonly aplicacaoDaSelecao = input<string | null>(null);
  readonly alternar = output<FatiaDoPainel>();

  protected readonly liberacao = liberacaoDaLinha;

  protected travada(f: FatiaDoPainel): boolean {
    return fatiaTravada({ codigo: f.codigo, flag: f.flag !== false, emEntrega: !!f.entregaId });
  }

  protected travadaPorOutraAplicacao(f: FatiaDoPainel): boolean {
    const da = this.aplicacaoDaSelecao();
    return da !== null && da !== f.aplicacaoId;
  }

  protected titulo(f: FatiaDoPainel): string | null {
    if (this.travada(f)) return 'Fatia sem flag: vai em toda Entrega do Projeto';
    return this.travadaPorOutraAplicacao(f) ? 'A Entrega é de uma Aplicação só' : null;
  }

  /** Nome acessível do ícone de alerta; o texto do aviso só aparece na gaveta. */
  protected alerta(f: FatiaDoPainel): string | null {
    if (vencidaDaLinha(f)) return 'Fatia vencida; abra para ler';
    return f.aviso ? 'Há um aviso nesta Fatia; abra para ler' : null;
  }

  protected rotulo(repositorio: string): string {
    return rotuloDoProjeto(repositorio);
  }
}
