import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideCircleCheck, lucideCircleDashed, lucideCircleX, lucideClock, lucideExternalLink, lucideLoaderCircle, lucideRocket, lucideSend, lucideUndo2, lucideX } from '@ng-icons/lucide';
import { urlSegura } from '../entregas.apresentacao';
import type { EntregaFluxo } from '../entregas.tipos';

type Passo = 'feito' | 'atual' | 'falhou' | 'depois';
const CARTAO: Record<Passo, { cartao: string; stat: string; texto: string; icone: string }> = {
  feito: { cartao: 'done', stat: 'ok', texto: 'Concluído', icone: 'lucideCircleCheck' },
  atual: { cartao: 'run', stat: 'run', texto: 'Em andamento', icone: 'lucideLoaderCircle' },
  falhou: { cartao: 'fail', stat: 'bad', texto: 'Falhou', icone: 'lucideCircleX' },
  depois: { cartao: '', stat: 'none', texto: 'Não iniciado', icone: 'lucideCircleDashed' },
};

/** Execução do Rollback de um Fluxo em passos, como as Etapas. Só o que a leitura traz: `rollback.estado`, alvo, quem e motivo. */
@Component({
  selector: 'est-rollback-execucao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideCheck, lucideCircleCheck, lucideCircleDashed, lucideCircleX, lucideClock, lucideExternalLink, lucideLoaderCircle, lucideRocket, lucideSend, lucideUndo2, lucideX })],
  template: `
    @if (fluxo().rollback; as r) {
      <section class="panel" data-testid="rollback-execucao" [attr.aria-label]="'Rollback de ' + fluxo().projeto.nome">
        <div class="ph"><h2><span class="ib"><ng-icon name="lucideUndo2" class="i" aria-hidden="true" /></span>Rollback · {{ fluxo().projeto.nome }}</h2></div>
        <div class="canvas">
          <ol class="map passos" aria-live="polite">
            @for (p of passos(); track p.nome) {
              <li class="st {{ p.cartao }}" data-testid="passo-do-rollback">
                <span class="badge" aria-hidden="true">@if (p.cartao === 'done') { <ng-icon name="lucideCheck" /> } @else if (p.cartao === 'fail') { <ng-icon name="lucideX" /> }</span>
                <span class="t">{{ p.nome }}</span>
                <span class="ic"><ng-icon [name]="p.iconeDoPasso" aria-hidden="true" /></span>
                <span class="s"><span class="stat {{ p.stat }}"><ng-icon [name]="p.icone" aria-hidden="true" [class.motion-safe:animate-spin]="p.cartao === 'run'" />{{ p.texto }}</span></span>
              </li>
            }
          </ol>
        </div>
        <div class="resumo" style="margin-top:12px">
          <div class="linha"><span class="rot">Volta para o Artefato</span><span class="val mono">sha {{ r.shaAlvo.slice(0, 7) }}</span></div>
          <div class="linha"><span class="rot">Pedido por</span><span class="val">{{ r.por }}</span></div>
          <div class="linha"><span class="rot">Motivo</span><span class="val">{{ r.motivo }}</span></div>
          @if (r.contractIgnorado) { <div class="linha"><span class="rot">Migração contract</span><span class="val">ignorada pelo MOR</span></div> }
          @if (link(); as url) {
            <div class="linha"><span class="rot">Pipeline</span><span class="val"><a data-testid="pipeline-do-rollback" [href]="url" target="_blank" rel="noopener noreferrer" class="link-aud" style="margin:0">Abrir no GitLab<ng-icon name="lucideExternalLink" class="i" aria-hidden="true" /><span class="sr-only"> (abre em nova aba)</span></a></span></div>
          }
        </div>
      </section>
    }
  `,
})
export class RollbackExecucaoComponent {
  readonly fluxo = input.required<EntregaFluxo>();
  protected readonly link = computed(() => {
    const url = this.fluxo().rollback?.pipelineUrl ?? null;
    return urlSegura(url) ? url : null;
  });
  protected readonly passos = computed(() => {
    const estado = this.fluxo().rollback?.estado;
    const situacoes: Passo[] =
      estado === 'concluido' ? ['feito', 'feito', 'feito'] : estado === 'falhou' ? ['feito', 'falhou', 'depois'] : estado === 'executando' ? ['feito', 'atual', 'depois'] : ['atual', 'depois', 'depois'];
    const nomes = [['Pedido', 'lucideSend'], ['Deploy do Artefato anterior', 'lucideRocket'], ['Produção revertida', 'lucideUndo2']];
    return nomes.map(([nome, iconeDoPasso], i) => ({ nome, iconeDoPasso, ...CARTAO[situacoes[i]] }));
  });
}
