import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBot, lucideClock, lucideExternalLink, lucideFlag, lucideGitBranch, lucideLayers, lucideLayoutGrid, lucideListChecks, lucideRocket, lucideShield, lucideShieldCheck, lucideUserCheck, lucideUsers, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { categoriaDe, dataEHoraDe, iconeDaOrigem, rotuloDaOrigem } from '../auditoria.apresentacao';
import { destinoDoObjeto } from '../auditoria.service';
import { codigoDoObjeto, encurtar, fraseDaAcao, nomeDaEntidade, rotuloDoCampo, valorLegivel } from '../auditoria.textos';
import type { RegistroDetalhe } from '../auditoria.tipos';

/**
 * Gaveta do registro (só leitura): Quando, Quem e origem, Aplicação, Objeto, Campo × Antes × Depois e Motivo. Foco preso e
 * `Esc` vêm do diálogo do spartan; a URL (`/auditoria/:id`) é do pai. Todo texto vem da API e entra por interpolação.
 */
@Component({
  selector: 'est-auditoria-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, RouterLink, HlmSheetImports],
  providers: [
    provideIcons({ lucideBot, lucideClock, lucideExternalLink, lucideFlag, lucideGitBranch, lucideLayers, lucideLayoutGrid, lucideListChecks, lucideRocket, lucideShield, lucideShieldCheck, lucideUserCheck, lucideUsers, lucideX }),
  ],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line-strong bg-surface-1 p-0 shadow-drawer sm:max-w-[540px]">
        <div data-testid="gaveta" class="g-aud">
          <div class="dh">
            <div class="min-w-0">
              @if (detalhe(); as d) {
                <span class="pill"><ng-icon [name]="categoria().icone" size="13" aria-hidden="true" />{{ categoria().rotulo }}</span>
                <h2 hlmSheetTitle>
                  {{ d.quem.nome }} {{ acao() }}
                  @if (codigo(); as cod) {
                    <span class="obj">{{ cod }}</span>
                  }
                </h2>
              } @else {
                <h2 hlmSheetTitle>Registro</h2>
              }
              <p hlmSheetDescription class="sr-only">Quando, quem, o que mudou e o motivo deste registro da auditoria.</p>
            </div>
            <button type="button" class="x" data-testid="gaveta-fechar" aria-label="Fechar" (click)="fechar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </div>

          @if (carregando()) {
            <p role="status" class="txt">Carregando o registro…</p>
          } @else if (naoEncontrado()) {
            <p data-testid="nao-encontrado" role="alert" class="faixa cinza">Registro não encontrado ou sem acesso.</p>
          } @else if (falhou()) {
            <div role="alert" class="faixa bad">
              <span>Não foi possível carregar este registro.</span>
              <button type="button" class="btn g sm" data-testid="tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
            </div>
          } @else if (detalhe(); as d) {
            <dl class="kv">
              <dt>Quando</dt>
              <dd><time [attr.datetime]="d.quando">{{ quando() }}</time></dd>
              <dt>Quem</dt>
              <dd>
                @if (iconeOrigem(); as icone) {
                  <ng-icon [name]="icone" size="14" aria-hidden="true" />
                } @else {
                  <span class="av sm" aria-hidden="true">{{ iniciais() }}</span>
                }{{ d.quem.nome }}
                @if (d.autoaprovacao) {
                  <span class="pill run">autoaprovação</span>
                }
              </dd>
              <dt>Origem</dt>
              <dd>{{ origem() }}</dd>
              <dt>Aplicação</dt>
              <dd>{{ d.aplicacao?.nome ?? '—' }}</dd>
              <dt>Objeto</dt>
              <dd>
                {{ entidade() }}
                @if (codigo(); as cod) {
                  <span class="mono">{{ cod }}</span>
                }
                @if (d.objeto.nome) { · {{ d.objeto.nome }} }
                @if (codigoCompleto(); as completo) {
                  <span class="completo">{{ completo }}</span>
                }
              </dd>
            </dl>

            <h3 class="sub">O que mudou</h3>
            @if (mudancas().length) {
              <div class="box tw">
                <table class="dif">
                  <thead>
                    <tr><th scope="col">Campo</th><th scope="col">Antes</th><th scope="col">Depois</th></tr>
                  </thead>
                  <tbody>
                    @for (m of mudancas(); track $index) {
                      <tr>
                        <th scope="row">{{ m.campo }}</th>
                        <td [class]="m.antes === '—' ? '' : 'antes'" [attr.title]="m.antesCompleto">{{ m.antes }}</td>
                        <td class="depois" [attr.title]="m.depoisCompleto">{{ m.depois }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="txt">Este registro não tem mudança de campo.</p>
            }

            @if (d.motivo) {
              <h3 class="sub">Motivo</h3>
              <p class="motivo-box">{{ d.motivo }}</p>
            }

            <div class="acoes">
              <button type="button" class="btn g" (click)="fechar.emit()">Fechar</button>
              @if (destino(); as rota) {
                <a class="btn p" data-testid="abrir-objeto" [routerLink]="rota">
                  <ng-icon name="lucideExternalLink" size="16" aria-hidden="true" />{{ rotuloDeAbrir() }}
                </a>
              }
            </div>
          }
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class AuditoriaGavetaComponent {
  readonly aberta = input.required<boolean>();
  readonly detalhe = input<RegistroDetalhe | null>(null);
  readonly carregando = input(false);
  /** 404: inexistente ou fora do escopo (a API não distingue). */
  readonly naoEncontrado = input(false);
  readonly falhou = input(false);
  readonly fechar = output<void>();
  readonly tentarDeNovo = output<void>();

  protected readonly categoria = computed(() => categoriaDe(this.detalhe()?.categoria ?? ''));
  protected readonly quando = computed(() => dataEHoraDe(this.detalhe()?.quando ?? ''));
  protected readonly origem = computed(() => rotuloDaOrigem(this.detalhe()?.quem.origem ?? ''));
  protected readonly iconeOrigem = computed(() => iconeDaOrigem(this.detalhe()?.quem.origem ?? ''));
  protected readonly destino = computed(() => {
    const d = this.detalhe();
    return d ? destinoDoObjeto(d.objeto) : null;
  });

  protected readonly acao = computed(() => {
    const d = this.detalhe();
    return d ? fraseDaAcao(d.verbo, d.objeto) : '';
  });
  protected readonly codigo = computed(() => {
    const d = this.detalhe();
    return d ? codigoDoObjeto(d.objeto) : null;
  });
  protected readonly entidade = computed(() => nomeDaEntidade(this.detalhe()?.objeto.entidade ?? ''));
  /** O código inteiro quando a tela mostra a versão curta (SHA, identificador). */
  protected readonly codigoCompleto = computed(() => {
    const codigo = this.detalhe()?.objeto.codigo ?? '';
    return encurtar(codigo) === codigo ? null : codigo;
  });
  protected readonly iniciais = computed(() =>
    (this.detalhe()?.quem.nome ?? '').split(' ').map((p) => p.charAt(0)).slice(0, 2).join('').toUpperCase(),
  );
  protected readonly mudancas = computed(() =>
    (this.detalhe()?.mudancas ?? []).map((m) => {
      const antes = valorLegivel(m.campo, m.antes);
      const depois = valorLegivel(m.campo, m.depois);
      return {
        campo: rotuloDoCampo(m.campo), antes, depois,
        antesCompleto: antes === m.antes ? null : m.antes,
        depoisCompleto: depois === m.depois ? null : m.depois,
      };
    }),
  );
  protected readonly rotuloDeAbrir = computed(() => {
    const d = this.detalhe();
    if (!d) return '';
    const codigo = codigoDoObjeto(d.objeto);
    if (d.objeto.entidade === 'Entrega') return 'Abrir a Entrega';
    if (d.objeto.entidade === 'Excecao') return 'Abrir a Exceção';
    return codigo ? `Abrir ${codigo}` : `Abrir a ${nomeDaEntidade(d.objeto.entidade)}`;
  });

  /** Esc e clique no véu fecham pelo diálogo; o estado volta para o pai (URL). */
  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.fechar.emit();
  }
}
