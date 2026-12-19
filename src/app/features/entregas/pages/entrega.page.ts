import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideHistory, lucideTriangleAlert } from '@ng-icons/lucide';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { EntregaTempoRealDevComponent } from '../components/tempo-real-dev.component';
import { EstadoPillComponent } from '../components/estado-pill.component';
import { EtapaPainelComponent } from '../components/etapa-painel.component';
import { FluxoFaixaComponent } from '../components/fluxo-faixa.component';
import { TEXTO_DA_ENTREGA_SUPERADA, rotuloDaEntrega, rotuloDaVez, rotuloDoTempoReal } from '../entregas.apresentacao';
import { AnalisesService } from '../analises.service';
import type { EstadoDasAnalises } from '../analises.tipos';
import { EntregasService } from '../entregas.service';
import { ExcecaoLoteDialogComponent } from '../components/excecao-lote-dialog.component';
import { AprovacoesDaEntregaService } from '../aprovacoes-da-entrega.service';
import { ReprovarEtapaGavetaComponent } from '../components/reprovar-etapa-gaveta.component';
import { AtalhoGavetaComponent } from '../components/atalho-gaveta.component';
import { SubstituirGavetaComponent } from '../components/substituir-gaveta.component';
import { ReexecutarGavetaComponent } from '../components/reexecutar-gaveta.component';
import { OrquestracaoDaEntregaService } from '../orquestracao-da-entrega.service';
import { ExcecoesDaEntregaService } from '../excecoes-da-entrega.service';
import { NotasDoFluxoService } from '../notas.service';
import { NotasDeEntregaComponent } from '../components/notas-de-entrega.component';
import { LiberacaoDaEntregaService } from '../liberacao-da-entrega.service';
import { LiberacaoSecaoComponent, type NotasDaSecao } from '../components/liberacao-secao.component';
import { LiberarGavetaComponent } from '../components/liberar-gaveta.component';
import { DesligarGavetaComponent } from '../components/desligar-gaveta.component';
import { fatiasDaLiberacao, seraAutoaprovacaoDaLiberacao } from '../liberacao-secao.apresentacao';
import { NotasApiService } from '../notas-api.service';
import type { VisaoDasNotas } from '../notas.tipos';
import { PedirExcecaoGavetaComponent } from '../../excecoes/components/pedir-excecao-gaveta.component';

