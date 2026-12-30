import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HlmToaster } from '@spartan-ng/helm/sonner';
import { CarregandoComponent } from './core/carregando/carregando.component';

/** Hospeda as rotas (o shell mora na rota raiz), o carregando global e o toaster dos avisos. */
@Component({
  selector: 'est-root',
  imports: [RouterOutlet, HlmToaster, CarregandoComponent],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
