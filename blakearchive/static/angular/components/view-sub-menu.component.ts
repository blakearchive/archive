import { Component, OnDestroy, OnInit } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { StaticModalService } from '../services/static-modal.service';
import { TooltipDirective } from '../directives/tooltip.directive';

/**
 * The banner's G / R / ? buttons: Gallery Mode, Reading Mode and help for the
 * current page. For screen readers they are named "Gallery mode", "Reading
 * mode" (each starts with its visible letter) and "Help for this page"; G and
 * R say which mode is on (aria-pressed, as class active shows it), "?" that it
 * opens a dialog.
 */
@Component({
  selector: 'app-view-sub-menu',
  standalone: true,
  imports: [TooltipDirective],
  template: `
    <form id="gr-selection" class="navbar-form" (submit)="$event.preventDefault()">
        <div class="btn-group">
            <button tooltip="Gallery Mode: works open in Object View by default" tooltip-placement="bottom" class="btn btn-gr-selection black-tooltip-arrow" [class.active]="persistentMode == 'gallery'" aria-label="Gallery mode" [attr.aria-pressed]="persistentMode == 'gallery'" (click)="changeView('object','image')">
                <span class="gr-abbreviation">G</span>
            </button>
            <button tooltip="Reading Mode: works open in Reading View by default" tooltip-placement="bottom" class="btn btn-gr-selection black-tooltip-arrow" [class.active]="persistentMode == 'reading'" aria-label="Reading mode" [attr.aria-pressed]="persistentMode == 'reading'" (click)="changeView('read','both')">
                <span class="gr-abbreviation">R</span>
            </button>
        </div>
            <button tooltip="Help for this page" tooltip-placement="bottom" style="background-color:rgb(61, 61, 60); color:#e9bc47" class="btn btn-gr-selection black-tooltip-arrow" aria-label="Help for this page" aria-haspopup="dialog" (click)="helpOpen()">
                <span class="gr-abbreviation">?</span>
            </button>
    </form>
  `
})
export class ViewSubMenuComponent implements OnInit, OnDestroy {
  persistentMode: 'gallery' | 'reading' = 'gallery';

  /** The object taken over from Compare, standing in for the address's descId until the address changes. */
  private descIdFromCompare: string | null = null;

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

    // ngRoute set $routeParams afresh on every change of address.
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd), takeUntil(this.destroy$))
      .subscribe(() => (this.descIdFromCompare = null));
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
      // Reading view opens at the object last chosen in Compare, or else at
      // the one last chosen from "compare with" in reading view, or else at
      // the object in the address. The first two are used once.
      const state = this.appState.getCurrentState();
      for (const key of ['descIDFromCompare', 'descIdFromReadingCompare'] as const) {
        const fromCompare = state[key];
        if (fromCompare != null) {
          const target = fromCompare ? '#' + String(fromCompare).replace(/\./g, '-') : '';
          this.appState.emitEvent('viewSubMenu::readingMode', { target });
          this.appState.updateState({ persistentMode: 'reading', [key]: undefined });
          // AngularJS also wrote the object into $routeParams.descId, so the
          // next R opened there again until the address changed.
          this.descIdFromCompare = fromCompare;
          return;
        }
      }

      const descId = this.descIdFromCompare ?? this.router.parseUrl(this.router.url).queryParams['descId'];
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
