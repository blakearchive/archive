import { Component, Input, OnChanges } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AutoHeightDirective } from '../directives/auto-height.directive';
import { apiId } from '../services/api-id';

/**
 * An exhibition's article in a white column (AngularJS exhibitView directive,
 * directives/exhibit-view):
 *
 *   <app-exhibit-view exhibitId="biography"></app-exhibit-view>
 *
 * It loads /api/exhibit-html/<exhibitId> and shows it through Angular's
 * sanitizer, as the AngularJS ng-bind-html did. No page of the AngularJS site
 * used it any more (the exhibition page shows its article itself); it is kept
 * so that nothing the old application had is lost.
 */
@Component({
  selector: 'app-exhibit-view',
  standalone: true,
  imports: [AutoHeightDirective],
  template: `<div auto-height adjust="70" breakpoint="768" style="overflow-y:scroll; overflow-x:none; float:left; width:33%; background:white" id="compare" >
  <div [innerHTML]="exhibit_article_content">
  </div>

</div>

`
})
export class ExhibitViewComponent implements OnChanges {
  @Input() exhibitId = '';

  exhibit_article_content = '';

  constructor(private http: HttpClient) {}

  ngOnChanges(): void {
    // Given an exhibit, get its HTML content.
    // The id as one path segment (see api-id.ts).
    this.http.get('/api/exhibit-html/' + apiId(this.exhibitId), { responseType: 'text' })
      .subscribe({
        next: html => this.exhibit_article_content = html,
        error: () => {}
      });
  }
}
