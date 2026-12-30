import { ChangeDetectionStrategy, Component, ViewEncapsulation, inject, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { acaoDoItem, haQuanto, rotaDoItem } from '../../aguardando/aguardando.apresentacao';
import { EstadoPillComponent } from '../../entregas/components/estado-pill.component';
import { PainelAmbientesComponent } from '../../entregas/components/painel-ambientes.component';
import { PainelCartoesComponent } from '../../entregas/components/painel-cartoes.component';
import { rotuloDaEntrega } from '../../entregas/entregas.apresentacao';
import { PainelDeEntregasService } from '../../entregas/painel-entregas.service';
import { InicioService } from '../inicio.service';

/** Tela Início (`/`): indicadores, o que depende da pessoa, as Entregas abertas e o que está em cada ambiente. */
@Component({
  selector: 'est-inicio-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // o CSS do protótipo (escopado em .pg-inicio e .pg-entregas) precisa alcançar os cartões e a grade, que são componentes filhos
  encapsulation: ViewEncapsulation.None,
  imports: [RouterLink, EstadoPillComponent, PainelAmbientesComponent, PainelCartoesComponent],
  styleUrls: ['../../../../proto/entregas.css', '../../../../proto/inicio.css'],
  template: `
    <div class="pg-entregas pg-inicio">
      <h1 class="text-3xl font-semibold tracking-tight text-fg">Início</h1>
      <p class="mb-5 mt-1 text-fg-muted">Olá, {{ auth.usuario()?.nome }}.</p>

      @if (inicio.erro()) {
        <p role="alert" data-testid="inicio-erro" class="mb-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
          Parte do resumo não carregou. <button type="button" class="underline" (click)="carregar()">Tentar de novo</button>
        </p>
      }
      @if (comPainel) {
        @if (painel.dados(); as d) {
          <est-painel-cartoes [indicadores]="d.indicadores" />
        }
      }

      <div class="grade2">
        @if (inicio.pendencias(); as itens) {
          <section class="panel" aria-labelledby="i-voce" data-testid="inicio-pendencias">
            <div class="ph"><h2 id="i-voce">Precisa de você</h2><a class="ver" routerLink="/aguardando">Ver tudo</a></div>
            @for (item of itens; track item.id) {
              <a class="lin" [routerLink]="rota(item).caminho" [queryParams]="rota(item).queryParams">
                <span class="min-w-0"><b>{{ item.titulo }} <span class="mono">{{ item.referencia }}</span></b>
                  <small>{{ item.aplicacao.nome }} · {{ haQuanto(item.haMinutos) }}</small></span>
                <span class="btn g sm" aria-hidden="true">{{ acaoDoItem(item) }}</span>
              </a>
            } @empty {
              <p class="nada">Nada esperando por você.</p>
            }
          </section>
        }
        @if (inicio.entregas(); as entregas) {
          <section class="panel" aria-labelledby="i-ent" data-testid="inicio-entregas">
            <div class="ph"><h2 id="i-ent">Entregas em andamento</h2><a class="ver" routerLink="/entregas">Ver todas</a></div>
            @for (e of entregas; track e.id) {
              <a class="lin" [routerLink]="['/entregas', e.id]">
                <span class="min-w-0"><b>{{ e.nome ?? 'Entrega sem nome' }}</b><small>{{ e.aplicacao.nome }}</small></span>
                <est-estado-pill [rotulo]="rotuloDaEntrega(e.estado)" />
              </a>
            } @empty {
              <p class="nada">Nenhuma Entrega em andamento.</p>
            }
          </section>
        }
      </div>

      @if (comPainel) {
        @if (painel.dados(); as d) {
          <est-painel-ambientes [projetos]="d.ambientes" />
        }
      }
    </div>
  `,
})
export class InicioPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly inicio = inject(InicioService);
  protected readonly painel = inject(PainelDeEntregasService);
  private readonly flags = inject(FeatureFlagsService);
  protected readonly comPainel = this.flags.isEnabled('X2') && this.inicio.comEntregas;

  protected readonly rota = rotaDoItem;
  protected readonly acaoDoItem = acaoDoItem;
  protected readonly haQuanto = haQuanto;
  protected readonly rotuloDaEntrega = rotuloDaEntrega;

  ngOnInit(): void {
    this.carregar();
  }

  protected carregar(): void {
    void this.inicio.carregar();
    if (this.comPainel) void this.painel.carregar();
  }
}
