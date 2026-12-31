import { ChangeDetectionStrategy, Component, DestroyRef, ViewEncapsulation, computed, inject, signal, viewChild } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBookOpen, lucideBox, lucideBug, lucideCheck, lucideChevronRight, lucideCircleCheck, lucideFilePen, lucideGitCommitHorizontal, lucideLayoutGrid, lucidePlus, lucideServer, lucideSettings, lucideShield, lucideUsers } from '@ng-icons/lucide';
import { BrnTabsImports } from '@spartan-ng/brain/tabs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AplicacaoGavetaComponent } from '../components/aplicacao-gaveta.component';
import { AmbientesAbaComponent } from '../components/ambientes-aba.component';
import { DastAbaComponent } from '../components/dast-aba.component';
import { DocumentacaoAbaComponent } from '../components/documentacao-aba.component';
import { PessoasAbaComponent } from '../components/pessoas-aba.component';
import { PoliticaAbaComponent } from '../components/politica-aba.component';
import { ProjetosAbaComponent, type NovoProjeto } from '../components/projetos-aba.component';
import { AplicacoesService, type FormDestino, type FormDocumentacao } from '../aplicacoes.service';
import type { AlterarPoliticaRequest, ProjetoGitLabItem } from '../aplicacoes.tipos';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { WorkspaceCampoComponent } from '../components/workspace-campo.component';
import { TetoCustoCampoComponent } from '../components/teto-custo-campo.component';
import { PrazoLimpezaCampoComponent } from '../components/prazo-limpeza-campo.component';

const ABAS = [
  { id: 'projetos', rotulo: 'Projetos', icone: 'lucideBox' },
  { id: 'ambientes', rotulo: 'Ambientes e destinos', icone: 'lucideServer' },
  { id: 'documentacao', rotulo: 'Documentação', icone: 'lucideBookOpen' },
  { id: 'politica', rotulo: 'Política de segurança', icone: 'lucideShield' },
  { id: 'dast', rotulo: 'DAST', icone: 'lucideBug' },
  { id: 'pessoas', rotulo: 'Pessoas e papéis', icone: 'lucideUsers' },
] as const;

