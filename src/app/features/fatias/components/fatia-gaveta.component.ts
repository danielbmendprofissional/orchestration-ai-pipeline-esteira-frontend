import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleCheck,
  lucideCircleDashed,
  lucideCircleDot,
  lucideLayoutGrid,
  lucideMonitor,
  lucidePackage,
  lucideServer,
  lucideTriangleAlert,
  lucideCircleHelp,
  lucideCircleSlash,
  lucideCircleX,
  lucideClock,
  lucideExternalLink,
  lucideFileText,
  lucideGitBranch,
  lucideGitPullRequest,
  lucideHistory,
  lucideLayers,
  lucideListChecks,
  lucideLoaderCircle,
  lucideX,
} from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { linkSeguro, rotuloDaAcao, rotuloDoPipeline, rotuloDoProjeto, textoDoMotivo } from '../fatias.apresentacao';
import type { PermissaoDaLinha } from '../fatias.service';
import type { AcaoDaFatia, FatiaDoPainel, Gaveta } from '../fatias.tipos';
import { EstadoBadgeComponent } from './estado-badge.component';

export interface AvisoDaGaveta {
  tipo: 'ok' | 'erro';
  texto: string;
}

const ESTADO_DE_ISSUE_OU_MR: Record<string, string> = { opened: 'aberta', closed: 'fechada', merged: 'mergeada', locked: 'bloqueada' };

/**
 * Gaveta lateral do Painel (só leitura): links do GitLab, MRs com o pipeline e tasks. Foco preso e Esc vêm do diálogo
 * do spartan. Todo texto vem do GitLab e entra por interpolação; `href` só passa por `linkSeguro` (http/https).
 */