/** Tela da Entrega (E1b): estado no topo, uma faixa por Fluxo, painel da Etapa. Com `Features:E3`, as decisões da Etapa (aprovar, reprovar, confirmar produção). */
@Component({
  selector: 'est-entrega-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, NgIcon, RouterLink, EstadoPillComponent, FluxoFaixaComponent, EtapaPainelComponent, EntregaTempoRealDevComponent, PedirExcecaoGavetaComponent, ExcecaoLoteDialogComponent, ReprovarEtapaGavetaComponent, AtalhoGavetaComponent, SubstituirGavetaComponent, ReexecutarGavetaComponent, NotasDeEntregaComponent, LiberacaoSecaoComponent, LiberarGavetaComponent, DesligarGavetaComponent],
  providers: [provideIcons({ lucideHistory, lucideTriangleAlert })],
  template: `
    <section data-testid="entrega-page">
      @if (entregas.erro() === 'nao-encontrada') {
        <div data-testid="nao-encontrada">
          <h1 class="text-3xl font-semibold tracking-tight text-fg">Entrega não encontrada ou sem acesso</h1>
          <p class="mt-2 text-fg-muted">O endereço não existe, mudou de lugar ou você não tem acesso a esta Aplicação.</p>
          <a routerLink="/" class="mt-4 inline-block text-brand-fg underline underline-offset-4 hover:text-fg">Voltar ao início</a>
        </div>
      } @else if (entregas.erro() === 'falha') {
        <div data-testid="erro" role="alert" class="rounded-xl border border-bad-line bg-bad-soft p-5">
          <h1 class="flex items-center gap-2 text-lg font-semibold text-bad-fg">
            <ng-icon name="lucideTriangleAlert" size="18" aria-hidden="true" />Não foi possível carregar a Entrega
          </h1>
          <p class="mt-1 text-sm text-fg-2">Tente de novo em instantes.</p>
          <button
            type="button"
            data-testid="tentar-de-novo"
            class="mt-3 inline-flex h-8 items-center rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
            (click)="entregas.tentarDeNovo()"
          >Tentar de novo</button>
        </div>
      } @else if (entregas.entrega(); as e) {
        <header data-testid="cabecalho" class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div>
            <h1 class="text-3xl font-semibold tracking-tight text-fg">Entrega de {{ e.aplicacao.nome }}</h1>
            <p class="mt-1 text-sm text-fg-muted">
              Aberta por {{ e.abertaPor.nome }} em <time [attr.datetime]="e.abertaEm">{{ e.abertaEm | date: 'dd/MM/yyyy HH:mm' }}</time>
            </p>
          </div>
          <div class="flex flex-col items-start gap-2 md:items-end">
            <div class="flex flex-wrap items-center gap-2" data-testid="estado-da-entrega">
              <span class="sr-only">Estado da Entrega:</span>
              <est-estado-pill [rotulo]="rotulo()" />
              @if (e.vezDe; as vez) {
                <span data-testid="vez-de" class="text-2xs text-fg-muted">na vez de {{ rotuloDaVez(vez) }}</span>
              }
            </div>
            @if (orquestracao.habilitado() && e.estado === 'superada') {
              <p data-testid="entrega-superada" class="max-w-md text-2xs text-fg-muted md:text-right">{{ textoDaSuperada }}</p>
            }
            @if (rotuloTempoReal(); as rotulo) {
              <span data-testid="tempo-real" aria-live="polite" class="inline-flex items-center gap-1.5 text-2xs text-fg-muted">
                <span aria-hidden="true" class="size-1.5 rounded-full" [class]="entregas.estadoTempoReal() === 'ao-vivo' ? 'bg-ok-fg' : 'bg-fg-dim'"></span>{{ rotulo }}
              </span>
            }
            @if (comAuditoria) {
              <a
                data-testid="ver-na-auditoria"
                [routerLink]="['/auditoria']"
                [queryParams]="{ objeto: e.id }"
                class="inline-flex items-center gap-1.5 text-2xs text-brand-fg underline underline-offset-4 hover:text-fg"
              >
                <ng-icon name="lucideHistory" size="14" aria-hidden="true" />ver na auditoria
              </a>
            }
          </div>
        </header>

        <div class="mt-6 flex flex-col gap-4">
          @for (f of e.fluxos; track f.id) {
            <article [attr.data-testid]="'fluxo-' + f.id" class="rounded-xl border border-line bg-surface-1 p-5 shadow-edge">
              <est-fluxo-faixa [fluxo]="f" [aberta]="abertaDe(f.id)" [atalhoHabilitado]="aprovacoes.habilitado()" (abrir)="entregas.abrirEtapa(f.id, $event)" (usarAtalho)="aprovacoes.abrirAtalho(e.id, f.id)" [orquestracaoHabilitada]="orquestracao.habilitado()" (substituir)="abrirSubstituir(f.id)" />
              @if (entregas.etapaAberta(); as aberta) {
                @if (abertaDe(f.id)) {
                  <est-etapa-painel
                    [etapa]="aberta"
                    [fluxo]="f"
                    [analises]="estadoDasAnalises()"
                    [podePedirExcecao]="excecoes.habilitado() && excecoes.podePedir()"
                    [podeAceitarEmLote]="excecoes.habilitado() && excecoes.podeLote()"
                    [acoesHabilitadas]="aprovacoes.habilitado()"
                    [decidindo]="aprovacoes.decidindo()"
                    [orquestracaoHabilitada]="orquestracao.habilitado()"
                    [reexecutando]="orquestracao.enviando()"
                    [erroDaReexecucao]="alvoDaReexecucao() || fluxoASubstituir() ? null : orquestracao.erro()"
                    (abrirReexecutar)="abrirReexecutar(f.id, aberta.etapa)"
                    [erroDaDecisao]="aprovacoes.reprovarAberto() || aprovacoes.atalhoAberto() ? null : aprovacoes.erro()"
                    (aprovar)="aprovacoes.aprovar(e.id, f.id, aberta.etapa, $event)"
                    (confirmar)="aprovacoes.confirmar(e.id, f.id, $event)"
                    (abrirReprovar)="aprovacoes.abrirReprovar(e.id, f.id, aberta.etapa)"
                    (pedirExcecao)="excecoes.abrirPedido({ aplicacao: e.aplicacao, entregaId: e.id, fluxoId: f.id }, $event)"
                    (aceitarTodos)="excecoes.abrirLote(e.id, f.id, aberta.etapa)"
                    (fechar)="entregas.fecharEtapa()"
                    (abrirAchados)="analises.abrirAchados($event)"
                    (fecharAchados)="analises.fecharAchados()"
                    (filtrar)="analises.filtrarPorSeveridade($event)"
                    (irParaPagina)="analises.irParaPagina($event)"
                    (tentarDeNovo)="analises.tentarDeNovo()"
                    (tentarAchadosDeNovo)="analises.tentarAchadosDeNovo()"
                  />
                  @if (notas.habilitado() && aberta.etapa === 'hml') {
                    <est-notas-de-entrega
                      [visao]="notas.visao()"
                      (salvar)="notas.editar($event.codigoFatia, $event.texto, $event.versao)"
                      (regenerar)="notas.regenerar($event)"
                      (gerar)="notas.gerar()"
                      (tentarDeNovo)="notas.tentarDeNovo()"
                    />
                  }
                }
              }
            </article>
          }
        </div>
        @if (secaoDaLiberacao()) {
          <est-liberacao-secao
            [entrega]="e"
            [notas]="notasDaSecao()"
            [selecao]="liberacao.selecao()"
            [enviando]="liberacao.enviando()"
            [erro]="liberarAberta() || fatiaADesligar() ? null : liberacao.erro()"
            (alternar)="liberacao.alternar($event)"
            (selecionarTodas)="liberacao.selecionarTodas(e)"
            (liberar)="abrirLiberar()"
            (desligar)="abrirDesligar($event)"
            (reexecutar)="liberacao.limparErro(); liberacao.reexecutar(e.id, $event)"
            (reaplicar)="liberacao.limparErro(); liberacao.reaplicar(e.aplicacao.id, $event)"
          />
          <est-liberar-gaveta
            [aberta]="liberarAberta()"
            [fatias]="fatiasParaLiberar()"
            [autoaprovacao]="autoaprovacaoDaLiberacao()"
            [enviando]="liberacao.enviando()"
            [erro]="liberarAberta() ? liberacao.erro() : null"
            (confirmar)="liberar(e.id, $event)"
            (cancelar)="fecharLiberar()"
          />
          <est-desligar-gaveta
            [aberta]="!!fatiaADesligar()"
            [fatia]="fatiaADesligar() ?? ''"
            [enviando]="liberacao.enviando()"
            [erro]="fatiaADesligar() ? liberacao.erro() : null"
            (confirmar)="desligar(e.aplicacao.id, $event)"
            (cancelar)="fecharDesligar()"
          />
        }
        @if (excecoes.habilitado()) {
          <est-pedir-excecao-gaveta
            [aberta]="!!excecoes.achadoDoPedido()"
            [achado]="excecoes.achadoDoPedido()"
            [enviando]="excecoes.pedindo()"
            [erro]="excecoes.erroDoPedido()"
            (enviar)="excecoes.enviarPedido($event)"
            (cancelar)="excecoes.fecharPedido()"
          />
          <est-excecao-lote-dialog
            [aberta]="excecoes.loteAberto()"
            [tipos]="excecoes.loteTipos()"
            [carregando]="excecoes.loteCarregando()"
            [erroDosTipos]="excecoes.loteErroDosTipos()"
            [enviando]="excecoes.loteEnviando()"
            [erro]="excecoes.loteErro()"
            (confirmar)="excecoes.confirmarLote($event)"
            (cancelar)="excecoes.fecharLote()"
          />
        }
        @if (aprovacoes.habilitado()) {
          <est-reprovar-etapa-gaveta
            [aberta]="aprovacoes.reprovarAberto()"
            [etapa]="aprovacoes.etapaDaReprovacao()"
            [enviando]="aprovacoes.decidindo()"
            [erro]="aprovacoes.erro()"
            (enviar)="aprovacoes.reprovar($event)"
            (cancelar)="aprovacoes.fecharReprovar()"
          />
          <est-atalho-gaveta
            [aberta]="aprovacoes.atalhoAberto()"
            [enviando]="aprovacoes.decidindo()"
            [erro]="aprovacoes.atalhoAberto() ? aprovacoes.erro() : null"
            (enviar)="aprovacoes.usarAtalho($event)"
            (cancelar)="aprovacoes.fecharAtalho()"
          />
        }
        @if (orquestracao.habilitado()) {
          <est-substituir-gaveta
            [aberta]="!!fluxoASubstituir()"
            [ocupadoPor]="ocupanteDoSubstituir()"
            [enviando]="orquestracao.enviando()"
            [erro]="fluxoASubstituir() ? orquestracao.erro() : null"
            (enviar)="substituir(e.id, $event)"
            (cancelar)="fecharSubstituir()"
          />
        }
        @if (orquestracao.habilitado()) {
          <est-reexecutar-gaveta
            [aberta]="!!alvoDaReexecucao()"
            [etapa]="alvoDaReexecucao()?.etapa ?? null"
            [enviando]="orquestracao.enviando()"
            [erro]="alvoDaReexecucao() ? orquestracao.erro() : null"
            (enviar)="reexecutar(e.id, $event)"
            (cancelar)="fecharReexecutar()"
          />
        }
        <est-entrega-tempo-real-dev [entregaId]="e.id" />
      } @else if (entregas.carregando()) {
        <p data-testid="carregando" role="status" class="text-fg-muted">Carregando a Entrega…</p>
      }
    </section>
  `,
})
export class EntregaPage implements OnDestroy {
  protected readonly entregas = inject(EntregasService);
  private readonly rota = inject(ActivatedRoute);
  /** Só com `Features:X1` ligado a Auditoria existe: senão nada aparece. */
  protected readonly comAuditoria = inject(FeatureFlagsService).isEnabled('X1');

