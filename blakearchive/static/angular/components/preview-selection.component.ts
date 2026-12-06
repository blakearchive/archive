import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AutoHeightDirective } from '../directives/auto-height.directive';
import { AutoWidthDirective } from '../directives/auto-width.directive';
import { TooltipDirective } from '../directives/tooltip.directive';
import { SearchService } from '../services/search.service';

/**
 * The middle of a search preview box (AngularJS previewSelection): the image
 * of the selected object (or copy, in the copy-information row), linking to
 * its page, its name, and a button that puts it in the lightbox.
 *
 *   <app-preview-selection [tree]="tree" [results]="results">
 *
 * The AngularJS directive replaced its element with its template, hence
 * display: contents.
 */
@Component({
  selector: 'app-preview-selection',
  standalone: true,
  imports: [CommonModule, AutoHeightDirective, AutoWidthDirective, TooltipDirective],
  host: { style: 'display: contents' },
  template: `<!-- preview -->
<div class="object-preview col-sm-12 text-center" auto-width adjust="100" breakpoint="992" divide="3">
    <h5 *ngIf="s.type != 'copy-info'" style="">Selected Object</h5>
    <h5 *ngIf="s.type == 'copy-info'" style="">Selected Copy/Set/Receipt/Work-in-Preview</h5>

    <br>
    <div class="object-img-container text-center" auto-height adjust="350" breakpoint="992">
        <a href="/{{s.getPreviewHref(tree, results) ?? ''}}">
            <!-- alt="": the object's label below names the link (only with a picture: an <img> without src stays as it was). -->
            <img [attr.src]="previewImage ? '/images/' + previewImage + '.100.jpg' : null" [attr.alt]="previewImage ? '' : null">
            <p></p>
            <p class="object-subtitle">
                <!-- The AngularJS template printed ps.getPreviewTitle(...), which did not exist: only the line break showed. -->
                <span *ngIf="tree == 'object' && s.getPreviewTitle(tree, results) != null" class="object-no"><br></span>
                <span *ngIf="work?.virtual && work?.bad_id != 'letters' && work?.bad_id != 'shakespearewc'" class="object-no">{{label?.replace("Object 1","")}}</span>
                <span *ngIf="work?.virtual && (work?.bad_id == 'letters' || work?.bad_id == 'shakespearewc')" class="object-no">{{label}}</span>
                <span *ngIf="!work?.virtual" class="object-no">{{label}}</span></p>
        </a>
        <button *ngIf="s.type != 'copy-info'" tooltip="Add to Lightbox" tooltip-placement="bottom" type="button" aria-label="Add to Lightbox" class="btn btn-default " style="height:21px;line-height:0.6;background-image: url('/static/img/global/edit-icons.png');background-repeat: no-repeat;background-position:2px 3px;background-size:20px;position:absolute;top:45px;margin-left:-10px;background-color:black" (click)="s.addToLightBox(tree, results)">
                        </button>
    </div>
</div>
`
})
export class PreviewSelectionComponent {
  @Input() results: any;
  @Input() tree = '';

  constructor(public s: SearchService) {}

  get work(): any {
    return this.results?.[this.s.selectedWork]?.[0];
  }

  get previewImage(): string | undefined {
    return this.s.getPreviewImage(this.tree, this.results);
  }

  get label(): string | undefined {
    return this.s.getPreviewLabel(this.tree, this.results);
  }
}
