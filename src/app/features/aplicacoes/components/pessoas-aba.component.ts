import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { BrnSheetImports } from '@spartan-ng/brain/sheet';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { RouterLink } from '@angular/router';
import { lucideCheck, lucideChevronRight, lucideClock, lucideLock, lucidePlus, lucideSearch, lucideUsers, lucideX } from '@ng-icons/lucide';
import type { ResultadoComando } from '../aplicacoes.service';
import type { PapelResumo, PessoaLista } from '../aplicacoes.tipos';

import { OrdenarColuna, ordenar } from '../../../shared/ui/ordenar/ordenar';
export const PAPEIS = [
  { id: 'analista', rotulo: 'Analista', dica: 'Mantém projetos, ambientes, destinos e a configuração de publicação' },
  { id: 'membro', rotulo: 'Membro', dica: 'Abre Entrega (seleciona as Fatias), reexecuta' },
  { id: 'aprovador-tecnico', rotulo: 'Aprovador técnico', dica: 'Aprova a MR da Fatia, o QA e o HML; aprova Exceções; ajusta a política de segurança' },
  { id: 'aprovador-negocio', rotulo: 'Aprovador de negócio', dica: 'Libera e exclui Fatias, lendo as Notas de entrega' },
  { id: 'publicador', rotulo: 'Publicador', dica: 'Confirma a produção e usa o Atalho' },
] as const;

interface PessoaDaMatriz {
  usuario: string;
  nome: string;
  email: string;
  /** papel → id do vínculo (vazio enquanto não gravado). */
  papeis: Map<string, string>;
}

function matriz(papeis: PapelResumo[]): PessoaDaMatriz[] {
  const porUsuario = new Map<string, PessoaDaMatriz>();
  for (const p of papeis) {
    const usuario = p.usuario ?? '';
    const existente = porUsuario.get(usuario) ?? { usuario, nome: p.nome || usuario, email: p.email ?? '', papeis: new Map<string, string>() };
    existente.papeis.set(p.papel ?? '', p.id ?? '');
    porUsuario.set(usuario, existente);
  }
  return [...porUsuario.values()];
}
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

/**
 * Aba Pessoas e papéis: matriz pessoa × papel (marcar vincula, desmarcar desvincula) e a gaveta "Adicionar
 * pessoa", que busca em `Pessoa` (quem já entrou na Esteira). Só `podeGerenciarPapeis` vê as ações.
 */
