import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { BrnSheetImports } from '@spartan-ng/brain/sheet';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { RouterLink } from '@angular/router';
import { lucideBox, lucideCheck, lucideChevronRight, lucideClock, lucideGitCommitHorizontal, lucideLock, lucidePlus, lucideServer, lucideX } from '@ng-icons/lucide';
import type { ResultadoComando } from '../aplicacoes.service';
import type { ProjetoGitLabItem, ProjetoResumo, WebhookProjeto } from '../aplicacoes.tipos';

import { OrdenarColuna, ordenar } from '../../../shared/ui/ordenar/ordenar';
export interface NovoProjeto {
  projetoGitLabId: number;
  stack: string;
}

const STACKS = [
  { id: 'dotnet', rotulo: '.NET' },
  { id: 'angular', rotulo: 'Angular' },
  { id: 'outro', rotulo: 'outro' },
] as const;

const AMBIENTES = [
  { id: 'review', rotulo: 'Review' },
  { id: 'qa', rotulo: 'QA' },
  { id: 'hml', rotulo: 'HML' },
  { id: 'producao', rotulo: 'PRD', nome: 'produção' },
] as const;

interface Rascunho {
  id: string;
  stack: string;
  ativo: boolean;
  dependeDe: string[];
  ambientes: Record<string, boolean>;
}

const ROTULO_WEBHOOK: Record<string, string> = { pendente: 'Pendente', registrado: 'Registrado', falhou: 'Falhou' };
const ERRO_WEBHOOK: Record<string, string> = {
  'webhook.bot-nao-configurado': 'O bot da Esteira não está configurado para esse grupo.',
  'webhook.nao-configurado': 'Webhook não configurado nesta instalação da Esteira (falta o segredo ou o endereço público).',
  'webhook.sem-permissao': 'O bot não tem permissão para criar o webhook nesse projeto.',
  'webhook.gitlab-indisponivel': 'O GitLab está indisponível no momento.',
};
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

/**
 * Aba Projetos: cadastrados (stack e dependências) e a gaveta "Adicionar projetos", que lista os do grupo do
 * GitLab ainda não cadastrados com a stack sugerida editável. Sem permissão, nenhuma ação aparece.
 */