  protected readonly rotulo = computed(() => rotuloDaEntrega(this.entregas.entrega()?.estado ?? ''));
  protected readonly textoDaSuperada = TEXTO_DA_ENTREGA_SUPERADA;
  protected readonly rotuloDaVez = rotuloDaVez;
  protected readonly rotuloTempoReal = computed(() => rotuloDoTempoReal(this.entregas.estadoTempoReal()));

  protected readonly analises = inject(AnalisesService);
  protected readonly excecoes = inject(ExcecoesDaEntregaService);
  protected readonly aprovacoes = inject(AprovacoesDaEntregaService);
  protected readonly orquestracao = inject(OrquestracaoDaEntregaService);
  protected readonly notas = inject(NotasDoFluxoService);

  protected readonly liberacao = inject(LiberacaoDaEntregaService);
  private readonly injector = inject(Injector);

  /** Seção Liberação (E7c): só com a flag e quando a Entrega está publicada/concluída ou a leitura traz `liberacao`. */
  protected readonly secaoDaLiberacao = computed(() => {
    const e = this.entregas.entrega();
    if (!e || !this.liberacao.habilitado()) return false;
    return e.estado === 'publicada-aguardando-liberacao' || e.estado === 'concluida' || e.fluxos.some((f) => f.fatias.some((x) => !!x.liberacao));
  });
  protected readonly liberarAberta = signal(false);
  protected readonly fatiaADesligar = signal<string | null>(null);
  protected readonly autoaprovacaoDaLiberacao = computed(() => {
    const e = this.entregas.entrega();
    return !!e && seraAutoaprovacaoDaLiberacao(e);
  });
  /** Fatias marcadas, na ordem da Entrega. */
  protected readonly fatiasParaLiberar = computed(() => {
    const e = this.entregas.entrega();
    const marcadas = this.liberacao.selecao();
    return e ? fatiasDaLiberacao(e).filter((f) => f.situacao === 'marcavel' && marcadas.includes(f.codigo)).map((f) => f.codigo) : [];
  });

