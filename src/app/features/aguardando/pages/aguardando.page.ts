import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AguardandoSecaoComponent } from '../components/aguardando-secao.component';
import { FolhaDeDecisaoComponent } from '../components/folha-de-decisao.component';
import { idDoFragmento } from '../aguardando.apresentacao';
import { AguardandoService } from '../aguardando.service';
import { FolhaDeDecisaoService } from '../folha-de-decisao.service';

/**
 * Tela Aguardando você (E3b): resumo, seletor de Aplicação (só com 2 ou mais), seções Decisões / Para corrigir / Para acompanhar
 * e o estado vazio. Burra de regra: tudo vem dos serviços de domínio. A folha de decisão abre pelo toque (< 760 px) e pelo `#item=<id>` do e-mail.
 */
@Component({
  selector: 'est-aguardando-page',
  imports: [AguardandoSecaoComponent, FolhaDeDecisaoComponent],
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

      @if (folha.jaDecidida()) {
        <div data-testid="folha-ja-decidida" role="status" class="border-line bg-surface flex flex-wrap items-center justify-between gap-2 rounded-lg border p-4">
          <p class="text-fg font-medium">Esta decisão já foi tomada</p>
          <button type="button" class="text-fg-muted underline" (click)="folha.fechar()">Entendi</button>
        </div>
      }

      @if (aguardando.falhou()) {
        <div role="alert" class="border-line rounded-lg border p-4">
          <p>Não foi possível carregar o que espera por você.</p>
          <button type="button" class="mt-2 underline" (click)="aguardando.carregar()">Tentar de novo</button>
        </div>
      } @else if (aguardando.vazio()) {
        <p data-testid="aguardando-vazio" class="text-fg-muted border-line rounded-lg border border-dashed p-6 text-center">Nada esperando por você</p>
      }

      <est-aguardando-secao titulo="Decisões" idDoTitulo="secao-decisoes" [itens]="aguardando.decisoes()" (abrir)="folha.abrir($event)" />
      <est-aguardando-secao titulo="Para corrigir" idDoTitulo="secao-para-corrigir" [itens]="aguardando.paraCorrigir()" (abrir)="folha.abrir($event)" />
      <est-aguardando-secao titulo="Para acompanhar" idDoTitulo="secao-para-acompanhar" [itens]="aguardando.paraAcompanhar()" (abrir)="folha.abrir($event)" />

      @if (folha.item(); as aberto) {
        <est-folha-de-decisao [item]="aberto" [enviando]="folha.enviando()" [erro]="folha.erro()" (decidir)="folha.decidir($event)" (fechar)="fecharFolha()" />
      }
    </section>
  `,
})
export class AguardandoPage {
  protected readonly aguardando = inject(AguardandoService);
  protected readonly folha = inject(FolhaDeDecisaoService);
  private readonly router = inject(Router);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.aguardando.parar());
    const lida = this.aguardando.carregar();
    this.aguardando.observar();
    // Link do e-mail: só abre a folha, depois da caixa lida; nada é decidido sem a ação da pessoa logada.
    inject(ActivatedRoute).fragment.pipe(takeUntilDestroyed()).subscribe((fragmento) => {
      const id = idDoFragmento(fragmento);
      if (id) void lida.then(() => this.folha.abrirPorLink(id));
    });
  }

  protected fecharFolha(): void {
    this.folha.fechar();
    void this.router.navigate([], { fragment: undefined, replaceUrl: true });
  }

  protected filtrar(evento: Event): void {
    void this.aguardando.filtrarPorAplicacao((evento.target as HTMLSelectElement).value);
  }
}
