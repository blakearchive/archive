import { Component, Directive, ElementRef, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { CopyInformationComponent } from './copy-information.component';
import { ElectronicEditionInfoTabComponent } from './electronic-edition-info-tab.component';
import { ObjectsFromSameComponent } from './objects-from-same.component';
import { ObjectsInCopyTabComponent } from './objects-in-copy.component';
import { TextualReferenceTabComponent } from './textual-reference-tab.component';
import { PressableDirective } from '../a11y/pressable.directive';

/**
 * Shows or hides a tab's panel, keeping it in the page: AngularJS ng-show as
 * the copy page's tabs used it. A hidden panel has class "ng-hide".
 *
 * A panel of class "fadeinout" fades in and out over 0.15 s, as ngAnimate made
 * it do. The stylesheet (override.css, "ANGULAR ANIMATIONS") defines the fade
 * on the classes ngAnimate put on the element while it changed, so the same
 * classes are put on here: "ng-hide-add" while it is being hidden,
 * "ng-hide-remove" while it is being shown.
 */
@Directive({
  selector: '[tabShown]',
  standalone: true
})
export class TabShownDirective implements OnChanges, OnDestroy {
  @Input() tabShown = false;

  /** How long the stylesheet's fade lasts, in milliseconds. */
  private static readonly FADE = 150;

  private timer: any = null;

  constructor(private host: ElementRef<HTMLElement>) {}

  ngOnChanges(changes: SimpleChanges): void {
    const element = this.host.nativeElement;
    const fades = element.classList.contains('fadeinout') && !changes['tabShown'].firstChange;

    this.stopFade();

    if (!fades) {
      this.settle();
    } else if (this.tabShown) {
      // Put in place still transparent (it has "ng-hide"), then let the
      // stylesheet's transition bring it in.
      element.classList.add('ng-hide-remove');
      element.style.display = '';
      void element.offsetWidth;
      element.classList.remove('ng-hide');
      element.classList.add('ng-hide-remove-active');
      this.timer = setTimeout(() => this.endFade(), TabShownDirective.FADE);
    } else {
      // Fade out where it stands; it leaves the layout when the fade is over.
      element.classList.add('ng-hide-add');
      void element.offsetWidth;
      element.classList.add('ng-hide', 'ng-hide-add-active');
      this.timer = setTimeout(() => this.endFade(), TabShownDirective.FADE);
    }
  }

  ngOnDestroy(): void {
    this.stopFade();
  }

  private endFade(): void {
    this.stopFade();
    this.settle();
  }

  /** Takes off what a fade under way has put on the element. */
  private stopFade(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.host.nativeElement.classList.remove('ng-hide-add', 'ng-hide-add-active', 'ng-hide-remove', 'ng-hide-remove-active');
  }

  private settle(): void {
    const element = this.host.nativeElement;
    element.classList.toggle('ng-hide', !this.tabShown);
    // AngularJS itself supplied the rule that takes .ng-hide out of the layout.
    element.style.display = this.tabShown ? '' : 'none';
  }
}

/**
 * The tabs under the object on a copy page (AngularJS <copy-tabs>): the
 * objects in the copy, the objects related to the selected one (same matrix,
 * same production sequence, similar design, matching text, related texts or
 * images), the copy's information and the electronic edition's.
 *
 * A tab for related objects is only there when the selected object has such
 * relations. Selecting another object brings the first tab back.
 *
 * Everything shown comes from BlakeDataService (bds.work, bds.copy,
 * bds.copyObjects, bds.object), which the copy page loads.
 */
@Component({
  selector: 'app-copy-tabs',
  standalone: true,
  imports: [
    CommonModule,
    TabShownDirective,
    ObjectsInCopyTabComponent,
    ObjectsFromSameComponent,
    TextualReferenceTabComponent,
    CopyInformationComponent,
    ElectronicEditionInfoTabComponent,
    PressableDirective
  ],
  // The stylesheet lays some of this out inline (the tabs, the buttons, a link
  // next to its note), where the spaces between elements count: keep them.
  preserveWhitespaces: true,
  template: `
    <div class="container-fluid tabs">
        <div class="container">
            <ul class="nav nav-tabs objects" role="tablist">
                <li role="presentation" [ngClass]="{active: selectedTab == '#objects-in-copy'}">
                    <a href="" (click)="showTab('#objects-in-copy')" role="tab" a11yPressable id="a11y-tab-objects-in-copy" aria-controls="objects-in-copy" [attr.aria-selected]="selectedTab == '#objects-in-copy'">Objects in {{ getCopyOrGroup() }}</a>
                </li>
                <li role="presentation" *ngIf="object.matrix?.length > 0" [ngClass]="{active: selectedTab == '#objects-from-same-matrix'}">
                    <a href="" (click)="showTab('#objects-from-same-matrix')" role="tab" a11yPressable id="a11y-tab-objects-from-same-matrix" aria-controls="objects-from-same-matrix" [attr.aria-selected]="selectedTab == '#objects-from-same-matrix'">Objects from the Same Matrix</a>
                </li>
                <li role="presentation" *ngIf="object.sequence?.length > 0" [ngClass]="{active: selectedTab == '#objects-from-same-production-sequence'}">
                    <a href="" (click)="showTab('#objects-from-same-production-sequence')" role="tab" a11yPressable id="a11y-tab-objects-from-same-production-sequence" aria-controls="objects-from-same-production-sequence" [attr.aria-selected]="selectedTab == '#objects-from-same-production-sequence'">Objects from the Same Production Sequence</a>
                </li>
                <li role="presentation" *ngIf="object.motif?.length > 0" [ngClass]="{active: selectedTab == '#objects-with-same-motif'}">
                    <a href="" (click)="showTab('#objects-with-same-motif')" role="tab" a11yPressable id="a11y-tab-objects-with-same-motif" aria-controls="objects-with-same-motif" [attr.aria-selected]="selectedTab == '#objects-with-same-motif'">Objects with a Similar Design</a>
                </li>

                <li role="presentation" *ngIf="object.textmatch?.length > 0" [ngClass]="{active: selectedTab == '#objects-with-text-matches'}">
                    <a href="" (click)="showTab('#objects-with-text-matches')" role="tab" a11yPressable id="a11y-tab-objects-with-text-matches" aria-controls="objects-with-text-matches" [attr.aria-selected]="selectedTab == '#objects-with-text-matches'">Objects with Matching Text (Excluding Copies)</a>
                </li>


                <li role="presentation"
                    *ngIf="object.text_ref?.objects?.length > 0 || object.text_ref?.copies?.length > 0 || object.text_ref?.works?.length > 0"
                    [ngClass]="{active: selectedTab == '#text-reference'}">
                    <a href="" (click)="showTab('#text-reference')" role="tab" a11yPressable id="a11y-tab-text-reference" aria-controls="text-reference" [attr.aria-selected]="selectedTab == '#text-reference'">Related Texts or Images</a>
                </li>
                <li *ngIf="work.medium != 'exhibit'" role="presentation" [ngClass]="{active: selectedTab == '#copy-info'}">
                    <a href="" (click)="showTab('#copy-info')" role="tab" a11yPressable id="a11y-tab-copy-info" aria-controls="copy-info" [attr.aria-selected]="selectedTab == '#copy-info'">{{ getCopyOrWork() }} Information</a>
                </li>
                <li *ngIf="work.medium != 'exhibit'" role="presentation" [ngClass]="{active: selectedTab == '#ee-info'}">
                    <a href="" (click)="showTab('#ee-info')" role="tab" a11yPressable id="a11y-tab-ee-info" aria-controls="ee-info" [attr.aria-selected]="selectedTab == '#ee-info'">Electronic Edition Information</a>
                </li>

            </ul>
        </div>
    </div>
    <div class="container-fluid main">
        <div class="container">
            <div class="tab-content">
                <app-objects-in-copy-tab [tabShown]="selectedTab == '#objects-in-copy'"></app-objects-in-copy-tab>

                <!-- SAME MATRIX -->
                <div role="tabpanel" class="fadeinout tab-pane active in" [tabShown]="selectedTab == '#objects-from-same-matrix'" id="objects-from-same-matrix" [attr.aria-labelledby]="object.matrix?.length > 0 ? 'a11y-tab-objects-from-same-matrix' : null">
                    <header class="page-header">
                    </header>
                    <app-objects-from-same type="matrix"></app-objects-from-same>
                </div>

                <!-- SAME SEQUENCE -->
                <div role="tabpanel" class="fadeinout tab-pane active in" [tabShown]="selectedTab == '#objects-from-same-production-sequence'" id="objects-from-same-production-sequence" [attr.aria-labelledby]="object.sequence?.length > 0 ? 'a11y-tab-objects-from-same-production-sequence' : null">
                    <header class="page-header">
                    </header>
                    <app-objects-from-same type="sequence"></app-objects-from-same>
                </div>

                <!-- SAME MOTIF -->
                <div role="tabpanel" class="fadeinout tab-pane active in" [tabShown]="selectedTab == '#objects-with-same-motif'" id="objects-with-same-motif" [attr.aria-labelledby]="object.motif?.length > 0 ? 'a11y-tab-objects-with-same-motif' : null">
                    <header class="page-header">
                    </header>
                    <app-objects-from-same type="motif"></app-objects-from-same>
                </div>

                <app-textual-reference-tab [tabShown]="selectedTab == '#text-reference'"></app-textual-reference-tab>

                <!-- TEXT MATCHES -->
                <div role="tabpanel" class="fadeinout tab-pane active in" [tabShown]="selectedTab == '#objects-with-text-matches'" id="objects-with-text-matches" [attr.aria-labelledby]="object.textmatch?.length > 0 ? 'a11y-tab-objects-with-text-matches' : null">
                    <header class="page-header">
                    </header>
                    <app-objects-from-same type="textmatch"></app-objects-from-same>
                </div>


                <!-- COPY INFO -->
                <div role="tabpanel" class="fadeinout tab-pane active in" [tabShown]="selectedTab == '#copy-info'" id="copy-info" [attr.aria-labelledby]="work.medium != 'exhibit' ? 'a11y-tab-copy-info' : null">
                    <header class="page-header">
                    </header>
                    <app-copy-information [copy]="bds.copy" [object]="bds.object"></app-copy-information>
                </div>

                <!-- Electronic Edition Info-->
                <app-electronic-edition-info-tab [tabShown]="selectedTab == '#ee-info'"></app-electronic-edition-info-tab>
            </div>
        </div>
    </div>
  `
})
export class CopyTabsComponent implements OnInit, OnDestroy {
  /** The open tab, by the id of its panel with a '#' in front. */
  selectedTab = '#objects-in-copy';

  private destroy$ = new Subject<void>();

  /** The selected object the open tab was last reset for: see ngOnInit. */
  private shownObject: any;

  constructor(
    public bds: BlakeDataService,
    private appState: ApplicationStateService
  ) {}

  get work(): any { return this.bds.work || {}; }
  get copy(): any { return this.bds.copy || {}; }
  get object(): any { return this.bds.object || {}; }

  ngOnInit(): void {
    // Another object: back to the first tab (the tab that was open may not
    // exist for it). As in AngularJS, the state's selectedTab is left as it
    // is: it records the last tab the visitor opened.
    // AngularJS watched bds.object itself, so choosing the object that is
    // already shown (its own thumbnail in the supplemental views) leaves the
    // open tab as it is.
    this.shownObject = this.bds.object;
    this.appState.on('change::selectedObject')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        if (this.bds.object !== this.shownObject) {
          this.shownObject = this.bds.object;
          this.selectedTab = '#objects-in-copy';
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  showTab(id: string): void {
    this.selectedTab = id;
    this.appState.updateState({ selectedTab: id });
  }

  /** What a "copy" is called in the information tab's name: "Copy Information", "Set Information" ... */
  getCopyOrWork(): string | undefined {
    if (this.bds.copy !== undefined) {
      if (this.work.virtual) {
        if (this.work.bad_id == 'letters') {
          return 'Letter';
        } else if (this.work.bad_id == 'shakespearewc') {
          return 'Work';
        } else {
          return 'Object';
        }
      } else if (this.copy.archive_set_id != null) {
        return 'Set';
      } else if (this.work.bad_id != 'bb134') {
        return 'Copy';
      } else if (this.work.bad_id == 'bb134') {
        return 'Receipt';
      }
    }
    return undefined;
  }

  /** What a "copy" is called in the first tab's name: "Objects in Copy", "Objects in Group" ... */
  getCopyOrGroup(): string | undefined {
    if (this.bds.copy !== undefined) {
      if (this.work.medium == 'exhibit') {
        return 'Exhibit';
      }
      if (this.work.virtual) {
        if (this.work.bad_id == 'letters') {
          return 'Letter';
        } else if (this.work.bad_id == 'shakespearewc') {
          return 'Work';
        } else {
          return 'Group';
        }
      } else if (this.copy.archive_set_id != null) {
        return 'Set';
      } else if (this.work.bad_id != 'bb134') {
        return 'Copy';
      } else if (this.work.bad_id == 'bb134') {
        return 'Receipt';
      }
    }
    return undefined;
  }

  changeObject(object: any): void {
    this.bds.changeObject(object);
    this.appState.updateState({ view: { mode: 'object', scope: 'image' } });
  }
}
