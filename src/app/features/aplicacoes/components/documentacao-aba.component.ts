import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { BrnSheetImports } from '@spartan-ng/brain/sheet';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { lucideCheck, lucideChevronRight, lucideClock, lucideExternalLink, lucideLock, lucideTrash2, lucideX } from '@ng-icons/lucide';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';
import type { FormDocumentacao, ResultadoComando } from '../aplicacoes.service';
import type { Documentacao, ProjetoResumo } from '../aplicacoes.tipos';
import { AMBIENTES } from './ambientes-aba.component';

import { OrdenarColuna, ordenar } from '../../../shared/ui/ordenar/ordenar';
interface Linha {
  projeto: ProjetoResumo;
  documentacao: Documentacao;
}

/** Documentação não existe no review: o ambiente nasce e morre com o MR. */
const COM_DOCUMENTACAO = AMBIENTES.filter((a) => a.id !== 'review');

/**
 * Aba Documentação: onde está a documentação de cada Projeto em cada ambiente (qualquer tipo: referência da API, manual, wiki).
 * Uma por Projeto e ambiente. API pode usar o endereço padrão da Esteira; os demais informam o endereço.
 */
@Component({
  selector: 'est-documentacao-aba',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrdenarColuna, HlmSheetImports, BrnSheetImports, NgIcon, RouterLink, PaginacaoComponent],
  providers: [provideIcons({ lucideCheck, lucideChevronRight, lucideClock, lucideExternalLink, lucideLock, lucideTrash2, lucideX })],
  template: `
    @if (!podeEditar()) {
      <div class="so-leitura"><ng-icon class="i" name="lucideLock" aria-hidden="true" />Somente leitura · quem altera: Analista ou MOR</div>
    }
    <div class="box tw">
      <table class="clic">
        <thead>
          <tr><th [attr.aria-sort]="ordem.aria('projeto')"><est-ordenar [sentido]="ordem.sentido('projeto')" (alternar)="ordem.por('projeto')">Projeto</est-ordenar></th><th [attr.aria-sort]="ordem.aria('ambiente')"><est-ordenar [sentido]="ordem.sentido('ambiente')" (alternar)="ordem.por('ambiente')">Ambiente</est-ordenar></th><th [attr.aria-sort]="ordem.aria('origem')"><est-ordenar [sentido]="ordem.sentido('origem')" (alternar)="ordem.por('origem')">Origem</est-ordenar></th><th [attr.aria-sort]="ordem.aria('endereco')"><est-ordenar [sentido]="ordem.sentido('endereco')" (alternar)="ordem.por('endereco')">Endereço</est-ordenar></th><th><span class="sr-only">Abrir</span></th></tr>
        </thead>
        <tbody>
          @for (l of paginas.visiveis(); track l.documentacao.id) {
            <tr tabindex="0" [title]="(podeEditar() ? 'Editar ' : 'Ver ') + l.projeto.caminho + ' em ' + ambiente(l.documentacao.ambiente).nome" (click)="abrir(l)" (keydown.enter)="abrir(l)">
              <td class="mono">{{ l.projeto.caminho }}</td>
              <td>{{ ambiente(l.documentacao.ambiente).rotulo }}</td>
              <td>{{ l.documentacao.origem === 'padrao' ? 'Padrão' : 'Outro endereço' }}</td>
              <td (click)="$event.stopPropagation()" (keydown.enter)="$event.stopPropagation()">
                @if (l.documentacao.url; as url) {
                  <a class="mono" [href]="url" target="_blank" rel="noopener noreferrer">{{ url }}<span class="sr-only"> (abre em nova aba)</span></a>
                } @else {
                  <span style="color:var(--mu)">sem endereço padrão configurado</span>
                }
              </td>
              <td class="dir"><ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></td>
            </tr>
          } @empty {
            <tr><td colspan="5">Nenhuma documentação cadastrada.</td></tr>
          }
        </tbody>
      </table>
      @if (paginas.total() > 5) {
        <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
      }
    </div>
    @if (auditoria()) {
      <div class="links">
        <a class="link-aud" routerLink="/auditoria" [queryParams]="{ app: aplicacaoId(), cat: 'cadastro' }"><ng-icon class="i" name="lucideClock" aria-hidden="true" />Quem mudou documentações e quando: ver na auditoria<ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></a>
      </div>
    }

    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <div class="gaveta" *hlmSheetPortal>
        @if (aberta()) {
          <div class="dh">
            <div>
              @if (emEdicao(); as l) { <span class="pill">{{ ambiente(l.documentacao.ambiente).rotulo }} · <span class="mono">{{ l.projeto.caminho }}</span></span> }
              <h2 brnSheetTitle>{{ !emEdicao() ? 'Nova documentação' : podeEditar() ? 'Editar documentação' : 'Documentação' }}</h2>
            </div>
            <button type="button" class="x" aria-label="Fechar" (click)="fechar()"><ng-icon class="i" name="lucideX" aria-hidden="true" /></button>
          </div>
          <form novalidate (submit)="gravar($event)">
            @if (!emEdicao()) {
              <label class="fld"><span>Projeto</span>
                <select class="sel" id="doc-projeto" (change)="escolherProjeto($any($event.target).value)">
                  <option value="" [selected]="!projetoId()">Escolha o projeto</option>
                  @for (p of comVaga(); track p.id) { <option [value]="p.id" [selected]="p.id === projetoId()">{{ p.caminho }}</option> }
                </select>
                @if (!comVaga().length) { <small>Todos os projetos já têm documentação em todos os ambientes habilitados.</small> }
              </label>
              <label class="fld"><span>Ambiente</span>
                <select class="sel" id="doc-ambiente" [disabled]="!projetoId()" (change)="escolherAmbiente($any($event.target).value)">
                  @for (a of livres(); track a.id) { <option [value]="a.id" [selected]="a.id === ambienteId()">{{ a.rotulo }}</option> }
                </select>
              </label>
            }
            @if (padrao() || emEdicao()?.documentacao?.origem === 'padrao') {
              <div class="fld"><span id="doc-origem">Origem</span>
                <div class="seg" role="group" aria-labelledby="doc-origem">
                  <button type="button" [class.on]="origem() === 'padrao'" [attr.aria-pressed]="origem() === 'padrao'" [disabled]="!podeEditar() || !padrao()" (click)="origem.set('padrao')">Padrão</button>
                  <button type="button" [class.on]="origem() === 'outro'" [attr.aria-pressed]="origem() === 'outro'" [disabled]="!podeEditar()" (click)="origem.set('outro')">Outro endereço</button>
                </div>
              </div>
            }
            <div class="fld">
              <span><label for="doc-endereco">Endereço</label></span>
              @if (origem() === 'padrao') {
                <input class="inp mono" id="doc-endereco" readonly [value]="padrao() ?? ''" />
                <small>Montado pela Esteira a partir do projeto e do ambiente.</small>
              } @else {
                <input class="inp mono" id="doc-endereco" type="url" placeholder="https://" maxlength="512" [class.erro]="mensagem()" [value]="endereco()" [readOnly]="!podeEditar()"
                  [attr.aria-invalid]="mensagem() ? 'true' : null" (input)="endereco.set($any($event.target).value)" />
                @if (podeEditar()) { <small>Fica visível para quem vê a aplicação. Sem usuário e senha no endereço.</small> }
              }
            </div>
            @if (mensagem(); as aviso) { <p class="erro-tx" role="alert">{{ aviso }}</p> }
          </form>
          <div class="acoes dir">
            @if (podeEditar() && emEdicao(); as l) {
              <button type="button" class="btn d esq" (click)="excluir(l)"><ng-icon class="i" name="lucideTrash2" aria-hidden="true" />Excluir</button>
            }
            <button type="button" class="btn g" (click)="fechar()">{{ podeEditar() ? 'Cancelar' : 'Fechar' }}</button>
            @if (podeEditar()) {
              <button type="button" class="btn p" [disabled]="!pronto() || enviando()" (click)="gravar($event)"><ng-icon class="i" name="lucideCheck" aria-hidden="true" />Salvar documentação</button>
            }
          </div>
        }
      </div>
    </hlm-sheet>
  `,
})
export class DocumentacaoAbaComponent {
  readonly projetos = input.required<ProjetoResumo[]>();
  readonly podeEditar = input(false);
  readonly salvar = input.required<(projetoId: string, documentacaoId: string | null, form: FormDocumentacao) => Promise<ResultadoComando>>();

