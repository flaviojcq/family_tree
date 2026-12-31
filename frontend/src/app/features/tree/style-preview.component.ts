import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { fonts, ink, pair, type Options } from '../../domain/appearance'
@Component({
  selector: 'style-preview',
  templateUrl: './style-preview.component.html',
  styleUrl: './style-preview.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StylePreviewComponent {
  readonly options = input.required<Options>()
  readonly fonts = fonts
  readonly ink = ink
  readonly pair = pair
  date(year: string, format: string) {
    if (format === 'Généalogique') return '° ' + year
    if (format === 'Détaillé') return '12 mars ' + year
    return format === 'Années' ? year + ' – …' : year
  }
}
