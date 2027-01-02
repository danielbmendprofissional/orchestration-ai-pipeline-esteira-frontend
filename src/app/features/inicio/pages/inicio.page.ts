import { AvisosDaTela } from '../../../shared/ui/avisos/avisos-da-tela';
import { SinoDeAvisosComponent } from '../../../shared/ui/avisos/sino-de-avisos.component';
import { PopComponent } from '../../../shared/ui/avisos/pop.component';
import { ChangeDetectionStrategy, Component, ViewEncapsulation, inject, type OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { acaoDoItem, haQuanto, rotaDoItem } from '../../aguardando/aguardando.apresentacao';
import { EstadoPillComponent } from '../../entregas/components/estado-pill.component';
import { MapaAmbientesComponent } from '../components/mapa-ambientes.component';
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
  providers: [AvisosDaTela],
  imports: [SinoDeAvisosComponent, PopComponent, RouterLink, EstadoPillComponent, MapaAmbientesComponent, PainelCartoesComponent],
  styleUrls: ['../../../../proto/entregas.css', '../../../../proto/inicio.css'],
  template: `
    <div class="pg-entregas pg-inicio">
      <div class="titulo-e-sino"><h1 class="text-3xl font-semibold tracking-tight text-fg">Início</h1><est-sino-de-avisos /></div>
      <p class="mb-5 mt-1 text-fg-muted">Olá, {{ auth.usuario()?.nome }}.</p>

      @if (inicio.erro()) {
        <div class="pops"><est-pop chave="inicio-erro"><div role="alert" data-testid="inicio-erro" class="faixa bad">
          <p>Parte do resumo não carregou.</p> <button type="button" class="btn g sm" (click)="carregar()">Tentar de novo</button>
        </div></est-pop></div>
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
          <est-mapa-ambientes [projetos]="d.ambientes" />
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