@Component({
  selector: 'est-projetos-aba',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrdenarColuna, HlmSheetImports, BrnSheetImports, NgIcon, RouterLink, PaginacaoComponent],
  providers: [provideIcons({ lucideBox, lucideCheck, lucideChevronRight, lucideClock, lucideGitCommitHorizontal, lucideLock, lucidePlus, lucideServer, lucideX })],
  template: `
    @if (!podeEditar()) {
      <div class="so-leitura"><ng-icon class="i" name="lucideLock" aria-hidden="true" />Somente leitura · quem altera: Analista ou MOR</div>
    }
    @if (erro(); as mensagem) {
      <p class="erro-tx" role="alert">{{ mensagem }}</p>
    }
    <div class="box tw">
      <table class="clic">
        <thead>
          <tr>
            <th [attr.aria-sort]="ordem.aria('projeto')"><est-ordenar [sentido]="ordem.sentido('projeto')" (alternar)="ordem.por('projeto')">Projeto</est-ordenar></th><th [attr.aria-sort]="ordem.aria('stack')"><est-ordenar [sentido]="ordem.sentido('stack')" (alternar)="ordem.por('stack')">Stack</est-ordenar></th><th [attr.aria-sort]="ordem.aria('ambientes')"><est-ordenar [sentido]="ordem.sentido('ambientes')" (alternar)="ordem.por('ambientes')">Ambientes</est-ordenar></th><th [attr.aria-sort]="ordem.aria('depende')"><est-ordenar [sentido]="ordem.sentido('depende')" (alternar)="ordem.por('depende')">Depende de</est-ordenar></th>
            @if (webhookVisivel()) { <th [attr.aria-sort]="ordem.aria('webhook')"><est-ordenar [sentido]="ordem.sentido('webhook')" (alternar)="ordem.por('webhook')">Webhook</est-ordenar></th> }
            <th><span class="sr-only">Abrir</span></th>
          </tr>
        </thead>
        <tbody>
          @for (p of paginas.visiveis(); track p.id) {
            <tr tabindex="0" [class.inativo]="p.ativo === false" [title]="(podeEditar() ? 'Editar ' : 'Ver ') + p.caminho" (click)="editar(p)" (keydown.enter)="editar(p)">
              <td class="mono">{{ p.caminho }}@if (p.ativo === false) { <span class="pill">inativo</span> }</td>
              <td>{{ rotuloStack(p.stack) }}</td>
              <td>
                @for (a of ambientesDe(p); track a.id) {
                  <span class="ech" [class.off]="!a.habilitado" [title]="a.rotulo + (a.habilitado ? ' habilitado' : ' desabilitado')">{{ a.rotulo }}</span>
                }
              </td>
              <td>@if (dependencias(p); as d) { <span class="mono">{{ d }}</span> } @else { <span style="color:var(--di)">—</span> }</td>
              @if (webhookVisivel()) {
                <td (click)="$event.stopPropagation()" (keydown.enter)="$event.stopPropagation()">
                  @if (p.webhook; as w) {
                    <span class="stat" [class.bad]="w.estado === 'falhou'">{{ rotuloWebhook(w) }}</span>
                    @if (w.estado === 'falhou' && w.codigoErro) { <span style="color:var(--mu);white-space:normal"> {{ erroWebhook(w.codigoErro) }}</span> }
                    @if (w.estado === 'falhou' && podeReexecutar()) {
                      <button type="button" class="btn g sm" [attr.aria-label]="'Reexecutar o registro do webhook de ' + p.caminho" (click)="reexecutarWebhook.emit(p.id ?? '')">Reexecutar</button>
                    }
                  } @else {
                    <span style="color:var(--di)">Não usado: status por consulta</span>
                  }
                </td>
              }
              <td class="dir"><ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></td>
            </tr>
          } @empty {
            <tr><td [attr.colspan]="webhookVisivel() ? 6 : 5">Nenhum projeto cadastrado.</td></tr>
          }
        </tbody>
      </table>
      @if (paginas.total() > 5) {
        <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
      }
    </div>
    @if (auditoria()) {
      <div class="links"><a class="link-aud" routerLink="/auditoria" [queryParams]="{ app: aplicacaoId(), cat: 'cadastro' }"><ng-icon class="i" name="lucideClock" aria-hidden="true" />Quem mudou o cadastro e quando: ver na auditoria<ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></a></div>
    }

    <hlm-sheet side="right" [state]="rascunho() ? 'open' : 'closed'" (stateChanged)="$event === 'closed' && rascunho.set(null)">
      <div class="gaveta" *hlmSheetPortal>
        @if (editado(); as p) {
          @if (rascunho(); as r) {
            <div class="dh">
              <div><span class="pill"><ng-icon class="i" name="lucideBox" aria-hidden="true" />projeto</span><h2 brnSheetTitle class="mono">{{ p.caminho }}</h2></div>
              <button type="button" class="x" aria-label="Fechar" (click)="rascunho.set(null)"><ng-icon class="i" name="lucideX" aria-hidden="true" /></button>
            </div>
            <dl class="kv"><dt>GitLab</dt><dd class="mono">{{ p.caminho }}</dd></dl>
            <div class="lado">
              <label class="fld"><span>Stack</span>
                <select class="sel" [disabled]="!podeEditar()" (change)="mudar({ stack: $any($event.target).value })">
                  @for (s of stacksDisponiveis; track s.id) { <option [value]="s.id" [selected]="s.id === r.stack">{{ s.rotulo }}</option> }
                </select>
              </label>
              <label class="fld"><span>Ativo</span>
                <input type="checkbox" class="tg" aria-label="Projeto ativo" [checked]="r.ativo" [disabled]="!podeEditar()" (change)="mudar({ ativo: $any($event.target).checked })" />
              </label>
            </div>
            <div class="fld">
              <span>Depende de</span>
              <div class="box">
                @for (o of projetos(); track o.id) {
                  @if (o.id !== p.id) {
                    <label class="ck">
                      <input type="checkbox" [attr.aria-label]="p.caminho + ' depende de ' + o.caminho" [checked]="r.dependeDe.includes(o.id ?? '')" [disabled]="!podeEditar()" (change)="alternarDependencia(o.id ?? '', $any($event.target).checked)" />
                      <span class="mono">{{ o.caminho }}</span>
                    </label>
                  }
                }
                @if (projetos().length < 2) { <div class="ck dica-g">nenhum outro projeto</div> }
              </div>
              <small>Vem marcada em toda entrega nova; dá para mudar só na entrega.</small>
            </div>
            <div class="fld">
              <span>Ambientes</span>
              <div class="ambs-g">
                @for (a of ambientesDe(p); track a.id) {
                  @if (a.id === 'producao') {
                    <span class="fixo" title="Produção é obrigatória">{{ a.rotulo }} <ng-icon class="i" name="lucideLock" aria-hidden="true" /></span>
                  } @else {
                    <label>{{ a.rotulo }}<input type="checkbox" class="tg" [attr.aria-label]="p.caminho + ' em ' + a.nome" [checked]="r.ambientes[a.id]" [disabled]="!podeEditar()" (change)="alternarAmbiente(a.id, $any($event.target).checked)" /></label>
                  }
                }
              </div>
              <small>{{ avisoDeAmbientes(p) }}</small>
            </div>
            @if (erroDaGaveta(); as m) { <p class="erro-tx" role="alert">{{ m }}</p> }
            <div class="acoes dir">
              <button type="button" class="btn g" (click)="rascunho.set(null)">{{ podeEditar() ? 'Cancelar' : 'Fechar' }}</button>
              @if (podeEditar()) {
                <button type="button" class="btn p" [disabled]="enviando()" (click)="salvarProjeto()"><ng-icon class="i" name="lucideCheck" aria-hidden="true" />Salvar projeto</button>
              }
            </div>
          }
        }
      </div>
    </hlm-sheet>

    <hlm-sheet side="right" [state]="gavetaAberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <div class="gaveta" *hlmSheetPortal>
        <div class="dh">
          <div><span class="pill"><ng-icon class="i" name="lucideGitCommitHorizontal" aria-hidden="true" /><span class="mono">{{ grupoCaminho() }}</span></span><h2 brnSheetTitle>Adicionar projetos</h2></div>
          <button type="button" class="x" aria-label="Fechar" (click)="gavetaAberta.set(false)"><ng-icon class="i" name="lucideX" aria-hidden="true" /></button>
        </div>
        <div class="box">
          @for (g of grupo(); track g.projetoGitLabId) {
            <div class="ck" [class.ja]="g.cadastrado">
              <input type="checkbox" [attr.aria-label]="'Selecionar ' + g.caminho" [checked]="g.cadastrado || marcado(g)" [disabled]="g.cadastrado" (change)="marcar(g, $any($event.target).checked)" />
              <span class="mono">{{ g.caminho }}</span>
              @if (g.cadastrado) {
                <span class="dica-g" style="margin-left:auto">já cadastrado</span>
              } @else {
                <select class="sel sm" [attr.aria-label]="'Stack de ' + g.caminho" [title]="g.stackSugerida ? 'Sugerida pelo APP_TECHNOLOGY do .gitlab-ci.yml' : 'Sem APP_TECHNOLOGY no .gitlab-ci.yml'" (change)="definirStack(g, $any($event.target).value)">
                  @for (s of stacksDisponiveis; track s.id) { <option [value]="s.id" [selected]="s.id === stack(g)">{{ s.rotulo }}</option> }
                </select>
              }
            </div>
          } @empty {
            <div class="ck dica-g">Nenhum projeto no grupo.</div>
          }
        </div>
        @if (mensagem(); as aviso) { <p class="erro-tx" role="alert">{{ aviso }}</p> }
        <p class="obs"><ng-icon class="i" name="lucideServer" aria-hidden="true" />Entra com os ambientes padrão e stack <span class="dic" title="Lida do APP_TECHNOLOGY no .gitlab-ci.yml, quando existe">sugerida</span>.</p>
        <div class="acoes dir">
          <button type="button" class="btn g" (click)="gavetaAberta.set(false)">Cancelar</button>
          <button type="button" class="btn p" [disabled]="enviando() || marcados().size === 0" [title]="marcados().size ? '' : 'Marque ao menos um projeto'" (click)="cadastrarMarcados()">
            <ng-icon class="i" name="lucidePlus" aria-hidden="true" />{{ marcados().size ? 'Adicionar ' + marcados().size + (marcados().size > 1 ? ' projetos' : ' projeto') : 'Adicionar' }}
          </button>
        </div>
      </div>
    </hlm-sheet>
  `,
})
export class ProjetosAbaComponent {
  readonly projetos = input.required<ProjetoResumo[]>();
  readonly podeEditar = input(false);
  /** Projetos do grupo do GitLab (a página os carrega quando a gaveta abre). */
  readonly grupo = input<ProjetoGitLabItem[]>([]);
  readonly erro = input<string | null>(null);
  readonly cadastrar = input.required<(itens: NovoProjeto[]) => Promise<ResultadoComando>>();

