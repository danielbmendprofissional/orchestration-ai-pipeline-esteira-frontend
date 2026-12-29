import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { BrnSheetImports } from '@spartan-ng/brain/sheet';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { RouterLink } from '@angular/router';
import { lucideCheck, lucideChevronRight, lucideClock, lucideKey, lucideLock, lucidePlus, lucideTrash2, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { LIMITES } from '../aplicacoes.limites';
import type { FormDestino, ResultadoComando } from '../aplicacoes.service';
import type { AmbienteProjeto, Destino, ProjetoResumo } from '../aplicacoes.tipos';

export const AMBIENTES = [
  { id: 'review', rotulo: 'Review', nome: 'review' },
  { id: 'qa', rotulo: 'QA', nome: 'qa' },
  { id: 'hml', rotulo: 'HML', nome: 'hml' },
  { id: 'producao', rotulo: 'PRD', nome: 'produção' },
] as const;

interface EmEdicao {
  projeto: ProjetoResumo;
  ambiente: string;
  rotuloAmbiente: string;
  destino: Destino | null;
}

interface Par {
  chave: string;
  valor: string;
}

/**
 * Aba Ambientes e destinos: matriz Projeto × Ambiente (`producao` sempre habilitado) e, em cada célula
 * habilitada, os Destinos com editor chave→valor numa gaveta. A Esteira não guarda segredo: a API recusa chave
 * com nome de segredo e a gaveta mostra a mensagem.
 */
@Component({
  selector: 'est-ambientes-aba',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HlmSheetImports, BrnSheetImports, NgIcon, RouterLink],
  providers: [provideIcons({ lucideCheck, lucideChevronRight, lucideClock, lucideKey, lucideLock, lucidePlus, lucideTrash2, lucideTriangleAlert, lucideX })],
  template: `
    @if (!podeEditar()) {
      <div class="so-leitura"><ng-icon class="i" name="lucideLock" aria-hidden="true" />Somente leitura · quem altera: Analista ou MOR</div>
    }
    @if (erro(); as mensagem) {
      <p class="erro-tx" role="alert">{{ mensagem }}</p>
    }
    <div class="box tw">
      <table class="mat">
        <thead>
          <tr>
            <th>Projeto</th>
            @for (a of ambientes(); track a.id) { <th class="amb">{{ a.rotulo }}</th> }
          </tr>
        </thead>
        <tbody>
          @for (p of projetos(); track p.id) {
            <tr>
              <td class="mono">{{ p.caminho }}</td>
              @for (a of ambientes(); track a.id) {
                <td class="amb">
                  @if (celula(p, a.id); as c) {
                    @if (c.habilitado) {
                      <div class="dests">
                        @for (d of destinos(c); track d.id) {
                          <button type="button" class="dn" [title]="dica(d)" [attr.aria-label]="(podeEditar() ? 'Editar destino ' : 'Ver destino ') + d.nome" (click)="abrir(p, a, d)">{{ d.nome }}</button>
                        } @empty {
                          <span class="semd" title="Ambiente habilitado sem destino: não publica"><ng-icon class="i" name="lucideTriangleAlert" aria-hidden="true" />sem destino</span>
                        }
                        @if (podeEditar()) {
                          <button type="button" class="mais-d" [attr.aria-label]="'Adicionar destino de ' + p.caminho + ' em ' + a.nome" (click)="abrir(p, a, null)"><ng-icon class="i" name="lucidePlus" aria-hidden="true" />destino</button>
                        }
                      </div>
                    } @else {
                      <span class="desab" [title]="a.rotulo + ' desabilitado: as entregas deste projeto pulam esse ambiente. Habilite no projeto.'">—<span class="sr-only">desabilitado</span></span>
                    }
                  }
                </td>
              }
            </tr>
          } @empty {
            <tr><td [attr.colspan]="ambientes().length + 1">Cadastre projetos na aba Projetos primeiro.</td></tr>
          }
        </tbody>
      </table>
    </div>
    <div class="links">
      <p class="obs"><ng-icon class="i" name="lucideKey" aria-hidden="true" />A configuração vai para a pipeline; <span class="dic" title="Segredo continua como variável protegida do GitLab; aqui só valores não secretos.">segredo não fica aqui</span>.</p>
      @if (auditoria()) {
        <a class="link-aud" routerLink="/auditoria" [queryParams]="{ app: aplicacaoId(), cat: 'cadastro' }"><ng-icon class="i" name="lucideClock" aria-hidden="true" />Quem mudou destinos e quando: ver na auditoria<ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></a>
      }
    </div>

    <hlm-sheet side="right" [state]="edicao() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <div class="gaveta" *hlmSheetPortal>
        @if (edicao(); as e) {
          <div class="dh">
            <div><span class="pill">{{ e.rotuloAmbiente }} · <span class="mono">{{ e.projeto.caminho }}</span></span>
              <h2 brnSheetTitle>{{ !e.destino ? 'Novo destino' : podeEditar() ? 'Editar destino' : 'Destino' }}</h2></div>
            <button type="button" class="x" aria-label="Fechar" (click)="edicao.set(null)"><ng-icon class="i" name="lucideX" aria-hidden="true" /></button>
          </div>
          <form novalidate (submit)="salvarDestino($event)">
            <div class="lado">
              <div class="fld">
                <span><label for="destino-nome">Nome</label></span>
                <input class="inp mono" id="destino-nome" placeholder="ex.: k3d-qa / valuto" [class.erro]="erroNome()" [attr.maxlength]="limites.nomeDestino" [value]="nome()" [readOnly]="!podeEditar()"
                  [attr.aria-invalid]="erroNome() ? 'true' : null" [attr.aria-describedby]="erroNome() ? 'destino-nome-erro' : null" (input)="nome.set($any($event.target).value)" />
                @if (erroNome(); as aviso) { <small class="erro" id="destino-nome-erro">{{ aviso }}</small> }
              </div>
              <label class="fld"><span>Ordem</span><input class="inp" type="number" min="1" [value]="ordem()" [readOnly]="!podeEditar()" (input)="ordem.set($any($event.target).value)" /></label>
            </div>
            <div class="fld" style="margin-bottom:8px"><span>Configuração</span></div>
            <div class="cfg">
              <div class="cfg-h" aria-hidden="true"><span>Chave</span><span>Valor</span><span></span></div>
              @for (par of pares(); track $index) {
                <div class="cfg-l">
                  <input class="inp" spellcheck="false" [id]="'destino-chave-' + $index" [attr.aria-label]="'Chave ' + ($index + 1)" [attr.maxlength]="limites.chaveDestino" [value]="par.chave" [readOnly]="!podeEditar()" (input)="editarPar($index, 'chave', $any($event.target).value)" />
                  <input class="inp" spellcheck="false" [id]="'destino-valor-' + $index" [attr.aria-label]="'Valor ' + ($index + 1)" [attr.maxlength]="limites.valorDestino" [value]="par.valor" [readOnly]="!podeEditar()" (input)="editarPar($index, 'valor', $any($event.target).value)" />
                  @if (podeEditar()) {
                    <button type="button" class="icone" title="Tirar a chave" [attr.aria-label]="'Tirar a chave ' + ($index + 1)" (click)="removerPar($index)"><ng-icon class="i" name="lucideX" aria-hidden="true" /></button>
                  } @else { <span></span> }
                </div>
              }
            </div>
            @if (podeEditar()) {
              <button type="button" class="add-d" (click)="adicionarPar()"><ng-icon class="i" name="lucidePlus" aria-hidden="true" />Chave</button>
            }
            @if (mensagem(); as aviso) {
              <div class="segredo" role="alert"><ng-icon class="i" name="lucideKey" aria-hidden="true" /><div>{{ aviso }}</div></div>
            }
          </form>
          <div class="acoes dir">
            @if (podeEditar() && e.destino) {
              <button type="button" class="btn d esq" (click)="excluir(e)"><ng-icon class="i" name="lucideTrash2" aria-hidden="true" />Excluir</button>
            }
            <button type="button" class="btn g" (click)="edicao.set(null)">{{ podeEditar() ? 'Cancelar' : 'Fechar' }}</button>
            @if (podeEditar()) {
              <button type="button" class="btn p" [disabled]="enviando()" (click)="salvarDestino($event)"><ng-icon class="i" name="lucideCheck" aria-hidden="true" />Salvar destino</button>
            }
          </div>
        }
      </div>
    </hlm-sheet>
  `,
})
export class AmbientesAbaComponent {
  readonly projetos = input.required<ProjetoResumo[]>();
  readonly podeEditar = input(false);
  readonly erro = input<string | null>(null);
  readonly salvar = input.required<(projetoId: string, ambiente: string, destinoId: string | null, form: FormDestino) => Promise<ResultadoComando>>();