@Component({
  selector: 'est-pessoas-aba',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrdenarColuna, HlmSheetImports, BrnSheetImports, NgIcon, RouterLink, PaginacaoComponent],
  providers: [provideIcons({ lucideCheck, lucideChevronRight, lucideClock, lucideLock, lucidePlus, lucideSearch, lucideUsers, lucideX })],
  template: `
    @if (!podeGerenciar()) {
      <div class="so-leitura"><ng-icon class="i" name="lucideLock" aria-hidden="true" />Somente leitura · quem altera: MOR</div>
    }
    <div class="mor-g"><span><strong style="color:var(--tx2)">MOR</strong> pode tudo, sem papel aqui.</span></div>
    @if (erro(); as mensagem) {
      <p class="erro-tx" role="alert">{{ mensagem }}</p>
    }
    <div class="box tw">
      <table class="pap">
        <thead>
          <tr>
            <th [attr.aria-sort]="ordem.aria('pessoa')"><est-ordenar [sentido]="ordem.sentido('pessoa')" (alternar)="ordem.por('pessoa')">Pessoa</est-ordenar></th>
            @for (p of papeisDisponiveis; track p.id) {
              <th class="c" [attr.aria-sort]="ordem.aria(p.id)"><est-ordenar [sentido]="ordem.sentido(p.id)" (alternar)="ordem.por(p.id)"><span class="dic" [title]="p.dica">{{ p.rotulo }}</span></est-ordenar></th>
            }
            @if (podeGerenciar()) { <th><span class="sr-only">Tirar</span></th> }
          </tr>
        </thead>
        <tbody>
          @for (pessoa of paginas.visiveis(); track pessoa.usuario) {
            <tr [class.nova]="nova(pessoa)">
              <td>
                <div class="pessoa"><span class="av sm" aria-hidden="true">{{ iniciais(pessoa.nome) }}</span><div>{{ pessoa.nome }}<small class="mono">{{ pessoa.email }}</small></div></div>
                @if (!pessoa.papeis.size) { <div class="erro-tx">marque ao menos um papel</div> }
              </td>
              @for (p of papeisDisponiveis; track p.id) {
                <td class="c">
                  @if (podeGerenciar()) {
                    <input type="checkbox" [attr.aria-label]="pessoa.nome + ': ' + p.rotulo" [checked]="pessoa.papeis.has(p.id)" (change)="alternar(pessoa, p.id, $any($event.target).checked)" />
                  } @else if (pessoa.papeis.has(p.id)) {
                    <span class="stat ok"><ng-icon class="i" name="lucideCheck" aria-hidden="true" /><span class="sr-only">sim</span></span>
                  } @else {
                    <span aria-hidden="true" style="color:var(--ln2)">—</span><span class="sr-only">não</span>
                  }
                </td>
              }
              @if (podeGerenciar()) {
                <td class="dir"><button type="button" class="icone" [title]="'Tirar ' + pessoa.nome + ' da aplicação'" [attr.aria-label]="'Tirar ' + pessoa.nome + ' da aplicação'" (click)="tirar(pessoa.usuario)"><ng-icon class="i" name="lucideX" aria-hidden="true" /></button></td>
              }
            </tr>
          } @empty {
            <tr><td [attr.colspan]="podeGerenciar() ? 7 : 6">Ninguém tem papel nesta aplicação ainda.</td></tr>
          }
        </tbody>
      </table>
      @if (paginas.total() > 5) {
        <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
      }
    </div>
    @if (auditoria()) {
      <div class="links"><a class="link-aud" routerLink="/auditoria" [queryParams]="{ app: aplicacaoId(), cat: 'papeis' }"><ng-icon class="i" name="lucideClock" aria-hidden="true" />Quem deu ou tirou papel: ver na auditoria<ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></a></div>
    }

    <hlm-sheet side="right" [state]="gavetaAberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <div class="gaveta" *hlmSheetPortal>
        <div class="dh">
          <div><span class="pill blue">MOR</span><h2 brnSheetTitle>Adicionar pessoa</h2></div>
          <button type="button" class="x" aria-label="Fechar" (click)="gavetaAberta.set(false)"><ng-icon class="i" name="lucideX" aria-hidden="true" /></button>
        </div>
        <label class="campo" style="margin-bottom:10px">
          <ng-icon class="i" name="lucideSearch" aria-hidden="true" />
          <input type="search" aria-label="Buscar pessoa" placeholder="Nome ou e-mail" (change)="buscar($any($event.target).value)" />
        </label>
        @if (resultados(); as lista) {
          <div class="box">
            @for (r of lista; track r.sub) {
              <button type="button" class="res" [class.ja]="jaTem(r.sub)" [disabled]="jaTem(r.sub)" (click)="incluir(r)">
                <span class="av sm" aria-hidden="true">{{ iniciais(r.nome ?? '') }}</span>{{ r.nome }}<span class="mono" style="color:var(--di)">{{ r.email }}</span>
                <span class="dir">@if (jaTem(r.sub)) { já tem papel } @else { <ng-icon class="i" name="lucidePlus" aria-hidden="true" />Adicionar }</span>
              </button>
            } @empty {
              <div class="empty" style="border:0">Ninguém encontrado</div>
            }
          </div>
        }
        <p class="obs"><ng-icon class="i" name="lucideUsers" aria-hidden="true" />Entra como Membro; ajuste na tabela antes de salvar. Só aparece quem já entrou na Esteira.</p>
        <div class="acoes dir"><button type="button" class="btn g" (click)="gavetaAberta.set(false)">Fechar</button></div>
      </div>
    </hlm-sheet>
  `,
})
export class PessoasAbaComponent {
  readonly papeis = input.required<PapelResumo[]>();
  readonly podeGerenciar = input(false);
  readonly erro = input<string | null>(null);
  readonly buscarPessoas = input.required<(texto: string) => Promise<PessoaLista[]>>();
  readonly vincular = input.required<(usuario: string, papel: string) => Promise<ResultadoComando>>();
  readonly desvincular = input.required<(id: string) => Promise<void>>();
  readonly aplicacaoId = input('');
  readonly auditoria = input(false);

