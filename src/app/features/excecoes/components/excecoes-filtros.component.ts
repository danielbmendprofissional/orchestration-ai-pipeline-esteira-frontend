import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch } from '@ng-icons/lucide';
import { GRUPOS } from '../excecoes.apresentacao';
import type { MudancaDeFiltro } from '../excecoes.service';
import type { AplicacaoDaLista, Contagens, FiltroDeExcecoes } from '../excecoes.tipos';

const ATRASO_DA_BUSCA_MS = 300;
/**
 * Busca, filtro por Aplicação e abas com contador (Aguardando aprovação, Ativas, Vencendo, Vencidas, Encerradas, Todas).
 * Os filtros são do pai (`filtro`); este componente só emite a mudança. Nome de Aplicação entra por interpolação.
 */
@Component({
  selector: 'est-excecoes-filtros',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideSearch })],
  template: `
    <div class="filtrobar">
      <label class="campo">
        <ng-icon class="i" name="lucideSearch" size="16" aria-hidden="true" />
        <input
          type="search"
          data-testid="filtro-busca"
          aria-label="Buscar exceção"
          placeholder="Buscar por achado, regra, CVE ou código"
          [value]="filtro().busca ?? ''"
          (input)="digitou($any($event.target).value)"
        />
      </label>
      <select class="sel" data-testid="filtro-aplicacao" aria-label="Aplicação" (change)="filtrar.emit({ aplicacaoId: valor($event) || undefined })">
        <option value="" [selected]="!filtro().aplicacaoId">Todas as aplicações</option>
        @for (a of aplicacoes(); track a.id) {
          <option [value]="a.id" [selected]="a.id === filtro().aplicacaoId">{{ a.nome }}</option>
        }
      </select>
      <div role="group" aria-label="Situação da exceção" class="contents">
        @for (g of grupos; track g.id) {
          <button type="button" data-testid="aba" class="f" [class.on]="filtro().grupo === g.id" [attr.aria-pressed]="filtro().grupo === g.id" (click)="filtrar.emit({ grupo: g.id })">
            {{ g.rotulo }} <span class="n">{{ contagem(g.id) }}</span>
          </button>
        }
      </div>
    </div>
  `,
})
export class ExcecoesFiltrosComponent {
  readonly filtro = input.required<FiltroDeExcecoes>();
  readonly contagens = input.required<Contagens | Record<string, number | string>>();
  readonly aplicacoes = input<AplicacaoDaLista[]>([]);
  readonly filtrar = output<MudancaDeFiltro>();

  protected readonly grupos = GRUPOS;

  private temporizador: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
  }

  protected contagem(grupo: string): number {
    return Number((this.contagens() as Record<string, number | string>)[grupo] ?? 0);
  }

  protected valor(evento: Event): string {
    return (evento.target as HTMLSelectElement).value;
  }

  /** A busca espera a pessoa parar de digitar; uma consulta por pausa, não por tecla. */
  protected digitou(texto: string): void {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.filtrar.emit({ busca: texto }), ATRASO_DA_BUSCA_MS);
  }
}
