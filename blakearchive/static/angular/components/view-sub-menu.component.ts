import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { StaticModalService } from '../services/static-modal.service';
import { TooltipDirective } from '../directives/tooltip.directive';

/** The banner's G / R / ? buttons: Gallery Mode, Reading Mode and help for the current page. */
@Component({
  selector: 'app-view-sub-menu',
  standalone: true,
  imports: [TooltipDirective],
  template: `
    <form id="gr-selection" class="navbar-form">
        <div class="btn-group">
            <button type="button" tooltip="Gallery Mode: works open in Object View by default" tooltip-placement="bottom" class="btn btn-gr-selection black-tooltip-arrow" [class.active]="persistentMode == 'gallery'" (click)="changeView('object','image')">
                <span class="gr-abbreviation">G</span>
            </button>
            <button type="button" tooltip="Reading Mode: works open in Reading View by default" tooltip-placement="bottom" class="btn btn-gr-selection black-tooltip-arrow" [class.active]="persistentMode == 'reading'" (click)="changeView('read','both')">
                <span class="gr-abbreviation">R</span>
            </button>
        </div>
            <button type="button" tooltip="Help for this page" tooltip-placement="bottom" style="background-color:rgb(61, 61, 60); color:#e9bc47" class="btn btn-gr-selection black-tooltip-arrow" (click)="helpOpen()">
                <span class="gr-abbreviation">?</span>
            </button>
    </form>
  `
})
export class ViewSubMenuComponent implements OnInit, OnDestroy {
  persistentMode: 'gallery' | 'reading' = 'gallery';

  private destroy$ = new Subject<void>();

  constructor(
    private appState: ApplicationStateService,
    private compareObjects: CompareObjectsService,
    private modal: StaticModalService,
    private router: Router
  ) {
    this.persistentMode = this.appState.getCurrentState().persistentMode;
  }

  ngOnInit(): void {
    this.appState.uiState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => (this.persistentMode = state.persistentMode));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  changeView(mode: 'object' | 'read', scope: 'image' | 'both'): void {
    this.appState.setViewMode(mode);
    this.appState.setViewScope(scope);

    if (mode === 'object') {
      this.appState.setPersistentMode('gallery');
      this.compareObjects.resetComparisonObjects();
      this.appState.setViewScope('image');
    }

    if (mode === 'read') {
      // Reading view opens at the object the page is on. (The AngularJS version
      // also took the object over from an open comparison; nothing in this
      // application records one yet.)
      const descId = this.router.parseUrl(this.router.url).queryParams['descId'];
      const target = descId ? '#' + String(descId).replace(/\./g, '-') : '';
      this.appState.emitEvent('viewSubMenu::readingMode', { target });
      this.appState.setPersistentMode('reading');
    }
  }

  helpOpen(): void {
    const { help, persistentMode, view } = this.appState.getCurrentState();
    let templateUrl: string | undefined;

    switch (help) {
      case 'home':
        templateUrl = '/static/html/help-home.html';
        break;
      case 'work':
        templateUrl = '/static/html/help-work.html';
        break;
      case 'copy':
        if (persistentMode === 'gallery' && view.mode !== 'compare') {
          templateUrl = '/static/html/help-object.html';
        }
        if (view.mode === 'compare') {
          templateUrl = '/static/html/help-compare.html';
        }
        if (persistentMode === 'reading') {
          templateUrl = '/static/html/help-reading.html';
        }
        break;
      case 'static':
        templateUrl = '/static/html/help-static.html';
        break;
      case 'search':
        templateUrl = '/static/html/help-search.html';
        break;
      case 'exhibit':
        templateUrl = '/static/html/help-exhibit.html';
        break;
      case 'preview':
        templateUrl = '/static/html/help-preview.html';
        break;
    }

    if (templateUrl) {
      this.modal.open(templateUrl);
    }
  }
}
