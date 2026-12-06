import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AutoWidthDirective } from '../directives/auto-width.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { ToTopOnBroadcastDirective } from '../directives/to-top-on-broadcast.directive';
import { SearchService } from '../services/search.service';

/**
 * The matching copies of a work in the copy-information row's preview box
 * (AngularJS copiesInWorkPreview). Choosing one shows it in the middle of the
 * box and its copy information on the right.
 *
 *   <app-copies-in-work-preview [tree]="tree" [results]="results">
 *
 * The AngularJS directive replaced its element with its template, hence
 * display: contents; the to-top-on-broadcast written on the element went to
 * the template's outer <div>, and is there.
 */
@Component({
  selector: 'app-copies-in-work-preview',
  standalone: true,
  imports: [CommonModule, AutoWidthDirective, ToTopOnBroadcastDirective, PressableDirective],
  host: { style: 'display: contents' },
  template: `<!-- copies in work -->
<div to-top-on-broadcast="searchCtrl::changeResult">
    <div class="copies-in-work col-sm-12 text-center" auto-width adjust="200" breakpoint="992" divide="3">
        <h5>Matching Copies/Sets/Receipts</h5>
        <br>
        <div class="flex-wrap">
            <div class="handprint-block-small"
                 *ngFor="let copy of copies; let i = index"
                 [ngClass]="{selected: s.selectedCopy == i}"
            >
                <a a11yPressable [attr.aria-current]="s.selectedCopy == i ? 'true' : null" (click)="s.showHighlight(tree, i)">
                    <span class="object-img" [style.background-image]="thumbnail(copy[0])"></span>
                    <span *ngIf="work?.bad_id != 'bb134'" class="description">Copy {{copy[0]?.archive_copy_id}}</span>
                    <span *ngIf="work?.bad_id == 'bb134'" class="description">Receipt {{copy[0]?.archive_copy_id}}</span>

                </a>
            </div>
        </div>
    </div>
</div>`
})
export class CopiesInWorkPreviewComponent {
  @Input() results: any;
  @Input() tree = '';

  constructor(public s: SearchService) {}

  get work(): any {
    return this.results?.[this.s.selectedWork]?.[0];
  }

  get copies(): any[] {
    return this.results?.[this.s.selectedWork]?.[2] || [];
  }

  /** No image until the copy has been fetched (AngularJS asked for "/images/.100.jpg"). */
  thumbnail(copy: any): string | null {
    return copy?.image ? 'url(/images/' + copy.image + '.100.jpg)' : null;
  }
}