@Component({
  selector: 'est-fatia-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, NgIcon, RouterLink, HlmSheetImports, EstadoBadgeComponent],
  providers: [
    provideIcons({
      lucideCircleCheck, lucideCircleDashed, lucideCircleDot, lucideCircleHelp, lucideCircleSlash, lucideCircleX, lucideClock, lucideExternalLink, lucideFileText,
      lucideLayoutGrid, lucideMonitor, lucidePackage, lucideServer, lucideTriangleAlert, lucideGitBranch, lucideGitPullRequest, lucideHistory, lucideLayers, lucideListChecks, lucideLoaderCircle, lucideX,
    }),
  ],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="gaveta pf-gaveta">
        <div data-testid="gaveta" class="g-corpo">
          <header class="dh">
            <div>
              @if (fatia(); as f) {
                <span class="cod">{{ f.codigo }}</span>
                <est-estado-badge [estado]="f.estado" [emCorrecao]="f.emCorrecao" [liberacao]="f.liberacao?.estado ?? null" />
                @if (f.formatoAnterior) {
                  <span class="tag">formato anterior ao padrão</span>
                }
                <h2 hlmSheetTitle>{{ f.titulo }}</h2>
              } @else {
                <h2 hlmSheetTitle>Fatia</h2>
              }
              <p hlmSheetDescription class="sr-only">Detalhes, links do GitLab, merge requests e tasks desta Fatia.</p>
            </div>
            <button type="button" class="x" data-testid="gaveta-fechar" aria-label="Fechar" (click)="fechar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          @if (fatia(); as f) {
            <dl class="kv">
              <dt><ng-icon name="lucideLayoutGrid" size="16" aria-hidden="true" />Aplicação</dt>
              <dd>{{ f.aplicacao }}</dd>
              <dt><ng-icon name="lucidePackage" size="16" aria-hidden="true" />Projeto</dt>
              <dd>
                <span class="proj">
                  @for (r of f.repositorios; track r) {
                    <span class="chip"><ng-icon [name]="r === 'frontend' ? 'lucideMonitor' : 'lucideServer'" aria-hidden="true" />{{ rotuloProjeto(r) }}</span>
                  } @empty {
                    —
                  }
                </span>
              </dd>
              <dt><ng-icon name="lucideTriangleAlert" size="16" aria-hidden="true" />Risco</dt>
              <dd>{{ gaveta()?.spec?.risco ?? f.risco ?? '—' }}</dd>
              @if (gaveta(); as g) {
                <dt><ng-icon name="lucideFileText" size="16" aria-hidden="true" />Spec</dt>
                <dd>
                  @if (g.spec.disponivel && g.spec.caminho) {
                    <ng-container *ngTemplateOutlet="externo; context: { href: g.spec.link, texto: g.spec.caminho, mono: true }" />
                  } @else {
                    <span class="nd">Spec ainda não disponível</span>
                  }
                </dd>
                <dt><ng-icon name="lucideCircleDot" size="16" aria-hidden="true" />Issue-mãe</dt>
                <dd>
                  @if (g.mae; as m) {
                    <ng-container *ngTemplateOutlet="externo; context: { href: m.link, texto: '#' + m.numero + (m.titulo ? ' ' + m.titulo : '') }" />
                    @if (m.estado) {
                      <span class="nd">· {{ estadoDe(m.estado) }}</span>
                    }
                  } @else {
                    <span class="nd">Sem issue-mãe</span>
                  }
                </dd>
                @for (filha of g.filhas; track filha.numero) {
                  <dt><ng-icon name="lucideCircleDot" size="16" aria-hidden="true" />Filha</dt>
                  <dd>
                    <ng-container *ngTemplateOutlet="externo; context: { href: filha.link, texto: '#' + filha.numero + (filha.titulo ? ' ' + filha.titulo : '') }" />
                    @if (filha.estado) {
                      <span class="nd">· {{ estadoDe(filha.estado) }}</span>
                    }
                  </dd>
                }
              }
              @if (f.liberacao?.entregaId ?? f.entregaId; as entrega) {
                <dt><ng-icon name="lucideLayers" size="16" aria-hidden="true" />Entrega</dt>
                <dd><a class="linkr" data-testid="gaveta-entrega" [routerLink]="['/entregas', entrega]">Abrir a Entrega</a></dd>
              }
            </dl>
          }

          @if (aviso(); as av) {
            <p data-testid="gaveta-aviso" [attr.role]="av.tipo === 'erro' ? 'alert' : 'status'" class="faixa sub" [class]="av.tipo === 'erro' ? 'bad' : 'cinza'"><span>{{ av.texto }}</span></p>
          }

          <ng-content />

          @if (carregando()) {
            <p data-testid="gaveta-carregando" role="status" class="sub">Carregando os links do GitLab…</p>
          } @else if (falhou()) {
            <div role="alert" class="faixa bad sub">
              <span>Não foi possível carregar os detalhes desta Fatia.</span>
              <button type="button" class="btn g sm" (click)="tentarDeNovo.emit()">Tentar de novo</button>
            </div>
          } @else if (gaveta(); as g) {
            @if (g.repositorios.length) {
              <h3 class="sub"><ng-icon name="lucideGitBranch" size="16" aria-hidden="true" />Branch e merge requests</h3>
              <ul class="ops">
                @for (r of g.repositorios; track r.repositorio) {
                  <li data-testid="gaveta-repositorio">
                    <div class="pilha">
                      <span class="font-semibold">{{ rotuloProjeto(r.repositorio) }}</span>
                      @if (r.branch) {
                        <span>Branch · <ng-container *ngTemplateOutlet="externo; context: { href: r.linkBranch, texto: r.branch, mono: true }" /></span>
                      }
                      @for (mr of r.mrs; track mr.iid) {
                        <span><ng-container *ngTemplateOutlet="externo; context: { href: mr.link, texto: '!' + mr.iid + ' ' + mr.titulo }" /></span>
                        <span class="stat none">
                          {{ estadoDe(mr.estado) }}
                          <ng-icon [name]="pipeline(mr.statusPipeline).icone" size="14" aria-hidden="true" />{{ pipeline(mr.statusPipeline).texto }}
                        </span>
                      }
                      @if (!r.mrs.length) {
                        <span class="nd">Sem merge request</span>
                      }
                    </div>
                  </li>
                }
              </ul>
            }

            @if (acoesLigadas() && g.acoesPedidas; as pedidas) {
              <section data-testid="gaveta-acoes" aria-labelledby="gaveta-acoes-titulo">
                <h3 id="gaveta-acoes-titulo" class="sub"><ng-icon name="lucideClock" size="16" aria-hidden="true" />Ações do bot</h3>
                @if (permissaoReabrir(); as p) {
                  <div class="acoes sub">
                    <button
                      type="button"
                      class="btn g sm"
                      data-testid="gaveta-reabrir"
                      [attr.aria-label]="'Reabrir MR ' + (gaveta()?.codigo ?? '')"
                      [disabled]="!p.pode || reabrindo()"
                      [attr.title]="p.pode ? null : motivo(p.motivo)"
                      [attr.aria-describedby]="p.pode || !motivo(p.motivo) ? null : 'reabrir-motivo'"
                      (click)="reabrirMr.emit()"
                    >Reabrir MR</button>
                    @if (!p.pode && motivo(p.motivo)) {
                      <span class="sr-only" id="reabrir-motivo">{{ motivo(p.motivo) }}</span>
                    }
                  </div>
                }
                @if (!pedidas.length) {
                  <p class="txt">Nenhuma ação pedida.</p>
                } @else {
                  <ul class="ops">
                    @for (a of pedidas; track a.id) {
                      <li data-testid="gaveta-acao">
                        <div class="pilha">
                          <p class="acoes">
                            <span class="font-semibold">{{ acao(a).tipo }}</span>
                            <span class="stat" [class]="a.estado === 'falhou' ? 'bad' : 'none'"><ng-icon [name]="acao(a).icone" size="14" aria-hidden="true" />{{ a.estado }}</span>
                            @if (a.repositorio) {
                              <span>{{ rotuloProjeto(a.repositorio) }}</span>
                            }
                            @if (a.repositorio && a.mrIid) {
                              <span class="mono">!{{ a.mrIid }}</span>
                            }
                          </p>
                          <p class="nd">
                            @if (a.pedidaPor) {
                              <span>por {{ a.pedidaPor }} · </span>
                            }
                            <time [attr.datetime]="a.pedidaEm">{{ quando(a.pedidaEm) }}</time>
                            @if (a.codigoErro) {
                              <span> · <span class="mono">{{ a.codigoErro }}</span></span>
                            }
                          </p>
                          @if (a.comentario) {
                            <p class="txt break-words whitespace-pre-wrap">{{ a.comentario }}</p>
                          }
                          @if (a.estado === 'falhou') {
                            <button
                              type="button"
                              class="btn g sm"
                              data-testid="gaveta-reexecutar"
                              [attr.aria-label]="'Reexecutar ' + acao(a).tipo"
                              [disabled]="!a.podeReexecutar.pode || reexecutando()"
                              [attr.title]="a.podeReexecutar.pode ? null : motivo(a.podeReexecutar.motivo)"
                              [attr.aria-describedby]="a.podeReexecutar.pode || !motivo(a.podeReexecutar.motivo) ? null : 'reexecutar-motivo-' + a.id"
                              (click)="reexecutar.emit(a)"
                            >Reexecutar</button>
                            @if (!a.podeReexecutar.pode && motivo(a.podeReexecutar.motivo)) {
                              <span class="sr-only" [id]="'reexecutar-motivo-' + a.id">{{ motivo(a.podeReexecutar.motivo) }}</span>
                            }
                          }
                        </div>
                      </li>
                    }
                  </ul>
                }
              </section>
            }

            @if (g.tasks.length) {
              <h3 class="sub"><ng-icon name="lucideListChecks" size="16" aria-hidden="true" />Tasks</h3>
              <ul class="ops">
                @for (t of g.tasks; track t.codigo) {
                  <li data-testid="gaveta-task">
                    <span class="stat" [class]="t.feita ? 'ok' : t.emAndamento ? 'run' : 'none'">
                      <ng-icon [name]="t.feita ? 'lucideCircleCheck' : t.emAndamento ? 'lucideLoaderCircle' : 'lucideCircleDashed'" size="16" aria-hidden="true" />
                      {{ t.feita ? 'feita' : t.emAndamento ? 'em andamento' : 'pendente' }}
                    </span>
                    <span class="mono">{{ t.codigo }}</span>
                    @if (t.reviewPass) {
                      <span class="tag">review PASS</span>
                    }
                    <span class="ml-auto">
                      @if (t.sha || t.linkCommit) {
                        <ng-container *ngTemplateOutlet="externo; context: { href: t.linkCommit, texto: t.sha ?? 'branch', mono: true }" />
                      }
                    </span>
                  </li>
                }
              </ul>
            }
          }

          @if (auditoriaLigada() && fatia(); as f) {
            <a data-testid="ver-na-auditoria" class="link-aud" [routerLink]="['/auditoria']" [queryParams]="{ objeto: f.codigo }">
              <ng-icon name="lucideHistory" size="16" aria-hidden="true" />ver na auditoria
            </a>
          }
        </div>
      </hlm-sheet-content>
    </hlm-sheet>

    <ng-template #externo let-href="href" let-texto="texto" let-mono="mono">
      @if (seguro(href); as destino) {
        <a [href]="destino" target="_blank" rel="noopener noreferrer" class="linkr" [class.mono]="mono">
          {{ texto }}<ng-icon name="lucideExternalLink" size="12" aria-hidden="true" /><span class="sr-only"> (abre em outra aba)</span>
        </a>
      } @else {
        <span [class.mono]="mono">{{ texto }}</span>
      }
    </ng-template>
  `,
})
export class FatiaGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** A linha clicada: o cabeçalho aparece antes de o detalhe chegar. */
  readonly fatia = input<FatiaDoPainel | null>(null);
  readonly gaveta = input<Gaveta | null>(null);
  readonly carregando = input(false);
  readonly falhou = input(false);
  /** `Features:P2` ligada: só então a seção Ações do bot aparece. */
  readonly acoesLigadas = input(false);
  /** `Features:X1` ligada: só então o link "ver na auditoria" aparece. */
  readonly auditoriaLigada = input(false);
  /** Resultado do último Reexecutar (estado do 202 ou texto do erro de negócio), sempre como texto. */
  readonly aviso = input<AvisoDaGaveta | null>(null);
  readonly reexecutando = input(false);
  /** Reabrir MR (P2c): `null` = não oferece (flag desligada ou Fatia fora de correção); com valor, o botão mostra a permissão. */
  readonly permissaoReabrir = input<PermissaoDaLinha | null>(null);
  readonly reabrindo = input(false);
  readonly reabrirMr = output<void>();
  readonly reexecutar = output<AcaoDaFatia>();
  readonly fechar = output<void>();
  readonly tentarDeNovo = output<void>();

  protected readonly seguro = linkSeguro;
  protected readonly pipeline = rotuloDoPipeline;
  protected readonly rotuloProjeto = rotuloDoProjeto;
  protected readonly acao = rotuloDaAcao;
  protected readonly motivo = textoDoMotivo;

  protected quando(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  protected estadoDe(estado: string): string {
    return ESTADO_DE_ISSUE_OU_MR[estado] ?? estado;
  }

  /** Esc e clique no véu fecham pelo diálogo; o estado volta para o pai. */
  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.fechar.emit();
  }
}
