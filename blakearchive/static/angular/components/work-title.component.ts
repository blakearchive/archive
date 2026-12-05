import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { ScrollToTopDirective } from '../directives/scroll-to-top.directive';
import { AllKnownCopiesComponent } from './all-known-copies.component';
import { AllKnownRelatedItemsComponent } from './all-known-related-items.component';
import { CopyInformationComponent } from './copy-information.component';
import { WorkCopiesComponent } from './work-copies.component';
import { AnimateIfDirective, AnimateShowDirective } from '../directives/animate.directive';

/**
 * The title in the banner (AngularJS <work-title>): the latest-publication
 * notice on the home page, the work's title on a work page, the title, copy
 * and date on a copy page, and so on, together with the two full-page overlays
 * those titles open (work information, copy information).
 */
@Component({
  selector: 'app-work-title',
  standalone: true,
  imports: [CommonModule, RouterModule, ScrollToTopDirective, AllKnownCopiesComponent, AllKnownRelatedItemsComponent, CopyInformationComponent, WorkCopiesComponent, AnimateIfDirective, AnimateShowDirective],
  template: `
    <div id="Overlay" class="overlay" *animateIf="state.showOverlay == true">

        <div>
        <a style="text-decoration: none" href="" class="closebtnleft" (click)="setOverlay(false, $event)">&times;</a>
        <header class="page-header">
          <p class="subhead">{{ work.medium_pretty }}</p>
          <h1 style="color:rgba(233,188,71,1)">{{ work.title }} (Composed {{ work.composition_date_string }})</h1>
        </header>

        <article class="categories">

          <div style="color:white" class="container">
            <div class="section-group-workinfo" [innerHTML]="work.info"></div>
            <hr>
            <p class="text-center"><em>Dates are the probable dates of {{ work.probable }}.</em></p>

            <app-work-copies></app-work-copies>

          </div>
      </article>
      </div>
        <div class="containerForRelatedInOverlay">
            <app-all-known-copies [work]="work" *ngIf="work.medium == 'illbk'"></app-all-known-copies>
            <app-all-known-related-items [work]="work" [class.hidden]="!(work.related_works?.length > 0)"></app-all-known-related-items>
        </div>

    </div>

    <div id="OverlayCopyInfo" class="overlay" [animateShow]="state.showOverlayCopyInfo == true">

        <a style="text-decoration: none" href="" class="closebtnleft" (click)="setCopyInfo(false, $event)">&times;</a>
        <header *ngIf="copy.archive_set_id == null && work.bad_id != 'bb134'" class="page-header">
          <p class="subhead">COPY INFORMATION</p>
          <h1 style="color:rgba(233,188,71,1)">{{ work.title }} {{ getCopyPhrase() }} (Composed {{ work.composition_date_string }})</h1>
        </header>
        <header *ngIf="copy.archive_set_id != null" class="page-header">
          <p class="subhead">SET INFORMATION</p>
          <h1 style="color:rgba(233,188,71,1)">{{ work.title }} (Composed {{ work.composition_date_string }})</h1>
        </header>

        <header *ngIf="copy.archive_set_id == null && work.bad_id == 'bb134'" class="page-header">
          <p class="subhead">Receipt INFORMATION</p>
          <h1 style="color:rgba(233,188,71,1)">Receipt {{ getCopyPhrase() }}--{{ getTitle() }} (Composed {{ copy.composition_date_string }})</h1>
        </header>

        <div id="archive-tabs" role="tabpanel">
        <div class="container-fluid overlaycopyinfo">
          <div class="container">
            <div class="tab-content">
              <div role="tabpanel" class="fadeinout tab-pane active in">
              <app-copy-information *ngIf="copy.virtual == false" [copy]="copy"></app-copy-information>
              </div>
            </div>
          </div>
        </div>
        </div>
    </div>


    <div class="object-view-menu hidden-xs hidden-sm">
      <span *ngIf="state.showWorkTitle == 'static'" class="worktitle" style="padding: 19px;">
            <a scrollToTop href="" (click)="$event.preventDefault()" style="color:white;">{{ state.staticPageTitle }}</a>
        </span>
        <span *ngIf="state.showWorkTitle == 'work'" class="worktitle" style="padding: 19px;">
            <span scrollToTop style="color:white;">{{ getTitle() }} (Composed {{ work.composition_date_string }})</span>
        </span>


        <span *ngIf="state.showWorkTitle == 'exhibit' && exhibit.exhibit?.exhibit_id != 'fakeblakesshort'" class="worktitle" style="padding: 19px;">
            <span scrollToTop style="color:#eabd39;">Archive Exhibition: {{ getTitle() }}<span *ngIf="exhibit.exhibit?.composition_date_string"> ({{ exhibit.exhibit.composition_date_string }})</span> </span>
        </span>

        <span *ngIf="state.showWorkTitle == 'exhibit' && exhibit.exhibit?.exhibit_id == 'fakeblakesshort'" class="worktitle" style="padding: 19px;">
            <span scrollToTop style="color:#eabd39;">Archive Exhibition: <a scrollToTop href="" (click)="showArticle($event)" style="color:#eabd39;font-weight:bold">{{ getTitle() }}</a><span *ngIf="exhibit.exhibit?.composition_date_string"> ({{ exhibit.exhibit.composition_date_string }})</span></span>
        </span>

      <span *ngIf="state.showWorkTitle == 'home'" class="worktitle" style="padding: 19px;">
          <a scrollToTop routerLink="/staticpage/update" style="color:#e3b838;">LATEST PUBLICATION (11/24/26): SEPARATE PLATES</a>
        </span>

      <span *ngIf="state.showWorkTitle != 'home' && state.showWorkTitle != 'exhibit' && state.showWorkTitle != 'work' && state.showWorkTitle != 'static' && state.view.mode != 'compare'" class="worktitle" style="padding: 19px;">
        <span *ngIf="copy.bad_id == 'letters'">
          <a scrollToTop href="" (click)="setOverlay(true, $event)" style="color:white;">Letters (Composed {{ work.composition_date_string }})</a>: {{ getTitle() }}
        </span>
        <span *ngIf="copy.bad_id == 'shakespearewc'">
          <a scrollToTop href="" (click)="setOverlay(true, $event)" style="color:white;">Illustrations to Shakespeare (Composed {{ work.composition_date_string }})</a>: {{ getTitle() }}
        </span>
        <span *ngIf="copy.bad_id != 'letters' && copy.bad_id != 'shakespearewc' && work.medium != 'exhibit' && work.bad_id != 'bb134'">
          <a scrollToTop href="" (click)="setOverlay(true, $event)" style="color:white;">{{ getTitle() }}</a> <a scrollToTop href="" (click)="setCopyInfo(true, $event)" style="color:white;">{{ getCopyPhrase() }}</a> ({{ getCompOrPrintDateString() }})
        </span>

        <span *ngIf="copy.bad_id != 'letters' && copy.bad_id != 'shakespearewc' && work.medium != 'exhibit' && work.bad_id == 'bb134'">
          <a scrollToTop href="" (click)="setOverlay(true, $event)" style="color:white;">Receipts</a>: <a scrollToTop href="" (click)="setCopyInfo(true, $event)" style="color:white;">{{ getCopyPhrase() }}--{{ getTitle() }}</a>
        </span>

        <span *ngIf="copy.bad_id != 'letters' && copy.bad_id != 'shakespearewc' && work.medium == 'exhibit'">
          <a scrollToTop href="" (click)="setOverlay(true, $event)" style="color:white;">{{ getTitle() }}</a>
        </span>

      </span>


      <span *ngIf="state.view.mode == 'compare' && state.showWorkTitle != 'static' && state.showWorkTitle != 'exhibit' && state.showWorkTitle != 'work'" class="worktitle" style="padding: 19px; color:yellow">
        <a scrollToTop href="" (click)="setOverlay(true, $event)" style="color:yellow;">{{ getTitle() }}</a> <a scrollToTop href="" (click)="setCopyInfo(true, $event)" style="color:yellow;">{{ getCopyPhrase() }}</a> ({{ getCompOrPrintDateString() }}) <span style="color:yellow">(Selected)</span>
      </span>

    </div>
  `
})
export class WorkTitleComponent implements OnInit, OnDestroy {
  state: ApplicationState;

