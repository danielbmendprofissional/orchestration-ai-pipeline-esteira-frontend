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
      <details class="conf" data-testid="conferencia-vao-junto">
        <summary>
          <ng-icon name="lucideTriangleAlert" size="16" class="i" aria-hidden="true" />
          Vão junto, com o flag desligado <span class="n">{{ vaoJunto().length }}</span>
          <ng-icon name="lucideChevronRight" size="16" class="i chev" aria-hidden="true" />
        </summary>
        <ul class="corpo">
          @for (f of vaoJunto(); track f.codigo) {
            <li class="it flex-wrap" [attr.data-testid]="'vai-junto-' + f.codigo">
              <span class="mono">{{ f.codigo }}</span>
              <span>{{ f.titulo }}</span>
              <span class="d">Pronta para Entrega · vai em {{ f.projeto }} porque a main é cumulativa{{ f.flag ? '' : ' (sem flag: liga sozinha)' }}</span>
            </li>
          }
        </ul>
      </details>
    }
    @if (limpezas().length) {
      <details class="conf" data-testid="conferencia-limpezas">
        <summary>
          <ng-icon name="lucideLock" size="16" class="i" aria-hidden="true" />
          Limpezas pendentes do Projeto <span class="n">{{ limpezas().length }}</span>
          <ng-icon name="lucideChevronRight" size="16" class="i chev" aria-hidden="true" />
        </summary>
        <ul class="corpo">
          @for (l of limpezas(); track l.codigo + '|' + l.projeto) {
            <li class="it flex-wrap" [attr.data-testid]="'limpeza-' + l.codigo + '-' + l.projeto">
              <span class="mono">{{ l.codigo }}</span>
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
              <span class="d">{{ l.bloqueia ? 'bloqueia nova Entrega do Projeto' : 'não bloqueia' }}</span>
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