  /** Notas de cada Fluxo vivo, em leitura (com E5 ligada); a chave é string para a recarga da Entrega não refazer a leitura. */
  protected readonly notasDaSecao = signal<NotasDaSecao[]>([]);
  private readonly alvoDasNotasDaSecao = computed(() => {
    const e = this.entregas.entrega();
    if (!e || !this.secaoDaLiberacao() || !this.notas.habilitado()) return null;
    return `${e.id}|${e.fluxos.filter((f) => f.estado !== 'superado').map((f) => f.id).join(',')}`;
  });
  private consultaDasNotas = 0;
  private readonly efeitoDasNotasDaSecao = effect(() => {
    const alvo = this.alvoDasNotasDaSecao();
    untracked(() => void this.carregarNotasDaSecao(alvo));
  });

  private async carregarNotasDaSecao(alvo: string | null): Promise<void> {
    const minha = ++this.consultaDasNotas;
    if (!alvo) return void this.notasDaSecao.set([]);
    const [entregaId, ids] = alvo.split('|');
    const api = this.injector.get(NotasApiService);
    const visao = (dados: VisaoDasNotas['dados'], erro: string | null): VisaoDasNotas => ({ dados, carregando: false, erro, ocupado: false, erroDaAcao: null, aviso: null });
    const lidas = await Promise.all(ids.split(',').filter(Boolean).map(async (fluxoId): Promise<NotasDaSecao> => {
      try {
        return { fluxoId, visao: visao(await api.obter(entregaId, fluxoId), null) };
      } catch {
        return { fluxoId, visao: visao(null, 'Não foi possível carregar as Notas de entrega.') };
      }
    }));
    if (minha === this.consultaDasNotas) this.notasDaSecao.set(lidas);
  }