  /** T1: a coluna Webhook só existe com `Features:T1` ligado; Reexecutar, só para MOR (a page decide). */
  readonly webhookVisivel = input(false);
  readonly podeReexecutar = input(false);
  readonly reexecutarWebhook = output<string>();

  readonly adicionar = output<void>();
  readonly alterarProjeto = input.required<(projetoId: string, stack: string, ativo: boolean) => Promise<ResultadoComando>>();
  readonly alterarDependencias = input.required<(projetoId: string, dependeDe: string[]) => Promise<ResultadoComando>>();
  readonly alterarAmbiente = input.required<(projetoId: string, ambiente: string, habilitado: boolean) => Promise<ResultadoComando>>();
  readonly grupoCaminho = input('');
  readonly aplicacaoId = input('');
  readonly auditoria = input(false);

  protected readonly stacksDisponiveis = STACKS;
  protected readonly rascunho = signal<Rascunho | null>(null);
  protected readonly editado = computed(() => this.projetos().find((p) => p.id === this.rascunho()?.id) ?? null);
  protected readonly erroDaGaveta = signal<string | null>(null);

  protected readonly gavetaAberta = signal(false);
  protected readonly enviando = signal(false);
  protected readonly mensagem = signal<string | null>(null);
  protected readonly marcados = signal<ReadonlySet<number>>(new Set());
  private readonly stacks = signal<Record<string, string>>({});

