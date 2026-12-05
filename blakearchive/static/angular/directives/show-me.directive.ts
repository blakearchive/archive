import { Directive, HostListener, Input } from '@angular/core';

/**
 * Opens one of the "show me" pop-up windows for an object when the element is
 * clicked (AngularJS show-me):
 *
 *   <button show-me="enlargement" [object]="bds.object" copy-bad="{{ bds.copy?.bad_id }}">Enlargement</button>
 *
 * - show-me: which window: 'text' (transcription), 'desc' (illustration
 *   description), 'note' (editors' notes), 'enlargement', 'truesize' ...
 * - object: the object to show.
 * - copy-bad: the id of the copy it belongs to.
 *
 * The window is /new-window/<show-me>/<copy-bad>?descId=<object.desc_id>.
 */
@Directive({
  selector: '[show-me]',
  standalone: true
})
export class ShowMeDirective {
  @Input('show-me') showMe = '';
  @Input() object: any;
  @Input('copy-bad') copyBad = '';

  @HostListener('click')
  onClick(): void {
    window.open('/new-window/' + this.showMe + '/' + this.copyBad + '?descId=' + this.object?.desc_id, '_blank', 'width=800, height=600');
  }
}
