import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideUndo2 } from '@ng-icons/lucide';
import type { EntregaFluxo } from '../entregas.tipos';

/** Entrega concluída com rollback: o que aconteceu, em ordem, e que não há nada a fazer nela. */
@Component({
  selector: 'est-rollback-historico',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, NgIcon],
  providers: [provideIcons({ lucideUndo2 })],
  template: `
    @if (passos().length) {
      <section class="panel" data-testid="rollback-historico" aria-labelledby="t-aconteceu">
        <div class="ph"><h2 id="t-aconteceu"><span class="ib"><ng-icon name="lucideUndo2" class="i" aria-hidden="true" /></span>O que aconteceu</h2></div>
        <ol class="rb-tl">
          @for (p of passos(); track p.chave) {
            <li>{{ p.titulo }}<small>@if (p.quando) {<time [attr.datetime]="p.quando">{{ p.quando | date: 'dd/MM/yyyy HH:mm' }}</time> · }{{ p.detalhe }}</small></li>
          }
          <li>Nada a fazer nesta Entrega<small>A próxima pede a confirmação da correção.</small></li>
        </ol>
      </section>
    }
  `,
})
export class RollbackHistoricoComponent {
  readonly fluxos = input.required<readonly EntregaFluxo[]>();

  protected readonly passos = computed(() =>
    this.fluxos().flatMap((f) => {
      const { rollback: r, datasDoRollback: d } = f;
      if (!r || !d) return [];
      const producao = f.etapas.find((e) => e.etapa === 'prd');
      const versao = f.versao?.numero;
      const alvo = d.versaoAtual ? `${f.projeto.nome} voltou para ${d.versaoAtual}` : `${f.projeto.nome} voltou à versão anterior`;
      return [
        { chave: `${f.id}-publicada`, titulo: 'Publicada em produção', quando: producao?.confirmadaEm ?? null, detalhe: versao ? `${f.projeto.nome} ${versao}` : f.projeto.nome },
        { chave: `${f.id}-pedido`, titulo: 'Rollback pedido', quando: d.pedidoEm, detalhe: `${r.por}: ${r.motivo}` },
        { chave: `${f.id}-concluido`, titulo: 'Rollback concluído', quando: d.concluidoEm, detalhe: alvo },
      ];
    }),
  );
}
