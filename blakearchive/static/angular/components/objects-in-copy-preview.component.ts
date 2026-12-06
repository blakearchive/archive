import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AutoWidthDirective } from '../directives/auto-width.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { SearchService } from '../services/search.service';

/**
 * The matching objects of the selected copy, in a search preview box
 * (AngularJS objectsInCopyPreview). Choosing one shows it in the middle of
 * the box and its text on the right.
 *
 *   <app-objects-in-copy-preview [tree]="tree" [results]="results">
 *
 * (The copy page's "Objects in Copy" tab is another component.) The AngularJS
 * directive replaced its element with its template, hence display: contents.
 */
@Component({
  selector: 'app-objects-in-copy-preview',
  standalone: true,
  imports: [CommonModule, AutoWidthDirective, PressableDirective],
  host: { style: 'display: contents' },
  template: `<!-- objects in copy -->
<div>
    <div class="objects-in-copy col-sm-12 text-center" auto-width adjust="200" breakpoint="992" divide="3">
        <h5 style="">Matching Objects</h5>
        <br>
        <div class="flex-wrap">
            <div class="handprint-block-small"
                 *ngFor="let object of objects; let i = index"
                 [ngClass]="{selected: s.selectedObject == i}"
                >
                <a a11yPressable [attr.aria-current]="s.selectedObject == i ? 'true' : null" (click)="s.showHighlight(tree, i)">
                    <span class="object-img" [style.background-image]="thumbnail(object[0])"></span>
                    <span class="description">{{object[0]?.title}}</span>
                    <span class="description text-capitalize">{{object[0]?.full_object_id}}</span>
                </a>
            </div>
        </div>
    </div>
</div>`
})
export class ObjectsInCopyPreviewComponent {
  @Input() results: any;
  @Input() tree = '';

  constructor(public s: SearchService) {}

  get objects(): any[] {
    return this.results?.[this.s.selectedWork]?.[2]?.[this.s.selectedCopy]?.[2] || [];
  }

  /** No image until the object has been fetched (AngularJS asked for "/images/.100.jpg"). */
  thumbnail(object: any): string | null {
    return object?.dbi ? 'url(/images/' + object.dbi + '.100.jpg)' : null;
  }
}