  readonly aplicacaoId = input('');
  readonly auditoria = input(false);
  readonly remover = output<{ projetoId: string; ambiente: string; destinoId: string }>();

  /** Só as colunas que algum projeto tem. */
  protected readonly ambientes = computed(() => {
    const presentes = AMBIENTES.filter((a) => this.projetos().some((p) => p.ambientes?.some((x) => x.ambiente === a.id)));
    return presentes.length ? presentes : AMBIENTES.slice(1);
  });
  protected readonly ordem = signal('1');
  protected readonly limites = LIMITES;
  protected readonly edicao = signal<EmEdicao | null>(null);
  protected readonly nome = signal('');
  protected readonly pares = signal<Par[]>([{ chave: '', valor: '' }]);
  protected readonly erroNome = signal<string | null>(null);
  protected readonly mensagem = signal<string | null>(null);
  protected readonly enviando = signal(false);

  protected destinos(c: AmbienteProjeto): Destino[] {
    return [...(c.destinos ?? [])].sort((a, b) => Number(a.ordem ?? 0) - Number(b.ordem ?? 0));
  }

  protected dica(d: Destino): string {
    return Object.entries(d.configuracao ?? {}).map((par) => par.join('=')).join('\n');
  }

  protected removerPar(indice: number): void {
    this.pares.update((lista) => lista.filter((_, i) => i !== indice));
  }