  readonly aplicacaoId = input('');
  readonly auditoria = input(false);
  readonly remover = output<{ projetoId: string; documentacaoId: string }>();

  private readonly linhas = computed<Linha[]>(() =>
    this.projetos().flatMap((projeto) => (projeto.documentacoes ?? []).map((documentacao) => ({ projeto, documentacao }))),
  );
  protected readonly ordem = ordenar(
    this.linhas,
    {
      projeto: (l) => l.projeto.caminho,
      ambiente: (l) => this.ambiente(l.documentacao.ambiente).rotulo,
      origem: (l) => l.documentacao.origem,
      endereco: (l) => l.documentacao.url,
      criado: (l) => l.documentacao.id,
    },
    { coluna: 'criado', sentido: 'desc' },
  );
  protected readonly paginas = paginar(this.ordem.linhas);

  protected readonly aberta = signal(false);
  protected readonly emEdicao = signal<Linha | null>(null);
  protected readonly projetoId = signal('');
  protected readonly ambienteId = signal('');
  protected readonly origem = signal<'padrao' | 'outro'>('outro');
  protected readonly endereco = signal('');
  protected readonly mensagem = signal<string | null>(null);
  protected readonly enviando = signal(false);

  private readonly projeto = computed(() => this.projetos().find((p) => p.id === this.projetoId()));
  protected readonly livres = computed(() => this.ambientesLivres(this.projeto()));
  protected readonly comVaga = computed(() => this.projetos().filter((p) => this.ambientesLivres(p).length));
  /** O endereço padrão do projeto naquele ambiente; só API o tem, e só com a Esteira configurada. */
  protected readonly padrao = computed(() => this.projeto()?.documentacaoPadrao?.[this.ambienteId()] ?? null);
  protected readonly pronto = computed(
    () => !!this.projetoId() && !!this.ambienteId() && (this.origem() === 'padrao' || this.endereco().trim().startsWith('https://')),
  );

