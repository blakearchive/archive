import { AfterViewInit, Component, DoCheck, ElementRef, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { objectLabel } from '../services/object-viewer.service';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { AutoHeightDirective } from '../directives/auto-height.directive';
import { MagnifyImageDirective } from '../directives/magnify-image.directive';
import { OvpImageDirective } from '../directives/ovp-image.directive';
import { ScrollRegionDirective } from '../directives/scroll-region.directive';
import { TextTranscriptionComponent } from './text-transcription.component';

declare const require: any;

/**
 * The Compare view of a copy page (AngularJS <object-compare>,
 * ObjectCompareController, directives/object-compare/): the object the page is
 * on and the objects ticked in one of the tabs under it (same matrix, same
 * production sequence, similar design, matching text), side by side, as
 * images, transcriptions or both (view.scope, chosen in the banner).
 *
 * - Clicking an object makes it the main one (its copy is loaded, the view
 *   stays); on the "Objects with Matching Text" tab it opens the object in the
 *   object view instead, as a double click always does.
 * - On the matching-text tab the passages the objects share
 *   (bds.fragment_pairs) are highlighted in the transcriptions.
 * - The objects can be put in another order by dragging them (ng-sortable).
 *
 * The objects are CompareObjectsService's: the main object (bds.object) is
 * put first in the list whenever the selected object changes.
 */
@Component({
  selector: 'app-object-comparison',
  standalone: true,
  imports: [CommonModule, AutoHeightDirective, MagnifyImageDirective, OvpImageDirective, TextTranscriptionComponent, ScrollRegionDirective],
  template: `
<!-- compare -->
<div id="compare" class="scrollbar" role="region" aria-label="Compare objects">
    <div class="featured-object">
        <div #sortable class="compare-inner" ng-sortable="{ group: 'o', animation: 150 }">
            <div class="item" *ngFor="let o of cof.comparisonObjects" [ngClass]="{active:cof.isMain(o)}" (click)="click(o)" (dblclick)="doubleClick(o)" [attr.aria-current]="cof.isMain(o) ? 'true' : null">

                <p [ngClass]="{active:cof.isMain(o)}" class="object-title"><a href="/copy/{{o.copy_bad_id}}">{{ o.copy_title }}</a></p>
                <div class="compare-wrapper flex" auto-height adjust="270" breakpoint="768">
                    <div class="object-img-container" [ngClass]="{hidden: state.view.scope == 'text'}" ovp-image>
                        <img src="/images/{{ o.dbi }}.{{dpi}}.jpg" [attr.alt]="label(o)" magnify-image>
                    </div>
                    <div class="reading-copy" [ngClass]="{hidden: state.view.scope == 'image'}">
                        <div class="reading-copy-inner" [a11yScrollRegion]="'Transcription of ' + label(o)">
                            <app-text-transcription *ngIf="state.selectedTab != '#objects-with-text-matches'" [object]="o"></app-text-transcription>
                            <app-text-transcription *ngIf="state.selectedTab == '#objects-with-text-matches'"
                              [object]="o" [highlight]="fragmentPairs()">

                            </app-text-transcription>

                        </div>
                    </div>
                </div>
                <p class="object-subtitle text-capitalize"><a href="/copy/{{o.copy_bad_id}}?descId={{o.desc_id}}">{{ o.full_object_id }}, Composed {{ o.copy_composition_date_string }}<span *ngIf="o.copy_print_date_string">; Printed {{ o.copy_print_date_string }}</span>, {{ o.copy_institution }}</a></p>
                <!-- D14: the keyboard way to do what a mouse click on the item does; visible only while it has focus -->
                <button type="button" class="sr-only sr-only-focusable a11y-reveal" *ngIf="!cof.isMain(o)" (click)="$event.stopPropagation(); makeMain(o)">{{ makeMainLabel(o) }}</button>
            </div>
        </div>
    </div>
</div>
`
})
export class ObjectComparisonComponent implements OnInit, DoCheck, AfterViewInit, OnDestroy {
  @ViewChild('sortable') sortableElement?: ElementRef<HTMLElement>;

  state: ApplicationState;

  /** The selected object last made the main one. */
  private mainSource: any;
  private sortable: any;
  private destroy$ = new Subject<void>();

  constructor(
    public bds: BlakeDataService,
    public cof: CompareObjectsService,
    private appState: ApplicationStateService,
    private zone: NgZone,
    private focusRestore: FocusRestoreService
  ) {
    this.state = this.appState.getCurrentState();
  }

  /** An object's alt text: its title and number (objectLabel). */
  label(object: any): string {
    return objectLabel(object);
  }

  ngOnInit(): void {
    this.appState.updateState({ onWorkPage: false });
    this.appState.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => (this.state = state));
  }

  /** The selected object is the main one, first in the list (AngularJS: a watch on bds.object). */
  ngDoCheck(): void {
    const object = this.bds.object;
    if (object !== this.mainSource && object) {
      this.mainSource = object;
      this.cof.setMainObject(object);
    }
  }

  ngAfterViewInit(): void {
    const element = this.sortableElement?.nativeElement;
    if (element) {
      this.sortable = makeSortable(element, () => this.cof.comparisonObjects, this.zone);
    }
  }

  ngOnDestroy(): void {
    this.sortable?.destroy();
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** The resolution of the images: 300 dpi when chosen in the banner, otherwise 100. */
  get dpi(): string {
    return this.state.dpiValue == '300' ? '300' : '100';
  }

  /**
   * The matching passages as the AngularJS template handed them to the
   * transcription ("{{ bds.fragment_pairs }}"): the list written as JSON.
   */
  fragmentPairs(): string {
    return JSON.stringify(this.bds.fragment_pairs || []);
  }

  click(object: any): void {
    if (this.state.selectedTab == '#objects-with-text-matches') {
      this.goToObject(object);
    } else {
      this.changeObject(object);
    }
  }

  doubleClick(object: any): void {
    this.goToObject(object);
  }

  /** Makes the object the main one, loading its copy; the page stays in Compare. */
  changeObject(object: any): Observable<void> {
    this.appState.updateState({ descIDFromCompare: object.desc_id });
    return this.bds.changeCopy(object.copy_bad_id, object.desc_id);
  }

  /** The hidden button's text: what a click on the item does on this tab. */
  makeMainLabel(object: any): string {
    const name = this.label(object) + ', ' + (object.copy_title || '');
    return this.state.selectedTab == '#objects-with-text-matches'
      ? 'Open ' + name + ' in the object view'
      : 'Make ' + name + ' the main object';
  }

  /**
   * The hidden "Make ... the main object" button (D14): the same as clicking the
   * object, then focus goes to the Compare region if the button went away (D15).
   * The button goes when the new copy is shown (it is then the main object), so
   * focus is put back once the copy has loaded.
   */
  makeMain(object: any): void {
    const loaded = this.state.selectedTab == '#objects-with-text-matches' ? this.goToObject(object) : this.changeObject(object);
    // In Compare: the Compare region; after leaving it (matching-text tab): the object's image link.
    const refocus = () => this.focusRestore.focusIfLost(() =>
      (document.querySelector('app-object-comparison #compare') || document.querySelector('#object-view a.object-img-container')) as HTMLElement | null);
    if (loaded && typeof loaded.subscribe === 'function') {
      loaded.subscribe({ next: refocus, error: refocus });
    } else {
      refocus();
    }
  }

  /** Leaves Compare for the object view of this object. */
  goToObject(object: any): Observable<void> {
    this.cof.resetComparisonObjects();
    this.appState.updateState({ view: { mode: 'object', scope: 'image' } });
    return this.changeObject(object);
  }
}

/**
 * Lets the items of the element be put in another order by dragging, and puts
 * the list they are drawn from in that order (AngularJS ng-sortable with
 * { group: 'o', animation: 150 }). Sortable moves the dragged element itself;
 * it is put back where it was and the list is reordered instead, so that
 * Angular moves it and keeps track of its elements.
 */
export function makeSortable(element: HTMLElement, items: () => any[], zone: NgZone): any {
  // The library the AngularJS site used for ng-sortable (static/js/Sortable/),
  // loaded as it is: "!!" keeps the build's loaders away from this file (an
  // earlier Babel step turned it into code that called itself without end).
  const Sortable = require('!!../../js/Sortable/Sortable.js');
  let nextSibling: Node | null = null;

  return Sortable.create(element, {
    group: 'o',
    animation: 150,
    onStart: (evt: any) => {
      nextSibling = evt.item.nextSibling;
    },
    onUpdate: (evt: any) => {
      zone.run(() => {
        evt.from.insertBefore(evt.item, nextSibling);
        moveItem(items(), evt.oldIndex, evt.newIndex);
      });
    }
  });
}

/** Moves the entry at one place of the list to another, as ng-sortable did. */
export function moveItem(list: any[], oldIndex: number, newIndex: number): void {
  if (!list || oldIndex === newIndex) {
    return;
  }
  list.splice(newIndex, 0, list.splice(oldIndex, 1)[0]);
}
