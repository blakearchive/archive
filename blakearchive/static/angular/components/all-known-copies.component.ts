import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MarkdownPipe } from '../pipes/markdown.pipe';

/** "All Known Copies" of an illuminated book, under its work page (AngularJS <all-known-copies>). */
@Component({
  selector: 'app-all-known-copies',
  standalone: true,
  imports: [CommonModule, MarkdownPipe],
  // The AngularJS directive replaced its element, so there was no wrapper.
  host: { style: 'display: contents' },
  template: `
    <div class="section-group">
        <h3 style="font-weight:bold;">All Known Copies</h3>
        <div class="row">
            <div class="col-xs-12">
                <div class="related-flex">
                    <div class="related-item" *ngFor="let copy of copies">
                        <span *ngIf="copy.link">
                            <a *ngIf="copy.link.indexOf('none') == -1" href="{{ copy.link }}" [innerHTML]="copy.displayTitle?.trim() | markdown"></a>
                            <span *ngIf="copy.link.indexOf('none') > -1" [innerHTML]="copy.displayTitle?.trim() | markdown">
                            </span>
                        </span>
                        <span style="font-weight:bold;" *ngIf="!copy.link && copy.displayTitle" [innerHTML]="copy.displayTitle.trim() | markdown"></span>
                        <span *ngFor="let info of getInfo(copy.info)" [innerHTML]="info.trim() | markdown"></span>
                    </div>
                    <div [class.ng-hide]="copies.length" [style.display]="copies.length ? 'none' : null">There are no traced copies of the original work.</div>
                </div>
            </div>
        </div>
    </div>
  `
})
export class AllKnownCopiesComponent {
  @Input() work: any;

  get copies(): any[] {
    return (this.work?.related_works || []).filter((item: any) => isCopy(item));
  }

  getInfo(info: string): string[] {
    return info ? info.split('<br />') : [];
  }
}

/** AngularJS filter:{type:'copy'}: the type contains "copy", whatever its case. */
export function isCopy(item: any): boolean {
  return item != null && item.type != null && String(item.type).toLowerCase().indexOf('copy') > -1;
}