  protected readonly papeisDisponiveis = PAPEIS;
  protected readonly gavetaAberta = signal(false);
  protected readonly resultados = signal<PessoaLista[] | null>(null);
  readonly salvando = signal(false);
  /** `null` = nada mexido: a tabela é o que veio da API. */
  private readonly rascunho = signal<PessoaDaMatriz[] | null>(null);

  private readonly gravadas = computed(() => matriz(this.papeis()));
  protected readonly pessoas = computed(() => this.rascunho() ?? this.gravadas());

  private readonly aIncluir = computed(() => {
    const atuais = new Map(this.gravadas().map((p) => [p.usuario, p]));
    return this.pessoas().flatMap((p) => [...p.papeis.keys()].filter((papel) => !atuais.get(p.usuario)?.papeis.has(papel)).map((papel) => ({ usuario: p.usuario, papel })));
  });
  private readonly aTirar = computed(() => {
    const desejadas = new Map(this.pessoas().map((p) => [p.usuario, p]));
    return this.gravadas().flatMap((p) => [...p.papeis].filter(([papel]) => !desejadas.get(p.usuario)?.papeis.has(papel)).map(([, id]) => id));
  });
  readonly sujo = computed(() => this.aIncluir().length + this.aTirar().length > 0);
  /** Por que não dá para salvar (vazio quando dá). */
  readonly impedimento = computed(() => (this.pessoas().some((p) => !p.papeis.size) ? 'Toda pessoa precisa de ao menos um papel' : ''));

  protected nova(pessoa: PessoaDaMatriz): boolean {
    return !this.gravadas().some((p) => p.usuario === pessoa.usuario);
  }

  protected iniciais(nome: string): string {
    return nome.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();
  }

  protected jaTem(sub: string | undefined): boolean {
    return this.pessoas().some((p) => p.usuario === sub);
  }

  protected alternar(pessoa: PessoaDaMatriz, papel: string, ligado: boolean): void {
    this.rascunho.set(
      this.pessoas().map((p) => {
        if (p.usuario !== pessoa.usuario) return p;
        const papeis = new Map(p.papeis);
        if (ligado) papeis.set(papel, this.gravadas().find((g) => g.usuario === p.usuario)?.papeis.get(papel) ?? '');
        else papeis.delete(papel);
        return { ...p, papeis };
      }),
    );
  }

  protected tirar(usuario: string): void {
    this.rascunho.set(this.pessoas().filter((p) => p.usuario !== usuario));
  }

  /** Entra como Membro; só vale depois de "Salvar papéis". */
  protected incluir(r: PessoaLista): void {
    this.rascunho.set([...this.pessoas(), { usuario: r.sub ?? '', nome: r.nome ?? '', email: r.email ?? '', papeis: new Map([['membro', '']]) }]);
    this.gavetaAberta.set(false);
  }

  descartar(): void {
    this.rascunho.set(null);
  }

  async gravar(): Promise<void> {
    this.salvando.set(true);
    try {
      for (const { usuario, papel } of this.aIncluir()) {
        if (!(await this.vincular()(usuario, papel)).ok) return;
      }
      for (const id of this.aTirar()) await this.desvincular()(id);
      this.rascunho.set(null);
    } finally {
      this.salvando.set(false);
    }
  }

  abrir(): void {
    this.resultados.set(null);
    this.gavetaAberta.set(true);
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    this.gavetaAberta.set(estado === 'open');
  }

  protected async buscar(texto: string): Promise<void> {
    try {
      this.resultados.set(await this.buscarPessoas()(texto));
    } catch {
      this.resultados.set([]);
    }
  }
  /** A lista vem inteira da API; a página é cortada aqui. */
  /** Quem acabou de entrar (vínculo ainda sem id) conta como o mais recente. */
  protected readonly ordem = ordenar<PessoaDaMatriz, string>(
    this.pessoas,
    {
      pessoa: (p) => p.nome,
      criado: (p) => ([...p.papeis.values()].some((id) => !id) ? '~' : [...p.papeis.values()].sort().at(-1)),
      ...Object.fromEntries(PAPEIS.map((papel) => [papel.id, (p: PessoaDaMatriz) => (p.papeis.has(papel.id) ? 1 : 0)])),
    },
    { coluna: 'criado', sentido: 'desc' },
  );
  protected readonly paginas = paginar(this.ordem.linhas);
}
