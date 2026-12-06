import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MarkdownPipe } from '../pipes/markdown.pipe';
import { isCopy } from './all-known-copies.component';

/** "All Known Related Items" under a work page (AngularJS <all-known-related-items>). */
@Component({
  selector: 'app-all-known-related-items',
  standalone: true,
  imports: [CommonModule, MarkdownPipe],
  // The AngularJS directive replaced its element, so there was no wrapper.
  host: { style: 'display: contents' },
  template: `
    <div class="section-group" [class.hidden]="hideSection">
        <h3 style="font-weight:bold;">All Known Related Items</h3>
        <div class="row">
            <div class="col-xs-12">
                <div class="related-flex">
                    <div class="related-item" *ngFor="let copy of items">
                    <span *ngIf="copy.link">
                        <a href="{{ copy.link }}" [innerHTML]="copy.displayTitle?.trim() | markdown"></a>
                    </span>
                        <span style="font-weight:bold;" *ngIf="!copy.link && copy.displayTitle" [innerHTML]="copy.displayTitle.trim() | markdown"></span>
                        <span *ngFor="let info of getInfo(copy.info)" [innerHTML]="info.trim() | markdown"></span>
                    </div>
                </div>
            </div>
        </div>
    </div>
  `
})
export class AllKnownRelatedItemsComponent {
  @Input() work: any;

  /**
   * The pages hid the list when the work has no related items, with
   * ng-class="... 'hidden'" on <all-known-related-items>; the directive
   * replaced its element, so the class ended up on div.section-group.
   */
  @Input() hideSection = false;

  get items(): any[] {
    return (this.work?.related_works || []).filter((item: any) => !isCopy(item));
  }

  getInfo(info: string): string[] {
    return info ? info.split('<br />') : [];
  }
}