  protected rotuloWebhook(w: WebhookProjeto): string {
    const estado = w.estado ?? '';
    return ROTULO_WEBHOOK[estado] ?? estado;
  }

  protected erroWebhook(codigo: string): string {
    return ERRO_WEBHOOK[codigo] ?? 'Não foi possível registrar o webhook no GitLab.';
  }

  protected disponiveis():ProjetoGitLabItem[] {
    return this.grupo().filter((g) => !g.cadastrado);
  }

  protected rotuloStack(stack: string | undefined): string {
    return STACKS.find((s) => s.id === stack)?.rotulo ?? stack ?? '';
  }

  protected ambientesDe(p: ProjetoResumo): { id: string; rotulo: string; nome: string; habilitado: boolean }[] {
    return AMBIENTES.flatMap((a) => {
      const ambiente = p.ambientes?.find((x) => x.ambiente === a.id);
      return ambiente ? [{ id: a.id, rotulo: a.rotulo, nome: 'nome' in a ? a.nome : a.id, habilitado: !!ambiente.habilitado }] : [];
    });
  }

  protected dependencias(p: ProjetoResumo): string {
    return this.projetos()
      .filter((o) => (p.dependeDe ?? []).includes(o.id ?? ''))
      .map((o) => o.nome)
      .join(', ');
  }

  protected editar(p: ProjetoResumo): void {
    this.erroDaGaveta.set(null);
    this.rascunho.set({
      id: p.id ?? '',
      stack: p.stack ?? '',
      ativo: p.ativo !== false,
      dependeDe: [...(p.dependeDe ?? [])],
      ambientes: Object.fromEntries(this.ambientesDe(p).map((a) => [a.id, a.habilitado])),
    });
  }

  protected mudar(mudanca: Partial<Rascunho>): void {
    this.rascunho.update((r) => (r ? { ...r, ...mudanca } : r));
  }

  protected alternarDependencia(id: string, ligado: boolean): void {
    const atual = this.rascunho()?.dependeDe ?? [];
    this.mudar({ dependeDe: ligado ? [...atual, id] : atual.filter((x) => x !== id) });
  }

  protected alternarAmbiente(ambiente: string, habilitado: boolean): void {
    this.mudar({ ambientes: { ...this.rascunho()?.ambientes, [ambiente]: habilitado } });
  }

