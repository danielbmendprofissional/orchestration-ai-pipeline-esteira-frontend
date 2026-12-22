import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { AguardandoSecaoComponent } from '../components/aguardando-secao.component';
import { AguardandoService } from '../aguardando.service';

/**
 * Tela Aguardando você (E3b): resumo, seletor de Aplicação (só com 2 ou mais), seções Decisões / Para corrigir / Para acompanhar
 * e o estado vazio. Burra de regra: tudo vem do serviço de domínio. A folha de decisão (`#item=`) é a E3b.6.
 */
@Component({
  selector: 'est-aguardando-page',
  imports: [AguardandoSecaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section data-testid="aguardando-page" class="flex flex-col gap-4">
      <h1 class="text-fg text-3xl font-semibold tracking-tight">Aguardando você</h1>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <p data-testid="aguardando-resumo" class="text-fg-muted" aria-live="polite" aria-atomic="true">{{ aguardando.resumo() }}</p>
        @if (aguardando.mostrarSeletor()) {
          <label class="text-fg-muted flex items-center gap-2 text-sm">
            Aplicação
            <select
              class="border-line bg-surface text-fg h-9 rounded-md border px-2"
              [value]="aguardando.aplicacaoSelecionada() ?? ''"
              (change)="filtrar($event)"
            >
              <option value="">Todas</option>
              @for (aplicacao of aguardando.aplicacoes(); track aplicacao.id) {
                <option [value]="aplicacao.id">{{ aplicacao.nome }}</option>
              }
            </select>
          </label>
        }
      </div>

      @if (aguardando.falhou()) {
        <div role="alert" class="border-line rounded-lg border p-4">
          <p>Não foi possível carregar o que espera por você.</p>
          <button type="button" class="mt-2 underline" (click)="aguardando.carregar()">Tentar de novo</button>
        </div>
      } @else if (aguardando.vazio()) {
        <p data-testid="aguardando-vazio" class="text-fg-muted border-line rounded-lg border border-dashed p-6 text-center">Nada esperando por você</p>
      }

      <est-aguardando-secao titulo="Decisões" idDoTitulo="secao-decisoes" [itens]="aguardando.decisoes()" />
      <est-aguardando-secao titulo="Para corrigir" idDoTitulo="secao-para-corrigir" [itens]="aguardando.paraCorrigir()" />
      <est-aguardando-secao titulo="Para acompanhar" idDoTitulo="secao-para-acompanhar" [itens]="aguardando.paraAcompanhar()" />
    </section>
  `,
})
export class AguardandoPage {
  protected readonly aguardando = inject(AguardandoService);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.aguardando.parar());
    void this.aguardando.carregar();
    this.aguardando.observar();
  }

  protected filtrar(evento: Event): void {
    void this.aguardando.filtrarPorAplicacao((evento.target as HTMLSelectElement).value);
  }
}
