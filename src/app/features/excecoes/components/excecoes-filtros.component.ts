import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch } from '@ng-icons/lucide';
import { GRUPOS } from '../excecoes.apresentacao';
import type { MudancaDeFiltro } from '../excecoes.service';
import type { AplicacaoDaLista, Contagens, FiltroDeExcecoes } from '../excecoes.tipos';

const ATRASO_DA_BUSCA_MS = 300;
const SELECT =
  'h-9 max-w-full rounded-lg border border-line-strong bg-surface-1 px-3 text-sm text-fg-2 shadow-edge hover:bg-surface-2 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';
const CHIP =
  'inline-flex h-8 items-center gap-1.5 rounded-full border border-line-strong bg-surface-1 px-3 text-2xs font-semibold text-fg-2 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg aria-pressed:border-brand-hover aria-pressed:bg-brand-soft aria-pressed:text-fg';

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
    <div class="flex flex-wrap items-center gap-2">
      <label class="flex h-9 min-w-0 flex-[1_1_16rem] items-center gap-2 rounded-lg border border-line-strong bg-surface-1 px-3 text-fg-muted shadow-edge focus-within:border-brand-hover focus-within:shadow-focus sm:max-w-[22rem]">
        <ng-icon name="lucideSearch" size="16" aria-hidden="true" />
        <input
          type="search"
          data-testid="filtro-busca"
          aria-label="Buscar exceção"
          placeholder="Buscar por achado, regra, CVE ou código"
          class="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-dim"
          [value]="filtro().busca ?? ''"
          (input)="digitou($any($event.target).value)"
        />
      </label>
      <select data-testid="filtro-aplicacao" aria-label="Aplicação" [class]="select" (change)="filtrar.emit({ aplicacaoId: valor($event) || undefined })">
        <option value="" [selected]="!filtro().aplicacaoId">Todas as aplicações</option>
        @for (a of aplicacoes(); track a.id) {
          <option [value]="a.id" [selected]="a.id === filtro().aplicacaoId">{{ a.nome }}</option>
        }
      </select>
    </div>

    <div role="group" aria-label="Situação da exceção" class="mt-3 flex flex-wrap items-center gap-2">
      @for (g of grupos; track g.id) {
        <button type="button" data-testid="aba" [class]="chip" [attr.aria-pressed]="filtro().grupo === g.id" (click)="filtrar.emit({ grupo: g.id })">
          {{ g.rotulo }} <span class="font-mono font-normal text-fg-muted">{{ contagem(g.id) }}</span>
        </button>
      }
    </div>
  `,
})
export class ExcecoesFiltrosComponent {
  readonly filtro = input.required<FiltroDeExcecoes>();
  readonly contagens = input.required<Contagens | Record<string, number | string>>();
  readonly aplicacoes = input<AplicacaoDaLista[]>([]);
  readonly filtrar = output<MudancaDeFiltro>();

  protected readonly select = SELECT;
  protected readonly chip = CHIP;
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
