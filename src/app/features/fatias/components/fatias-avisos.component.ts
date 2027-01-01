import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTriangleAlert } from '@ng-icons/lucide';
import { RouterLink } from '@angular/router';
import type { AvisoDoPainel } from '../fatias.tipos';

import { PopComponent } from '../../../shared/ui/avisos/pop.component';
/** Avisos por Aplicação (sem workspace, bot não configurado, GitLab fora). A mensagem vem da API e entra só por interpolação. */
@Component({
  selector: 'est-fatias-avisos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, RouterLink, PopComponent],
  providers: [provideIcons({ lucideTriangleAlert })],
  template: `
    @if (avisos().length) {
      <ul class="flex flex-col gap-2" aria-label="Avisos por Aplicação">
        @for (a of avisos(); track a.aplicacaoId + a.codigo) {
          <li><est-pop [chave]="a.aplicacaoId + '|' + a.codigo"><div data-testid="aviso" [attr.data-codigo]="a.codigo" class="faixa run">
            <ng-icon name="lucideTriangleAlert" size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
            <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <strong class="font-semibold text-fg">{{ a.aplicacao }}</strong>
            <span>{{ a.mensagem }}</span>
            @if (a.codigo === 'painel.sem-workspace') {
              <a class="text-brand-fg underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg" [routerLink]="['/aplicacoes', a.aplicacaoId]">Cadastrar workspace</a>
            }
            @if (a.codigo === 'gitlab.indisponivel' || a.codigo === 'painel.indisponivel') {
              <button
                type="button"
                class="btn g sm"
                [disabled]="carregando()"
                [attr.aria-label]="'Tentar de novo: ' + a.aplicacao"
                (click)="tentarDeNovo.emit()"
              >Tentar de novo</button>
            }
            </div>
          </div></est-pop></li>
        }
      </ul>
    }
  `,
})
export class FatiasAvisosComponent {
  readonly avisos = input.required<AvisoDoPainel[]>();
  /** Consulta em curso: o "Tentar de novo" fica desabilitado. */
  readonly carregando = input(false);
  /** "Tentar de novo" nos avisos de GitLab/Painel indisponível: só relê a lista (a página decide como). */
  readonly tentarDeNovo = output<void>();
}