  protected abrirLiberar(): void {
    this.liberacao.limparErro();
    this.liberarAberta.set(true);
  }

  protected fecharLiberar(): void {
    this.liberarAberta.set(false);
    this.liberacao.limparErro();
  }

  protected async liberar(entregaId: string, motivo: string | null): Promise<void> {
    if (await this.liberacao.liberar(entregaId, this.fatiasParaLiberar(), motivo)) this.fecharLiberar();
  }

  protected abrirDesligar(codigo: string): void {
    this.liberacao.limparErro();
    this.fatiaADesligar.set(codigo);
  }

  protected fecharDesligar(): void {
    this.fatiaADesligar.set(null);
    this.liberacao.limparErro();
  }

  protected async desligar(aplicacaoId: string, motivo: string): Promise<void> {
    const codigo = this.fatiaADesligar();
    if (codigo && (await this.liberacao.desligar(aplicacaoId, codigo, motivo))) this.fecharDesligar();
  }

  /** Fluxo em fila cuja gaveta de Substituir está aberta. */
  protected readonly fluxoASubstituir = signal<string | null>(null);
  protected readonly ocupanteDoSubstituir = computed(() => this.entregas.entrega()?.fluxos.find((f) => f.id === this.fluxoASubstituir())?.ocupadoPor ?? null);

  /** Chave da Etapa que tem Análises em tela (Abertura não tem); string, então a recarga da Entrega não a reabre. */
  private readonly alvoDasAnalises = computed(() => {
    const e = this.entregas.entrega();
    const aberta = this.entregas.etapaAberta();
    const fluxo = e?.fluxos.find((f) => aberta && f.etapas.includes(aberta));
    return e && aberta && fluxo && aberta.etapa !== 'abertura' ? `${e.id}|${fluxo.id}|${aberta.etapa}` : null;
  });

  /** Fluxo com a Etapa hml aberta (E5, Notas de entrega); string, então a recarga da Entrega não reabre. */
  private readonly alvoDasNotas = computed(() => {
    const e = this.entregas.entrega();
    const aberta = this.entregas.etapaAberta();
    const fluxo = e?.fluxos.find((f) => aberta && f.etapas.includes(aberta));
    return this.notas.habilitado() && e && fluxo && aberta?.etapa === 'hml' ? `${e.id}|${fluxo.id}` : null;
  });

