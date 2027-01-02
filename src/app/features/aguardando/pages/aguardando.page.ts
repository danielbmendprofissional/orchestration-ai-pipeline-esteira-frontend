import { AvisosDaTela } from '../../../shared/ui/avisos/avisos-da-tela';
import { SinoDeAvisosComponent } from '../../../shared/ui/avisos/sino-de-avisos.component';
import { PopComponent } from '../../../shared/ui/avisos/pop.component';
import { ChangeDetectionStrategy, Component, DestroyRef, ViewEncapsulation, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideInbox } from '@ng-icons/lucide';
import { AguardandoSecaoComponent } from '../components/aguardando-secao.component';
import { FolhaDeDecisaoComponent } from '../components/folha-de-decisao.component';
import { idDoFragmento } from '../aguardando.apresentacao';
import { AguardandoContadorService } from '../aguardando-contador.service';
import { AguardandoService } from '../aguardando.service';
import { FolhaDeDecisaoService } from '../folha-de-decisao.service';

import { FiltroAplicacoesComponent } from '../../fatias/components/filtro-aplicacoes.component';

/**
 * Tela Aguardando você (E3b): resumo, seletor de Aplicação (só com 2 ou mais), seções Decisões / Para corrigir / Para acompanhar
 * e o estado vazio. Burra de regra: tudo vem dos serviços de domínio. A folha de decisão abre pelo toque (< 760 px) e pelo `#item=<id>` do e-mail.
 */
@Component({
  selector: 'est-aguardando-page',
  imports: [SinoDeAvisosComponent, PopComponent, FiltroAplicacoesComponent, NgIcon, AguardandoSecaoComponent, FolhaDeDecisaoComponent],
  providers: [AvisosDaTela, provideIcons({ lucideCheck, lucideInbox })],
  styleUrl: '../../../../proto/aguardando.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section data-testid="aguardando-page" class="pg-ag">
      <div class="topo"><div class="titulo-e-sino"><h1>Aguardando você</h1><est-sino-de-avisos /></div></div>
      <p data-testid="aguardando-resumo" class="resumo-t" aria-live="polite" aria-atomic="true">{{ aguardando.resumo() }}</p>

      @if (aguardando.mostrarSeletor()) {
        <div class="filtrobar">
          <est-filtro-aplicacoes [unica]="true" [aplicacoes]="aguardando.aplicacoes()" [selecionadas]="aguardando.aplicacaoSelecionada() ? [aguardando.aplicacaoSelecionada()!] : []" (mudou)="aguardando.filtrarPorAplicacao($event[0])" />
        </div>
      }

      @if (folha.jaDecidida()) {
        <div class="pops"><est-pop chave="ja-decidida"><div data-testid="folha-ja-decidida" role="status" class="faixa cinza">
          <b>Esta decisão já foi tomada</b>
          <button type="button" class="btn g sm" (click)="folha.fechar()">Entendi</button>
        </div></est-pop></div>
      }

      @if (aguardando.falhou()) {
        <div role="alert" class="faixa bad">
          <span>Não foi possível carregar o que espera por você.</span>
          <button type="button" class="btn g sm" (click)="aguardando.carregar()">Tentar de novo</button>
        </div>
      } @else if (aguardando.vazio()) {
        <div data-testid="aguardando-vazio" class="vazio">
          <span class="ib"><ng-icon name="lucideCheck" size="20" aria-hidden="true" /></span>
          <b class="text-fg">Nada esperando por você</b>
          <span>Quando alguma decisão depender de você, ela aparece aqui e chega por e-mail.</span>
        </div>
      }

      <div [class.lista]="!aguardando.vazio()">
        <est-aguardando-secao titulo="Decisões" idDoTitulo="secao-decisoes" [itens]="aguardando.decisoes()" (abrir)="folha.abrir($event)" />
        <est-aguardando-secao titulo="Para corrigir" idDoTitulo="secao-para-corrigir" [itens]="aguardando.paraCorrigir()" (abrir)="folha.abrir($event)" />
        <est-aguardando-secao titulo="Para acompanhar" idDoTitulo="secao-para-acompanhar" [itens]="aguardando.paraAcompanhar()" (abrir)="folha.abrir($event)" />
      </div>

      <p class="obs"><ng-icon name="lucideInbox" size="14" aria-hidden="true" />Cada item também chega por e-mail, com o link para esta tela: a decisão é sempre tomada aqui, com a evidência na frente, e fica registrada com o seu nome.</p>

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
    // O número do menu acompanha a lista que a pessoa está vendo: a mudança feita direto no GitLab não emite evento.
    const contador = inject(AguardandoContadorService);
    void lida.then(() => contador.atualizar());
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

}