  private destroy$ = new Subject<void>();
  private lastCopy: any;

  constructor(
    private appState: ApplicationStateService,
    private bds: BlakeDataService
  ) {
    this.state = this.appState.getCurrentState();
  }

  // The selected work, copy, object and exhibition, as the pages load them.
  get work(): any { return this.bds.blakeData.work || {}; }
  get copy(): any { return this.bds.blakeData.copy || {}; }
  get object(): any { return this.bds.blakeData.object || {}; }
  get exhibit(): any { return this.bds.blakeData.exhibit || {}; }

  ngOnInit(): void {
    this.appState.uiState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        this.state = state;
        // Moving to another copy closes the work-information overlay.
        if (this.bds.blakeData.copy !== this.lastCopy) {
          this.lastCopy = this.bds.blakeData.copy;
          if (state.showOverlay) {
            this.appState.setShowOverlay(false);
          }
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  getTitle(): string {
    const showWorkTitle = this.state.showWorkTitle;
    const work = this.work;
    const copy = this.copy;
    const object = this.object;

    if (showWorkTitle === 'home' || showWorkTitle === 'work') {
      return work.title || '';
    }

    if (showWorkTitle === 'exhibit') {
      return this.exhibit.exhibit?.title || '';
    }

    // Copy pages.
    // Letters are titled by their correspondent: "... from William Hayley" -> "From William Hayley".
    if (work.bad_id === 'letters' && object.object_group) {
      const group: string = object.object_group;
      const part = group.match(/\s(from.*)/) || group.match(/\s(to.*)/);
      return part ? part[1].charAt(0).toUpperCase() + part[1].slice(1) : group;
    }

    if ((work.bad_id === 'shakespearewc' || work.bad_id === 'bb49') && object.object_group) {
      return object.object_group;
    }

    // Virtual groups
    if (work.virtual) {
      return work.title || '';
    }

    let title: string = '';
    if (copy.header && this.state.doneSettingCopy) {
      title = copy.header.filedesc?.titlestmt?.title?.['@reg'] || '';
    }
    const filedUnderThe = title.match(/(.*), The/);
    if (filedUnderThe) {
      title = 'The ' + filedUnderThe[1];
    }
    return title.trim();
  }

  getCompOrPrintDateString(): string {
    if (this.work.probable === 'printing') {
      return 'Printed ' + (this.copy.print_date_string || '');
    }
    return 'Composed ' + (this.work.composition_date_string || '');
  }

  getCopyPhrase(): string {
    const work = this.work;
    const copy = this.copy;

    if (work.virtual) {
      return '';
    }
    if (copy.archive_set_id != null) {
      return copy.archive_set_id;
    }
    if (copy.archive_copy_id == null) {
      return '';
    }
    // Receipts (bb134) are numbered rather than lettered.
    return work.bad_id === 'bb134' ? '#' + copy.archive_copy_id : 'Copy ' + copy.archive_copy_id;
  }

  setOverlay(open: boolean, event: Event): void {
    event.preventDefault();
    this.appState.setShowOverlay(open);
  }

  setCopyInfo(open: boolean, event: Event): void {
    event.preventDefault();
    this.appState.setShowOverlayCopyInfo(open);
  }

  showArticle(event: Event): void {
    event.preventDefault();
    this.appState.setShowArticle(true);
  }
}