  protected ambiente(id: string | undefined) {
    return AMBIENTES.find((a) => a.id === id) ?? { id: id ?? '', rotulo: id ?? '', nome: id ?? '' };
  }

  /** Chamado pelo botão da barra de ações da página. */
  abrirNova(): void {
    this.emEdicao.set(null);
    this.projetoId.set('');
    this.ambienteId.set('');
    this.origem.set('outro');
    this.endereco.set('');
    this.mensagem.set(null);
    this.aberta.set(true);
  }

  protected abrir(linha: Linha): void {
    this.emEdicao.set(linha);
    this.projetoId.set(linha.projeto.id ?? '');
    this.ambienteId.set(linha.documentacao.ambiente ?? '');
    this.origem.set(linha.documentacao.origem === 'padrao' ? 'padrao' : 'outro');
    this.endereco.set(linha.documentacao.origem === 'padrao' ? '' : (linha.documentacao.url ?? ''));
    this.mensagem.set(null);
    this.aberta.set(true);
  }

  protected escolherProjeto(id: string): void {
    this.projetoId.set(id);
    this.escolherAmbiente(this.livres()[0]?.id ?? '');
  }

  protected escolherAmbiente(id: string): void {
    this.ambienteId.set(id);
    this.origem.set(this.padrao() ? 'padrao' : 'outro');
    this.mensagem.set(null);
  }

  protected fechar(): void {
    this.aberta.set(false);
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado !== 'open') this.fechar();
  }

  protected excluir(l: Linha): void {
    if (!window.confirm(`Excluir a documentação de ${l.projeto.caminho} em ${this.ambiente(l.documentacao.ambiente).rotulo}? O link some das telas.`)) return;
    this.remover.emit({ projetoId: l.projeto.id ?? '', documentacaoId: l.documentacao.id ?? '' });
    this.fechar();
  }

  protected async gravar(evento: Event): Promise<void> {
    evento.preventDefault();
    if (!this.pronto() || !this.podeEditar()) return;
    this.mensagem.set(null);
    this.enviando.set(true);
    try {
      const resultado = await this.salvar()(this.projetoId(), this.emEdicao()?.documentacao.id ?? null, {
        ambiente: this.ambienteId(),
        origem: this.origem(),
        endereco: this.origem() === 'outro' ? this.endereco().trim() : null,
      });
      if (resultado.ok) this.fechar();
      else this.mensagem.set(resultado.mensagem ?? 'Não foi possível salvar a documentação.');
    } finally {
      this.enviando.set(false);
    }
  }

  private ambientesLivres(projeto: ProjetoResumo | undefined) {
    if (!projeto) return [];
    return COM_DOCUMENTACAO.filter(
      (a) => projeto.ambientes?.some((x) => x.ambiente === a.id && x.habilitado) && !projeto.documentacoes?.some((d) => d.ambiente === a.id),
    );
  }
}