@Component({
  selector: 'est-aplicacao-detalhe-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/aplicacoes.css',
  providers: [provideIcons({ lucideBookOpen, lucideBox, lucideBug, lucideCheck, lucideChevronRight, lucideCircleCheck, lucideFilePen, lucideGitCommitHorizontal, lucideLayoutGrid, lucidePlus, lucideServer, lucideSettings, lucideShield, lucideUsers })],
  imports: [RouterLink, NgIcon, BrnTabsImports, AplicacaoGavetaComponent, ProjetosAbaComponent, AmbientesAbaComponent, DocumentacaoAbaComponent, PoliticaAbaComponent, DastAbaComponent, PessoasAbaComponent, WorkspaceCampoComponent, TetoCustoCampoComponent, PrazoLimpezaCampoComponent],
  template: `
    @if (dominio.naoEncontrada()) {
      <h1>Aplicação não encontrada</h1>
      <p class="txt">Ela não existe ou você não tem acesso a ela.</p>
      <a class="btn g" style="margin-top:16px" routerLink="/aplicacoes">Voltar para Aplicações</a>
    } @else if (dominio.detalhe(); as a) {
      <div class="crumb"><ng-icon class="i" name="lucideLayoutGrid" aria-hidden="true" /><a routerLink="/aplicacoes">Aplicações</a><ng-icon class="i" name="lucideChevronRight" aria-hidden="true" />{{ a.nome }}</div>
      <div class="head">
        <h1>
          {{ a.nome }}
          @if (a.ativa) { <span class="pill ok"><ng-icon class="i" name="lucideCircleCheck" aria-hidden="true" />Ativa</span> } @else { <span class="pill">Inativa</span> }
        </h1>
        @if (dominio.permissoes()?.podeEditarCadastro) {
          <div class="acoes-topo"><button type="button" class="btn g" (click)="editar()"><ng-icon class="i" name="lucideFilePen" aria-hidden="true" />Editar aplicação</button></div>
        }
      </div>
      <div class="meta">
        <span class="mono">{{ a.sigla }}</span>
        <span><ng-icon class="i" name="lucideGitCommitHorizontal" aria-hidden="true" /><span class="mono">{{ a.grupo }}</span></span>
        <span><ng-icon class="i" name="lucideBox" aria-hidden="true" />{{ a.projetos?.length ?? 0 }} {{ a.projetos?.length === 1 ? 'projeto' : 'projetos' }}</span>
      </div>

      <div [brnTabs]="aba()" (tabActivated)="aba.set($event)">
        <section class="panel">
          <div class="ph"><h2><span class="ib"><ng-icon class="i" name="lucideLayoutGrid" aria-hidden="true" /></span>Cadastro</h2></div>
          <div brnTabsList class="tabs cadastro" aria-label="Seções da aplicação">
            @for (t of abas(); track t.id) {
              <button type="button" class="tab" [brnTabsTrigger]="t.id" [class.on]="aba() === t.id">
                <ng-icon class="i" [name]="t.icone" aria-hidden="true" />{{ t.rotulo }}
                @if (t.id === 'projetos') { <span class="n">{{ a.projetos?.length ?? 0 }}</span> }
                @if (t.id === 'pessoas') { <span class="n">{{ pessoasComPapel() }}</span> }
              </button>
            }
          </div>

          <div brnTabsContent="projetos">
            <est-projetos-aba
              [projetos]="a.projetos ?? []"
              [podeEditar]="dominio.permissoes()?.podeEditar ?? false"
              [grupo]="dominio.projetosDoGrupo()"
              [grupoCaminho]="a.grupo ?? ''"
              [aplicacaoId]="a.id ?? ''"
              [auditoria]="flags.isEnabled('X1')"
              [erro]="dominio.erroDeProjetos()"
              [cadastrar]="cadastrarProjetos"
              [alterarProjeto]="alterarProjeto"
              [alterarDependencias]="alterarDependencias"
              [alterarAmbiente]="alterarAmbiente"
              [webhookVisivel]="flags.isEnabled('T1')"
              [podeReexecutar]="dominio.permissoes()?.podeEditar ?? false"
              (reexecutarWebhook)="dominio.reexecutarWebhook($event)"
              (adicionar)="carregarGrupo()"
            />
          </div>

          <div brnTabsContent="ambientes">
            <est-ambientes-aba
              [projetos]="a.projetos ?? []"
              [podeEditar]="dominio.permissoes()?.podeEditar ?? false"
              [erro]="dominio.erroDeProjetos()"
              [salvar]="salvarDestino"
              [aplicacaoId]="a.id ?? ''"
              [auditoria]="flags.isEnabled('X1')"
              (remover)="dominio.removerDestino($event.projetoId, $event.ambiente, $event.destinoId)"
            />
          </div>

          <div brnTabsContent="documentacao">
            <est-documentacao-aba
              [projetos]="a.projetos ?? []"
              [podeEditar]="dominio.permissoes()?.podeEditar ?? false"
              [salvar]="salvarDocumentacao"
              [aplicacaoId]="a.id ?? ''"
              [auditoria]="flags.isEnabled('X1')"
              (remover)="dominio.removerDocumentacao($event.projetoId, $event.documentacaoId)"
            />
          </div>

          <div brnTabsContent="politica">
            <est-politica-aba
              [politicas]="a.politicas ?? []"
              [podeEditar]="dominio.permissoes()?.podeEditarPolitica ?? false"
              [erro]="dominio.erroDePolitica()"
              [ehAdmin]="ehAdmin()"
              [salvar]="salvarPolitica"
              [aplicacaoId]="a.id ?? ''"
              [auditoria]="flags.isEnabled('X1')"
              [excecoes]="flags.isEnabled('E2b')"
            />
          </div>

          <div brnTabsContent="dast">
            <est-dast-aba
              [projetos]="a.projetos ?? []"
              [podeEditar]="dominio.permissoes()?.podeEditarPolitica ?? false"
              [salvar]="salvarScan"
              [aplicacaoId]="a.id ?? ''"
              [auditoria]="flags.isEnabled('X1')"
            />
          </div>

          <div brnTabsContent="pessoas">
            <est-pessoas-aba
              [papeis]="a.papeis ?? []"
              [podeGerenciar]="dominio.permissoes()?.podeGerenciarPapeis ?? false"
              [erro]="dominio.erroDePapeis()"
              [buscarPessoas]="buscarPessoas"
              [vincular]="vincularPapel"
              [desvincular]="desvincularPapel"
              [aplicacaoId]="a.id ?? ''"
              [auditoria]="flags.isEnabled('X1')"
            />
          </div>

          @if (temConfiguracao()) {
            <div brnTabsContent="cadastro">
              @if (flags.isEnabled('P1')) {
                <est-workspace-campo
                  [workspace]="a.workspace"
                  [podeEditar]="dominio.permissoes()?.podeEditarCadastro ?? false"
                  [grupo]="dominio.projetosDoGrupo()"
                  [erro]="dominio.erroDoWorkspace()"
                  [definir]="definirWorkspace"
                  (carregar)="carregarGrupo()"
                />
              }
              @if (flags.isEnabled('X3')) {
                <est-teto-custo-campo [teto]="a.tetoCusto" [podeEditar]="dominio.podeEditarTetoCusto()" [definir]="definirTetoCusto" />
              }
              @if (flags.isEnabled('E8b') && a.prazoDias !== undefined && a.prazoDias !== null) {
                <est-prazo-limpeza-campo [prazoDias]="a.prazoDias" [podeEditar]="dominio.podeEditarTetoCusto()" [definir]="definirPrazoLimpeza" />
              }
            </div>
          }
        </section>
      </div>

      <div class="barra-acao">
        @if (aba() === 'projetos' && dominio.permissoes()?.podeEditar) {
          <button type="button" class="btn p" (click)="abaProjetos()?.abrir()"><ng-icon class="i" name="lucidePlus" aria-hidden="true" />Adicionar projetos</button>
        }
        @if (aba() === 'documentacao' && dominio.permissoes()?.podeEditar) {
          <button type="button" class="btn p" (click)="abaDocumentacao()?.abrirNova()"><ng-icon class="i" name="lucidePlus" aria-hidden="true" />Nova documentação</button>
        }
        @if (aba() === 'politica' && dominio.permissoes()?.podeEditarPolitica) {
          @if (abaPolitica(); as pol) {
            <button type="button" class="btn g" [disabled]="!pol.sujo()" (click)="pol.descartar()">Descartar</button>
            <button type="button" class="btn p" [disabled]="!pol.sujo() || pol.salvando()" [title]="pol.sujo() ? '' : 'Nada alterado'" (click)="pol.gravar()"><ng-icon class="i" name="lucideCheck" aria-hidden="true" />Salvar política</button>
          }
        }
        @if (aba() === 'pessoas' && dominio.permissoes()?.podeGerenciarPapeis) {
          @if (abaPessoas(); as pes) {
            <button type="button" class="btn g" (click)="pes.abrir()"><ng-icon class="i" name="lucidePlus" aria-hidden="true" />Adicionar pessoa</button>
            <button type="button" class="btn g" [disabled]="!pes.sujo()" (click)="pes.descartar()">Descartar</button>
            <button type="button" class="btn p" [disabled]="!pes.sujo() || !!pes.impedimento() || pes.salvando()" [title]="pes.impedimento() || (pes.sujo() ? '' : 'Nada alterado')" (click)="pes.gravar()"><ng-icon class="i" name="lucideCheck" aria-hidden="true" />Salvar papéis</button>
          }
        }
      </div>

      <est-aplicacao-gaveta modo="editar" [aplicacao]="a" [salvar]="alterarCadastro" [(aberta)]="gavetaAberta" />
    } @else {
      <p class="txt" role="status">Carregando…</p>
    }
  `,
})
export class AplicacaoDetalhePage {
  protected readonly dominio = inject(AplicacoesService);
  protected readonly flags = inject(FeatureFlagsService);
  private readonly sessao = inject(AuthService);
  protected readonly ehAdmin = computed(() => this.sessao.usuario()?.perfis.includes('mor') ?? false);
  protected readonly definirWorkspace = (projeto: ProjetoGitLabItem | null) =>
    this.dominio.definirWorkspace(this.dominio.detalhe()?.id ?? '', projeto);
  protected readonly definirTetoCusto = (valor: number | null) => this.dominio.definirTetoCusto(this.dominio.detalhe()?.id ?? '', valor);
  protected readonly definirPrazoLimpeza = (valor: number | null) => this.dominio.definirPrazoLimpeza(this.dominio.detalhe()?.id ?? '', valor);
  /** Workspace, teto de custo e prazo da limpeza (flags) não estão no protótipo: aba própria, só quando há algum. */
  protected readonly temConfiguracao = computed(() => {
    const prazo = this.dominio.detalhe()?.prazoDias;
    return this.flags.isEnabled('P1') || this.flags.isEnabled('X3') || (this.flags.isEnabled('E8b') && prazo !== undefined && prazo !== null);
  });
  protected readonly abas = computed(() => [...ABAS, ...(this.temConfiguracao() ? [{ id: 'cadastro', rotulo: 'Configuração', icone: 'lucideSettings' }] : [])]);
  protected readonly aba = signal<string>('projetos');
  protected readonly abaProjetos = viewChild(ProjetosAbaComponent);
  protected readonly abaDocumentacao = viewChild(DocumentacaoAbaComponent);
  protected readonly abaPolitica = viewChild(PoliticaAbaComponent);
  protected readonly abaPessoas = viewChild(PessoasAbaComponent);
  protected readonly gavetaAberta = signal(false);
  private readonly gaveta = viewChild(AplicacaoGavetaComponent);

