import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AutoWidthDirective } from '../directives/auto-width.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { SearchService } from '../services/search.service';

/**
 * The matching objects of a virtual group (the letters, the water colours for
 * the Bible, ...) in a search preview box, whichever "copy" of the group they
 * belong to (AngularJS objectsInVirtualWorkPreview).
 *
 *   <app-objects-in-virtual-work-preview [tree]="tree" [results]="results">
 *
 * The AngularJS directive replaced its element with its template, hence
 * display: contents.
 */
@Component({
  selector: 'app-objects-in-virtual-work-preview',
  standalone: true,
  imports: [CommonModule, AutoWidthDirective, PressableDirective],
  host: { style: 'display: contents' },
  template: `<!-- objects in virtual work -->
<div>
    <div class="objects-in-copy col-sm-12 text-center" auto-width adjust="200" breakpoint="992" divide="3">
        <h5 style="">Matching Objects</h5>
        <br>
        <div class="flex-wrap">
            <div *ngFor="let copy of copies; let copyIndex = index">
                <div class="handprint-block-small"
                     *ngFor="let object of copy[2]; let i = index"
                     [ngClass]="{selected: s.selectedObject == i && s.selectedCopy == copyIndex}">
                    <a a11yPressable [attr.aria-current]="s.selectedObject == i && s.selectedCopy == copyIndex ? 'true' : null" (click)="s.showHighlight(tree, i,copyIndex)">
                        <span class="object-img" [style.background-image]="thumbnail(object[0])"></span>
                        <span *ngIf="work?.bad_id == 'letters' || work?.bad_id == 'shakespearewc'" class="description">{{object[0]?.object_group}}</span>
                        <span *ngIf="object[0]?.title && work?.bad_id != 'letters' && object[0]?.title && work?.bad_id != 'shakespearewc'" class="description">{{object[0]?.title}}</span>
                        <span *ngIf="work?.bad_id != 'letters' && work?.bad_id != 'shakespearewc'" class="description text-capitalize">{{object[0]?.full_object_id?.replace("Object 1","")}}</span>
                        <!-- As in AngularJS: a work cannot be both, so this never shows. -->
                        <span *ngIf="work?.bad_id == 'letters' && work?.bad_id == 'shakespearewc'" class="description text-capitalize">{{object[0]?.full_object_id}}</span>
                    </a>
                </div>
            </div>
        </div>
    </div>
</div>`
})
export class ObjectsInVirtualWorkPreviewComponent {
  @Input() results: any;
  @Input() tree = '';

  constructor(public s: SearchService) {}

  get work(): any {
    return this.results?.[this.s.selectedWork]?.[0];
  }

  get copies(): any[] {
    return this.results?.[this.s.selectedWork]?.[2] || [];
  }

  /** No image until the object has been fetched (AngularJS asked for "/images/.100.jpg"). */
  thumbnail(object: any): string | null {
    return object?.dbi ? 'url(/images/' + object.dbi + '.100.jpg)' : null;
  }
}
