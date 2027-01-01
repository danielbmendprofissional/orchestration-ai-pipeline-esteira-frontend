import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowUpRight, lucideLoader, lucideTriangleAlert } from '@ng-icons/lucide';
import { MainApiService, type MainDoProjeto } from '../main-api.service';

import { PopComponent } from '../../../shared/ui/avisos/pop.component';
export const INTERVALO_DA_MAIN_MS = 10_000;

const TEXTO: Partial<Record<MainDoProjeto['estado'], string>> = {
  rodando: 'a pipeline da main está rodando',
  manual: 'a pipeline da main espera uma ação manual',
  falhou: 'a pipeline da main falhou',
  'sem-pipeline': 'a main ainda não tem pipeline',
};

/**
 * Diz, antes de a pessoa tentar, quais Projetos estão com a main fora do verde (a Entrega não abre assim) e leva à pipeline.
 * Enquanto alguma roda, relê sozinho. Só informa: quem decide continua sendo a API.
 */
@Component({
  selector: 'est-aviso-da-main',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, PopComponent],
  providers: [provideIcons({ lucideArrowUpRight, lucideLoader, lucideTriangleAlert })],
  template: `
    @if (pendentes().length) {
      <est-pop chave="main"><div
        data-testid="aviso-da-main"
        role="status"
        class="faixa run grid gap-2"
      >
        <p><strong>A Entrega só abre com a main verde</strong></p>
        <ul class="grid gap-1.5">
          @for (p of pendentes(); track p.projetoId) {
            <li
              data-testid="main-do-projeto"
              class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
            >
              <ng-icon
                size="16"
                aria-hidden="true"
                [name]="p.estado === 'rodando' ? 'lucideLoader' : 'lucideTriangleAlert'"
                [class]="p.estado === 'rodando' ? 'spin text-run-fg' : 'text-bad-fg'"
              />
              <span class="text-fg-2"
                ><b class="text-fg">{{ p.nome }}</b
                >: {{ texto(p) }}</span
              >
              @if (p.link) {
                <a
                  class="inline-flex items-center gap-1 text-brand-fg underline underline-offset-4"
                  [href]="p.link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Ver pipeline<ng-icon
                    name="lucideArrowUpRight"
                    size="14"
                    aria-hidden="true"
                  /><span class="sr-only">de {{ p.nome }} (abre em outra aba)</span>
                </a>
              }
            </li>
          }
        </ul>
      </div></est-pop>
    }
  `,
})
export class AvisoDaMainComponent {
  readonly aplicacoes = input.required<readonly string[]>();
  /** Só estes Projetos (ids); nulo = todos das Aplicações. */
  readonly projetos = input<readonly string[] | null>(null);

  private readonly api = inject(MainApiService);
  private readonly lidos = signal<MainDoProjeto[]>([]);
  private relogio: ReturnType<typeof setTimeout> | undefined;
  private chamada = 0;
  /** Texto estável: o pai pode entregar um array novo a cada detecção sem provocar nova leitura. */
  private readonly chave = computed(() => [...new Set(this.aplicacoes())].sort().join(','));

  protected readonly pendentes = computed(() => {
    const so = this.projetos();
    return this.lidos().filter((p) => TEXTO[p.estado] && (!so || so.includes(p.projetoId)));
  });

  constructor() {
    effect(() => {
      const chave = this.chave();
      untracked(() => void this.ler(chave));
    });
    inject(DestroyRef).onDestroy(() => {
      this.chamada++;
      clearTimeout(this.relogio);
    });
  }

  protected texto(p: MainDoProjeto): string {
    return TEXTO[p.estado] ?? '';
  }

  private async ler(chave: string): Promise<void> {
    const chamada = ++this.chamada;
    clearTimeout(this.relogio);
    const ids = chave ? chave.split(',') : [];
    // Falha de uma Aplicação (API antiga, sem papel, GitLab fora) não vira aviso nem erro: a abertura continua como antes.
    const respostas = await Promise.all(ids.map((id) => this.api.obter(id).catch(() => [])));
    if (chamada !== this.chamada) return;
    const projetos = respostas.flat();
    this.lidos.set(projetos);
    if (projetos.some((p) => p.estado === 'rodando'))
      this.relogio = setTimeout(() => void this.ler(chave), INTERVALO_DA_MAIN_MS);
  }
}