  constructor() {
    const rota = inject(ActivatedRoute).paramMap.subscribe((p) => void this.dominio.carregarDetalhe(p.get('id') ?? ''));
    inject(DestroyRef).onDestroy(() => rota.unsubscribe());
  }

  /** Funções (e não métodos) porque os componentes das abas, sem serviço, recebem a ação por `input`. */
  protected readonly cadastrarProjetos = (itens: NovoProjeto[]) => this.dominio.cadastrarProjetos(this.dominio.detalhe()?.id ?? '', itens);
  protected readonly salvarDestino = (projetoId: string, ambiente: string, destinoId: string | null, form: FormDestino) =>
    this.dominio.salvarDestino(projetoId, ambiente, destinoId, form);

  protected readonly salvarDocumentacao = (projetoId: string, documentacaoId: string | null, form: FormDocumentacao) =>
    this.dominio.salvarDocumentacao(projetoId, documentacaoId, form);

  protected readonly salvarScan = (projetoId: string, scan: string) => this.dominio.alterarScan(projetoId, scan);

  protected readonly alterarCadastro = (v: { nome: string; sigla: string; ativa: boolean }) =>
    this.dominio.alterar(this.idDaAplicacao(), { nome: v.nome, sigla: v.sigla, ativa: v.ativa });
  protected readonly salvarPolitica = (ambiente: string, pedido: AlterarPoliticaRequest) =>
    this.dominio.alterarPolitica(this.idDaAplicacao(), ambiente, pedido);
  protected readonly buscarPessoas = (texto: string) => this.dominio.buscarPessoas(texto);
  protected readonly vincularPapel = (usuario: string, papel: string) => this.dominio.vincularPapel(this.idDaAplicacao(), usuario, papel);

  protected readonly alterarProjeto = (projetoId: string, stack: string, ativo: boolean) => this.dominio.alterarProjeto(projetoId, stack, ativo);
  protected readonly alterarDependencias = (projetoId: string, dependeDe: string[]) => this.dominio.substituirDependencias(projetoId, dependeDe);
  protected readonly alterarAmbiente = (projetoId: string, ambiente: string, habilitado: boolean) => this.dominio.alterarAmbiente(projetoId, ambiente, habilitado);
  protected readonly desvincularPapel = (id: string) => this.dominio.desvincularPapel(this.idDaAplicacao(), id);

  protected idDaAplicacao(): string {
    return this.dominio.detalhe()?.id ?? '';
  }

  protected carregarGrupo(): void {
    void this.dominio.carregarProjetosDoGrupo(this.dominio.detalhe()?.id ?? '');
  }

  protected pessoasComPapel(): number {
    return new Set((this.dominio.detalhe()?.papeis ?? []).map((p) => p.usuario)).size;
  }

  protected editar(): void {
    this.gaveta()?.preparar();
    this.gavetaAberta.set(true);
  }
}
