import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HighlightPipe } from '../pipes/highlight.pipe';
import { MarkdownPipe } from '../pipes/markdown.pipe';

/**
 * The editors' description of an object's illustrations, sector by sector
 * (AngularJS <illustration-description>):
 *
 *   <app-illustration-description [object]="bds.object"></app-illustration-description>
 *   <app-illustration-description [object]="obj" [highlight]="searchString" keywords="hidden"></app-illustration-description>
 *
 * - object: the object, as BlakeDataService delivers it (its components are shown).
 * - highlight: a search phrase whose words are marked in the text.
 * - keywords: 'hidden' leaves out each component's list of keywords, 'only'
 *   leaves out its description and keeps the keywords.
 */
@Component({
  selector: 'app-illustration-description',
  standalone: true,
  imports: [CommonModule, HighlightPipe, MarkdownPipe],
  preserveWhitespaces: true,
  template: `<div *ngIf="noComponents()" class="tei-wrapper">[There is no illustration description for this object.]</div>


<ng-container *ngIf="!noComponents()"><div *ngFor="let comp of components()">
    <p style="font-size: 1.8rem; padding-top: 5px;">
        <strong>
            Sector {{ comp.location }}<br>
            <span class="text-capitalize">{{ comp.type }} Illustration:</span>
        </strong>
    </p>
    <p [innerHTML]="comp['#text'] | highlight:highlight"></p>
    <div *ngFor="let c of comp.components">
        <p><strong>Component (Sector {{ c?.component?.['@location'] }})</strong></p>

        <p *ngIf="keywords != 'hidden'" class="keywords">Keywords:</p>
        <ul class="list-inline" *ngIf="keywords != 'hidden'">
            <li *ngFor="let char of characteristics(c)">
                <span [innerHTML]="char?.['#text'] | highlight:highlight"></span>
            </li>
        </ul>
        <p *ngIf="keywords != 'only'" [innerHTML]="c?.component?.illusobjdesc?.['#text'] | highlight:highlight | markdown"></p>
    </div>
    <hr>
</div></ng-container>
`
})
export class IllustrationDescriptionComponent {
  @Input() object: any;
  @Input() highlight?: string;
  @Input() keywords?: string;

  /**
   * True for an object that has been loaded and has nothing described.
   * (AngularJS compared the list with '', which an empty list equals.)
   */
  noComponents(): boolean {
    // eslint-disable-next-line eqeqeq
    return this.object ? this.object.components == '' : false;
  }

  components(): any[] {
    const components = this.object?.components;
    return Array.isArray(components) ? components : [];
  }

  /** A component's keywords: one or a list of them in the data, always a list here. */
  characteristics(c: any): any[] {
    return [].concat(c?.component?.characteristic);
  }
}