  /** Desabilitar um ambiente com destino guarda os destinos, mas ele deixa de publicar. */
  protected avisoDeAmbientes(p: ProjetoResumo): string {
    const perde = this.ambientesDe(p).filter((a) => a.habilitado && !this.rascunho()?.ambientes[a.id] && p.ambientes?.find((x) => x.ambiente === a.id)?.destinos?.length);
    return perde.length ? `Desabilitar ${perde.map((a) => a.rotulo).join(', ')}: os destinos ficam guardados, mas o ambiente deixa de publicar.` : '';
  }

  /** Manda só o que mudou; para na primeira recusa e mantém a gaveta aberta. */
  protected async salvarProjeto(): Promise<void> {
    const r = this.rascunho();
    const p = this.editado();
    if (!r || !p) return;
    const comandos: (() => Promise<ResultadoComando>)[] = [];
    if (r.stack !== (p.stack ?? '') || r.ativo !== (p.ativo !== false)) comandos.push(() => this.alterarProjeto()(r.id, r.stack, r.ativo));
    const antes = p.dependeDe ?? [];
    if (antes.length !== r.dependeDe.length || antes.some((id) => !r.dependeDe.includes(id))) comandos.push(() => this.alterarDependencias()(r.id, r.dependeDe));
    for (const a of this.ambientesDe(p)) {
      if (r.ambientes[a.id] !== a.habilitado) comandos.push(() => this.alterarAmbiente()(r.id, a.id, r.ambientes[a.id]));
    }
    this.enviando.set(true);
    this.erroDaGaveta.set(null);
    try {
      for (const comando of comandos) {
        const resultado = await comando();
        if (!resultado.ok) {
          this.erroDaGaveta.set(resultado.mensagem ?? 'Não foi possível salvar o projeto.');
          return;
        }
      }
      this.rascunho.set(null);
    } finally {
      this.enviando.set(false);
    }
  }

  abrir(): void {
    this.marcados.set(new Set());
    this.stacks.set({});
    this.mensagem.set(null);
    this.adicionar.emit();
    this.gavetaAberta.set(true);
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    this.gavetaAberta.set(estado === 'open');
  }

  protected marcado(g: ProjetoGitLabItem): boolean {
    return this.marcados().has(g.projetoGitLabId ?? 0);
  }

  protected marcar(g: ProjetoGitLabItem, ligado: boolean): void {
    this.marcados.update((atual) => {
      const novo = new Set(atual);
      if (ligado) novo.add(g.projetoGitLabId ?? 0);
      else novo.delete(g.projetoGitLabId ?? 0);
      return novo;
    });
  }

  protected stack(g: ProjetoGitLabItem): string {
    return this.stacks()[String(g.projetoGitLabId)] ?? g.stackSugerida ?? 'outro';
  }

  protected definirStack(g: ProjetoGitLabItem, texto: string): void {
    this.stacks.update((atual) => ({ ...atual, [String(g.projetoGitLabId)]: texto }));
  }

  protected async cadastrarMarcados(): Promise<void> {
    const itens = this.disponiveis()
      .filter((g) => this.marcado(g))
      .map((g) => ({ projetoGitLabId: g.projetoGitLabId ?? 0, stack: this.stack(g) }));
    this.enviando.set(true);
    this.mensagem.set(null);
    try {
      const resultado = await this.cadastrar()(itens);
      if (resultado.ok) this.gavetaAberta.set(false);
      else this.mensagem.set(resultado.mensagem ?? 'Não foi possível cadastrar os projetos selecionados.');
    } finally {
      this.enviando.set(false);
    }
  }
  /** A lista vem inteira da API; a página é cortada aqui. */
  protected readonly ordem = ordenar(
    computed(() => this.projetos()),
    {
      projeto: (p) => p.caminho,
      stack: (p) => this.rotuloStack(p.stack),
      ambientes: (p) => this.ambientesDe(p).filter((a) => a.habilitado).length,
      depende: (p) => this.dependencias(p),
      webhook: (p) => (p.webhook ? this.rotuloWebhook(p.webhook) : null),
      criado: (p) => p.id,
    },
    { coluna: 'criado', sentido: 'desc' },
  );
  protected readonly paginas = paginar(this.ordem.linhas);
}
