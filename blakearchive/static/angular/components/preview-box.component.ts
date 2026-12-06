import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AutoHeightDirective } from '../directives/auto-height.directive';
import { SearchService } from '../services/search.service';
import { PreviewHeaderComponent } from './preview-header.component';
import { ObjectsInVirtualWorkPreviewComponent } from './objects-in-virtual-work-preview.component';
import { ObjectsInCopyPreviewComponent } from './objects-in-copy-preview.component';
import { CopiesInWorkPreviewComponent } from './copies-in-work-preview.component';
import { PreviewSelectionComponent } from './preview-selection.component';
import { ObjectResultHighlightComponent } from './object-result-highlight.component';
import { PreviousNextComponent } from './previous-next.component';

/**
 * The box under a row of search results that shows the chosen work
 * (AngularJS previewBox): its title and copies, the matching copies or
 * objects, the selected one, and the text in which the search words are
 * highlighted, with arrows to the previous and next work of the row. It is in
 * the page for every row and hidden unless a work of this row is chosen.
 *
 *   <app-preview-box [results]="results" [tree]="tree" [type]="type">
 *
 * The AngularJS directive replaced its element with its template, hence
 * display: contents.
 */
@Component({
  selector: 'app-preview-box',
  standalone: true,
  imports: [
    CommonModule,
    AutoHeightDirective,
    PreviewHeaderComponent,
    ObjectsInVirtualWorkPreviewComponent,
    ObjectsInCopyPreviewComponent,
    CopiesInWorkPreviewComponent,
    PreviewSelectionComponent,
    ObjectResultHighlightComponent,
    PreviousNextComponent
  ],
  host: { style: 'display: contents' },
  template: `<div class="col-xs-12 full-width copy-container-wrapper" [ngClass]="{hidden: hidden()}" auto-height adjust="175" breakpoint="992">
    <div class="copy-container" id="{{ type }}" role="region" [attr.aria-labelledby]="type ? type + '-preview-title' : null">
        <app-preview-header [tree]="tree" [results]="results" [type]="type"></app-preview-header>
        <div id="result-preview-body" class="flex-992" auto-height adjust="275" breakpoint="992">
            <app-objects-in-virtual-work-preview [tree]="tree" [results]="results" *ngIf="showObjectsInVirtualWorkPreview()"></app-objects-in-virtual-work-preview>
            <app-objects-in-copy-preview [tree]="tree" [results]="results" *ngIf="showObjectsInCopyPreview()"></app-objects-in-copy-preview>
            <app-copies-in-work-preview [tree]="tree" [results]="results" *ngIf="showCopiesInWorkPreview()"></app-copies-in-work-preview>
            <app-preview-selection [tree]="tree" [results]="results" *ngIf="tree != 'work'"></app-preview-selection>
            <app-object-result-highlight [type]="type" [tree]="tree" [results]="results"></app-object-result-highlight>
        </div><!-- end flex results -->
        <app-previous-next [results]="results" [type]="type"></app-previous-next>
    </div>
</div>`
})
export class PreviewBoxComponent {
  @Input() results: any;
  @Input() tree = '';
  @Input() type = '';

  constructor(public s: SearchService) {}

  hidden(): boolean {
    return this.s.selectedWork == -1 || this.s.type != this.type;
  }

  /** A virtual group (letters, water colours, ...) lists its matching objects, whichever copy they belong to. */
  showObjectsInVirtualWorkPreview(): boolean {
    try {
      const multipleObjects = this.results[this.s.selectedWork][1] > 0;
      const isVirtual = this.results[this.s.selectedWork][0].virtual;
      return multipleObjects && this.tree == 'object' && isVirtual;
    } catch (e) {
      return false;
    }
  }

  /** Any other work lists the matching objects of the selected copy. */
  showObjectsInCopyPreview(): boolean {
    try {
      const multipleObjects = this.results[this.s.selectedWork][2][this.s.selectedCopy][1] > 0;
      const isVirtual = this.results[this.s.selectedWork][0].virtual;
      return multipleObjects && this.tree == 'object' && !isVirtual;
    } catch (e) {
      return false;
    }
  }

  /** In the copy-information row, a work with more than one matching copy lists them. */
  showCopiesInWorkPreview(): boolean {
    try {
      const multipleObjects = this.results[this.s.selectedWork][1] > 1;
      return multipleObjects && this.tree == 'copy';
    } catch (e) {
      return false;
    }
  }
}
