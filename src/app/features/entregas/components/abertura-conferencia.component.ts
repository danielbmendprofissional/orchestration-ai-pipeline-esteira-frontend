import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { linkDaIssue } from '../../fatias/fatias.apresentacao';
import type { LimpezaDoProjeto } from '../abertura.apresentacao';
import { lucideChevronRight, lucideClock, lucideLock, lucideTriangleAlert } from '@ng-icons/lucide';

export interface FatiaQueVaiJunto { codigo: string; titulo: string; flag: boolean; projeto: string }
export type { LimpezaDoProjeto };

/** Conferência de escopo (E1a): blocos recolhidos que só avisam. "MRs mergeadas sem Fatia" fica fora até o item 9 do template. */
@Component({
  selector: 'est-abertura-conferencia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideChevronRight, lucideClock, lucideLock, lucideTriangleAlert })],
  template: `
    @if (vaoJunto().length) {
      <details class="group mt-3 overflow-hidden rounded-xl border border-line bg-surface-1" data-testid="conferencia-vao-junto">
        <summary class="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-sm text-fg-2 focus-visible:shadow-focus focus-visible:outline-none [&::-webkit-details-marker]:hidden">
          <ng-icon name="lucideTriangleAlert" size="16" class="text-run-fg" aria-hidden="true" />
          Vão junto, com o flag desligado <span class="rounded-md border border-line px-1.5 text-2xs">{{ vaoJunto().length }}</span>
          <ng-icon name="lucideChevronRight" size="16" class="ml-auto text-fg-muted transition-transform group-open:rotate-90" aria-hidden="true" />
        </summary>
        <ul class="border-t border-line py-1.5">
          @for (f of vaoJunto(); track f.codigo) {
            <li class="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-4 py-2 text-sm text-fg-2" [attr.data-testid]="'vai-junto-' + f.codigo">
              <span class="min-w-16 font-mono text-xs">{{ f.codigo }}</span>
              <span>{{ f.titulo }}</span>
              <span class="ml-auto text-xs text-fg-muted">Pronta para Entrega · vai em {{ f.projeto }} porque a main é cumulativa{{ f.flag ? '' : ' (sem flag: liga sozinha)' }}</span>
            </li>
          }
        </ul>
      </details>
    }
    @if (limpezas().length) {
      <details class="group mt-3 overflow-hidden rounded-xl border border-line bg-surface-1" data-testid="conferencia-limpezas">
        <summary class="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-sm text-fg-2 focus-visible:shadow-focus focus-visible:outline-none [&::-webkit-details-marker]:hidden">
          <ng-icon name="lucideLock" size="16" class="text-run-fg" aria-hidden="true" />
          Limpezas pendentes do Projeto <span class="rounded-md border border-line px-1.5 text-2xs">{{ limpezas().length }}</span>
          <ng-icon name="lucideChevronRight" size="16" class="ml-auto text-fg-muted transition-transform group-open:rotate-90" aria-hidden="true" />
        </summary>
        <ul class="border-t border-line py-1.5">
          @for (l of limpezas(); track l.codigo + '|' + l.projeto) {
            <li class="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-4 py-2 text-sm text-fg-2" [attr.data-testid]="'limpeza-' + l.codigo + '-' + l.projeto">
              <span class="min-w-16 font-mono text-xs">{{ l.codigo }}</span>
              <span>Limpeza da Fatia {{ l.fatia }} em {{ l.projeto }}</span>
              @if (l.issue; as issue) {
                @if (linkDaIssue(issue.link, gitlabBase()); as href) {
                  <a [attr.data-testid]="'limpeza-issue-' + l.codigo + '-' + l.projeto" class="text-xs text-brand-fg underline" [href]="href" target="_blank" rel="noopener noreferrer">issue #{{ issue.numero }}</a>
                } @else {
                  <span [attr.data-testid]="'limpeza-issue-' + l.codigo + '-' + l.projeto" class="text-xs text-fg-muted">issue #{{ issue.numero }}</span>
                }
              }
              @if (l.idadeDias !== undefined) {
                <span class="text-xs text-fg-muted" [attr.data-testid]="'limpeza-idade-' + l.codigo + '-' + l.projeto">há {{ l.idadeDias }} {{ l.idadeDias === 1 ? 'dia' : 'dias' }}</span>
              }
              @if (l.vencida) {
                <span class="inline-flex items-center gap-1 rounded-md border border-run-fg px-1.5 text-2xs text-run-fg" [attr.data-testid]="'limpeza-vencida-' + l.codigo + '-' + l.projeto">
                  <ng-icon name="lucideClock" size="12" aria-hidden="true" />Vencida
                </span>
              }
              <span class="ml-auto text-xs text-fg-muted">{{ l.bloqueia ? 'bloqueia nova Entrega do Projeto' : 'não bloqueia' }}</span>
            </li>
          }
        </ul>
      </details>
    }
  `,
})
export class AberturaConferenciaComponent {
  readonly vaoJunto = input.required<FatiaQueVaiJunto[]>();
  readonly limpezas = input.required<LimpezaDoProjeto[]>();
  /** Base do GitLab (config de runtime) para linkar a issue da limpeza; sem ela, só o número. */
  readonly gitlabBase = input<string | null>(null);
  protected readonly linkDaIssue = linkDaIssue;
}