  protected excluir(e: EmEdicao): void {
    if (!window.confirm(`Excluir o destino ${e.destino?.nome}? Os próximos deploys de ${e.rotuloAmbiente} deixam de publicar nele.`)) return;
    this.remover.emit({ projetoId: e.projeto.id ?? '', ambiente: e.ambiente, destinoId: e.destino?.id ?? '' });
    this.edicao.set(null);
  }

  protected celula(projeto: ProjetoResumo, ambiente: string): AmbienteProjeto | undefined {
    return projeto.ambientes?.find((a) => a.ambiente === ambiente);
  }

  protected abrir(projeto: ProjetoResumo, a: (typeof AMBIENTES)[number], destino: Destino | null): void {
    this.nome.set(destino?.nome ?? '');
    const existentes = Object.entries(destino?.configuracao ?? {}).map(([chave, valor]) => ({ chave, valor }));
    this.pares.set(existentes.length ? existentes : [{ chave: '', valor: '' }]);
    const usadas = this.celula(projeto, a.id)?.destinos ?? [];
    this.ordem.set(String(destino?.ordem ?? Math.max(0, ...usadas.map((d) => Number(d.ordem ?? 0))) + 1));
    this.erroNome.set(null);
    this.mensagem.set(null);
    this.edicao.set({ projeto, ambiente: a.id, rotuloAmbiente: a.rotulo, destino });
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado !== 'open') this.edicao.set(null);
  }

  protected editarPar(indice: number, campo: keyof Par, texto: string): void {
    this.pares.update((lista) => lista.map((p, i) => (i === indice ? { ...p, [campo]: texto } : p)));
  }

  protected adicionarPar(): void {
    this.pares.update((lista) => [...lista, { chave: '', valor: '' }]);
  }

  protected async salvarDestino(evento: Event): Promise<void> {
    evento.preventDefault();
    const atual = this.edicao();
    if (!atual) return;
    this.mensagem.set(null);
    if (!this.nome().trim()) {
      this.erroNome.set('Informe o nome do destino.');
      return;
    }
    this.erroNome.set(null);
    const configuracao = Object.fromEntries(this.pares().filter((p) => p.chave.trim()).map((p) => [p.chave.trim(), p.valor]));

    this.enviando.set(true);
    try {
      const resultado = await this.salvar()(atual.projeto.id ?? '', atual.ambiente, atual.destino?.id ?? null, {
        nome: this.nome(),
        configuracao,
        ordem: Number(this.ordem()) || 1,
      });
      if (resultado.ok) this.edicao.set(null);
      else this.mensagem.set(resultado.mensagem ?? 'Não foi possível salvar o destino.');
    } finally {
      this.enviando.set(false);
    }
  }
}