  /** `null` com `Features:E2` desligada ou numa Etapa sem Análise: o painel não mostra abas. */
  protected readonly estadoDasAnalises = computed<EstadoDasAnalises | null>(() => {
    if (!this.analises.habilitado() || !this.alvoDasAnalises()) return null;
    return {
      gate: this.analises.gate(), doArtefato: this.analises.doArtefato(), doDeploy: this.analises.doDeploy(),
      carregando: this.analises.carregando(), erro: this.analises.erro(), vazio: this.analises.vazio(),
      analiseAberta: this.analises.analiseAberta(), severidade: this.analises.severidade(), achados: this.analises.achados(),
      achadosCarregando: this.analises.achadosCarregando(), achadosErro: this.analises.achadosErro(),
    };
  });

  constructor() {
    this.rota.paramMap.subscribe((p) => {
      const id = p.get('id');
      if (id) void this.entregas.acompanhar(id);
    });
    effect(() => {
      const aplicacaoId = this.entregas.entrega()?.aplicacao.id;
      untracked(() => {
        if (aplicacaoId) void this.excecoes.carregarPermissoes(aplicacaoId);
      });
    });
    effect(() => {
      const alvo = this.alvoDasAnalises();
      untracked(() => {
        if (!alvo) return this.analises.fechar();
        const [entregaId, fluxoId, etapa] = alvo.split('|');
        void this.analises.abrir(entregaId, fluxoId, etapa);
      });
    });
  }

  // (effect das Notas, E5)
  private readonly efeitoDasNotas = effect(() => {
    const alvo = this.alvoDasNotas();
    untracked(() => {
      if (!alvo) return this.notas.fechar();
      const [entregaId, fluxoId] = alvo.split('|');
      void this.notas.abrir(entregaId, fluxoId);
    });
  });

  protected abrirSubstituir(fluxoId: string): void {
    this.orquestracao.limparErro();
    this.fluxoASubstituir.set(fluxoId);
  }

  protected fecharSubstituir(): void {
    this.fluxoASubstituir.set(null);
    this.orquestracao.limparErro();
  }

  /** Etapa que falhou cuja confirmação de Reexecutar está aberta. */
  protected readonly alvoDaReexecucao = signal<{ fluxoId: string; etapa: string } | null>(null);

  protected abrirReexecutar(fluxoId: string, etapa: string): void {
    this.orquestracao.limparErro();
    this.alvoDaReexecucao.set({ fluxoId, etapa });
  }

  protected fecharReexecutar(): void {
    this.alvoDaReexecucao.set(null);
    this.orquestracao.limparErro();
  }

  protected async reexecutar(entregaId: string, reconstruir: boolean): Promise<void> {
    const alvo = this.alvoDaReexecucao();
    if (!alvo) return;
    if (await this.orquestracao.reexecutar(entregaId, alvo.fluxoId, alvo.etapa, reconstruir)) this.fecharReexecutar();
  }

  protected async substituir(entregaId: string, motivo: string): Promise<void> {
    const fluxoId = this.fluxoASubstituir();
    if (!fluxoId) return;
    if (await this.orquestracao.substituir(entregaId, fluxoId, motivo)) this.fecharSubstituir();
  }

  ngOnDestroy(): void {
    this.entregas.parar();
    this.analises.fechar();
    this.notas.fechar();
    this.excecoes.fecharPedido();
    this.excecoes.fecharLote();
    this.aprovacoes.fecharReprovar();
    this.aprovacoes.fecharAtalho();
    this.fecharSubstituir();
    this.fecharReexecutar();
    this.fecharLiberar();
    this.fecharDesligar();
    this.liberacao.limpar();
  }

  /** Etapa aberta deste Fluxo (a Etapa aberta é um objeto da Entrega atual, então a busca por referência acha o Fluxo dono). */
  protected abertaDe(fluxoId: string): string | null {
    const aberta = this.entregas.etapaAberta();
    const fluxo = this.entregas.entrega()?.fluxos.find((f) => f.id === fluxoId);
    return aberta && fluxo?.etapas.includes(aberta) ? aberta.etapa : null;
  }
}
