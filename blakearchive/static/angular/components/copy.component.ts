import { AfterViewChecked, Component, ElementRef, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { BlakeDataService } from '../services/blake-data.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { ImageManipulationService } from '../services/image-manipulation.service';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { ObjectViewerComponent } from './object-viewer.component';
import { ObjectEditButtonsComponent } from './object-edit-buttons.component';
import { InfoTrayComponent } from './info-tray.component';
import { CopyTabsComponent } from './copy-tabs.component';
import { ObjectComparisonComponent } from './object-comparison.component';
import { ReadingModeComponent } from './reading-mode.component';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { AnnouncerService } from '../a11y/announcer.service';
import { objectLabel } from '../services/object-viewer.service';

/**
 * A copy's page (/copy/:copyId?descId=...): one object of the copy at a time in
 * Gallery Mode (with the information tray, the image tools and the tabs
 * below), the whole copy in Reading Mode, or a comparison of objects.
 *
 * AngularJS: CopyController and controllers/copy/copy.html.
 */
@Component({
  selector: 'app-copy',
  standalone: true,
  imports: [CommonModule, ObjectViewerComponent, ObjectEditButtonsComponent, InfoTrayComponent, CopyTabsComponent, ObjectComparisonComponent, ReadingModeComponent],
  // The page is built afresh for every copy it arrives at (see arrive()): the
  // ngFor over the one-item list [pageKey] replaces its content whenever
  // pageKey changes.
  template: `<ng-container *ngFor="let page of [pageKey]">
    <div id="archive" class="container-fluid archive-top">
        <div id="object-container" class="row" [ngClass]="{'tray-open': trayOpen, 'tray-closed': !trayOpen || state.view.mode == 'read'}">
            <app-info-tray *ngIf="state.persistentMode != 'reading'" [open]="trayOpen && state.view.mode != 'read'" (toggle)="toggleTray()"></app-info-tray>
            <div id="object-view" [ngClass]="{'show-tools': showTools, 'hide-tools': !showTools, 'view-objects': state.persistentMode == 'gallery', 'reading-view': state.persistentMode == 'reading', 'compare-objects': state.view.mode == 'compare'}">
                <app-object-viewer *ngIf="state.persistentMode == 'gallery' && state.view.mode != 'compare'"></app-object-viewer>
                <app-object-comparison *ngIf="state.view.mode == 'compare'"></app-object-comparison>
                <!-- Kept in the page and only hidden in Gallery Mode (AngularJS ng-show): it keeps
                     what was chosen in it, and scrolls to the object selected meanwhile. -->
                <app-reading-mode [class.ng-hide]="state.persistentMode != 'reading'" [style.display]="state.persistentMode == 'reading' ? null : 'none'"></app-reading-mode>
                <app-object-edit-buttons *ngIf="state.persistentMode != 'reading'"></app-object-edit-buttons>
            </div>
        </div>
    </div>
    <div id="archive-tabs" *ngIf="state.persistentMode != 'reading'">
        <app-copy-tabs></app-copy-tabs>
    </div>
  </ng-container>`
})
export class CopyComponent implements OnInit, AfterViewChecked, OnDestroy {
  state: ApplicationState;
  copyId: string | null = null;

  /*
   * Toolbar manipulation
   */
  showTools = true;
  trayOpen = false;

  /** Changes with each arrival at a copy, so that the page is built afresh. */
  pageKey = 0;

  /** The copy whose data is in place (set once setSelectedCopy has finished). */
  private loadedCopyId: string | null = null;
  private destroy$ = new Subject<void>();

  /** 992 px and wider: the tray is drawn beside the viewer (see placeTray). */
  private wideQuery: MediaQueryList | null =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 992px)') : null;
  private onWidthChange = () => this.placeTray();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    public bds: BlakeDataService,
    public cof: CompareObjectsService,
    private imageManipulation: ImageManipulationService,
    private appState: ApplicationStateService,
    private host: ElementRef<HTMLElement>,
    private focusRestore: FocusRestoreService,
    private announcer: AnnouncerService
  ) {
    this.state = this.appState.getCurrentState();
  }

  ngAfterViewChecked(): void {
    this.placeTray();
  }

  /**
   * Decision D7: the information tray's place in the DOM (and so in the Tab
   * order), with the same pixels as before.
   *
   * The template puts <app-info-tray> first in #object-container. Its toggle
   * is drawn on the row of the image tools (at 992 px and wider) or above the
   * image (narrower), so Tab reached it before the image.
   *
   * - Narrower than 992 px: after #object-view, with class a11y-tray-after on
   *   #object-container; css/a11y.css (section 5) then draws it first again
   *   (flex, order -1). Measured pixel-identical at 800 and 600 px.
   * - 992 px and wider: inside #object-view, just before the image tools, so
   *   the order is image, previous / next, tray toggle, tools, as on screen.
   *   #object-view gives its content another colour and text-align, which
   *   would reach the open tray's text: the tray is given the values of
   *   #object-container, where it was. Measured pixel-identical at 1400 and
   *   1024 px, tray closed and open.
   *
   * Moving the element keeps the component and what it shows (open sections);
   * focus inside it is put back after the move.
   */
  private placeTray(): void {
    const container = this.host.nativeElement.querySelector<HTMLElement>('#object-container');
    const view = container?.querySelector<HTMLElement>(':scope > #object-view');
    const tray = container?.querySelector<HTMLElement>(':scope > app-info-tray, :scope > #object-view > app-info-tray');
    if (!container || !view || !tray) {
      return;
    }
    const wide = this.wideQuery ? this.wideQuery.matches : true;
    const tools = view.querySelector<HTMLElement>(':scope > app-object-edit-buttons');
    const parent = wide ? view : container;
    const before = wide ? tools : view.nextSibling;
    const inPlace = tray.parentNode === parent && (wide ? (tools ? tray.nextElementSibling === tools : true) : tray.previousElementSibling === view);
    if (!inPlace) {
      const focused = document.activeElement instanceof HTMLElement && tray.contains(document.activeElement) ? document.activeElement : null;
      parent.insertBefore(tray, before);
      if (focused && document.activeElement !== focused) {
        focused.focus({ preventScroll: true });
      }
    }
    if (wide) {
      container.classList.remove('a11y-tray-after');
      if (!inPlace || !tray.style.color) {
        const inherited = getComputedStyle(container);
        tray.style.color = inherited.color;
        tray.style.textAlign = inherited.textAlign;
      }
    } else {
      container.classList.add('a11y-tray-after');
      tray.style.removeProperty('color');
      tray.style.removeProperty('text-align');
    }
  }

  ngOnInit(): void {
    // Crossing 992 px moves the tray (placeTray) without waiting for Angular.
    this.wideQuery?.addEventListener?.('change', this.onWidthChange);

    this.appState.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => (this.state = state));

    // Angular keeps this component when the address changes from one copy to
    // another, so each arrival does what the AngularJS controller did when it
    // was created.
    this.route.params
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        const copyId: string = params['copyId'];
        this.copyId = copyId;

        // Reading view and Compare move to another copy with bds.changeCopy(),
        // which loads it and then changes the address: keep the view as it is.
        if (this.bds.takeCopyLoadedByChangeCopy(copyId)) {
          this.loadedCopyId = copyId;
          return;
        }

        this.arrive(copyId, this.route.snapshot.queryParams['descId']);
      });

    // The object in the address changed while the copy stayed: the browser's
    // Back and Forward buttons, or a link to another object of this copy.
    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(queryParams => {
        const descId = queryParams['descId'];
        if (!descId || !this.state.doneSettingCopy || this.loadedCopyId !== this.copyId) {
          return;
        }

        const selected = this.bds.object || {};
        // A supplemental view is shown under the address of the object it belongs to.
        if (descId !== selected.desc_id && descId !== selected.supplemental) {
          this.bds.setSelectedObject(descId);
        }
      });

    this.appState.on('clientPpi::savedPpi')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        if (this.state.persistentMode != 'reading') {
          window.open('/new-window/truesize/' + this.bds.copy.bad_id + '?descId=' + this.bds.object.desc_id, '_blank', 'width=800, height=600');
        }
      });

    this.appState.on('change::selectedObject')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.imageManipulation.reset();
        this.announceObject();
      });
  }

  ngOnDestroy(): void {
    this.wideQuery?.removeEventListener?.('change', this.onWidthChange);
    this.destroy$.next();
    this.destroy$.complete();
  }

  private arrive(copyId: string, descId?: string): void {
    this.loadedCopyId = null;

    // AngularJS made a new page for every copy the address led to: the tray
    // closed with all its panels, the tools shown, no tooltip left open.
    // Angular keeps this component, so its content is replaced instead.
    // Keyboard focus in the replaced content would be lost: what had it is
    // noted (data-a11y-key) and focused again once the new copy is shown,
    // else the image link (only when focus is lost and after a key).
    // Only when focus was in the content being replaced: never on the first
    // arrival (focus is then on <body> and must stay there).
    const active = document.activeElement;
    const hadFocus = !!active && active !== document.body && this.host.nativeElement.contains(active);
    const focusKey = hadFocus ? this.focusRestore.keyOfFocused() : null;
    this.pageKey++;
    this.trayOpen = false;
    this.showTools = true;

    // persistentMode ('gallery' unless the visitor chose Reading Mode) is kept.
    this.appState.updateState({
      worksNavState: false,
      showWorkTitle: 'copy',
      showOverlay: false,
      zoom: false,
      supplemental: false,
      help: 'copy',
      dpiValue: '100',
      doneSettingCopy: false
    });

    this.bds.setSelectedCopy(copyId, descId).subscribe({
      next: () => {
        if (copyId !== this.copyId) {
          return;
        }
        this.cof.resetComparisonObjects();
        this.loadedCopyId = copyId;
        this.appState.updateState({
          view: { mode: 'object', scope: 'image' },
          doneSettingCopy: true
        });
        if (hadFocus) {
          this.focusRestore.restoreByKey(focusKey, () =>
            document.querySelector<HTMLElement>('#object-view a.object-img-container'));
        }
      },
      error: error => {
        // Avoid a blank screen when copyId doesn't correspond to any known copy
        console.error('Failed to load copy "' + copyId + '": ' + (error?.message || error));
        if (copyId === this.copyId) {
          this.router.navigate(['/']);
        }
      }
    });
  }

  /**
   * Says which object is shown now (VIEWER-39): Previous/Next, the handprints
   * and Compare keep focus where it was while the image and the text change.
   * Not while a copy is being loaded (its first object is not a change).
   */
  announceObject(): void {
    const object = this.bds.object;
    if (!object || !this.state.doneSettingCopy) {
      return;
    }
    const label = objectLabel(object);
    const objects: any[] = this.bds.copyObjects || [];
    // A supplemental view counts as the object it belongs to.
    const descId = object.supplemental || object.desc_id;
    const index = objects.findIndex(o => o && o.desc_id === descId);
    if (index < 0) {
      this.announcer.announce(label);
    } else {
      this.announcer.announce('Object ' + (index + 1) + ' of ' + objects.length + ': ' + label);
    }
  }

  toggleTray(): void {
    this.appState.setWorksNavState(false);
    this.trayOpen = !this.trayOpen;
  }

  toggleTools(): void {
    this.showTools = !this.showTools;
    this.appState.emitEvent('copyCtrl::toggleTools', this.showTools);
  }

  /*
   * OVP Toolbar
   */
  getObjectToTransform(): any {
    let object: any = {};

    if (this.state.view.mode == 'object') {
      object = this.bds.object;
    }
    if (this.state.view.mode == 'compare') {
      object = this.cof.getMainObject();
    }

    return object;
  }
}
