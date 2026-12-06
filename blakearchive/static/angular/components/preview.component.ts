import { AnimateShowDirective } from '../directives/animate.directive';
import { Component, ElementRef, OnDestroy, OnInit, Optional, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, Subject } from 'rxjs';
import { catchError, switchMap, takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { LightboxService } from '../services/lightbox.service';
import { WorkTitleService } from '../services/worktitle.service';
import { AutoHeightDirective } from '../directives/auto-height.directive';
import { ScrollToTopDirective } from '../directives/scroll-to-top.directive';
import { CopyInformationComponent } from './copy-information.component';
import { EditorNotesComponent } from './editor-notes.component';
import { RangeSliderComponent } from './range-slider.component';
import { SeadragonComponent } from './seadragon.component';
import { DialogDirective } from '../a11y/dialog.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { AnnouncerService } from '../a11y/announcer.service';
import { isKeyboardLikeClick } from '../a11y/input-modality';

/**
 * A work in preview, /preview/:previewId (AngularJS PreviewController and
 * controllers/preview/preview.html): a work published before its edition,
 * shown as its one object in a zoomable viewer (OpenSeadragon, with its
 * buttons in #toolbar), a brightness slider above it and, under it, "Work
 * Information" (the copy information in an overlay), "Editors' Notes", "Add to
 * Lightbox" and "Enter/Exit Full Screen".
 *
 * The id is the work's id (/api/work/<id>). The page selects the work and its
 * first copy, and shows that copy's first object, the deep-zoom image
 * /images/<dbi>.300.dzi. The preview API (/api/preview/<id>) is not used.
 */
@Component({
  selector: 'app-preview',
  standalone: true,
  imports: [
    CommonModule,
    AutoHeightDirective,
    ScrollToTopDirective,
    CopyInformationComponent,
    EditorNotesComponent,
    RangeSliderComponent,
    SeadragonComponent,
    AnimateShowDirective,
    DialogDirective,
    PressableDirective
  ],
  // The AngularJS template's .compare-inner also had a malformed attribute
  // (an inline style written without style=" "), which the browser kept as
  // an attribute with a name of its own; it had no effect and is left out.
  template: `<div class="scrollbar">
    <div style="width:-webkit-fill-available;background:#1d1d1d" id="compare" class="featured-object">
        <div class="compare-inner">
            <div class="item" style="height:100vh">
                <div id="OverlayCopyInfo" class="overlay" [animateShow]="state.showOverlayCopyInfoForPreview == true"
                     [a11yDialog]="state.showOverlayCopyInfoForPreview == true" a11yDialogLabelledby="preview-work-info-subhead preview-work-info-title"
                     [a11yDialogModal]="overlayModal" [a11yDialogInert]="overlayInert" (a11yDialogDismiss)="setOverlayCopyInfo(false)">
                    <a style="text-decoration: none" class="closebtnleft" a11yPressable aria-label="Close Work Information" (click)="setOverlayCopyInfo(false)">&times;</a>
                    <header class="page-header">
                        <p class="subhead" id="preview-work-info-subhead">WORK INFORMATION</p>
                        <h1 id="preview-work-info-title" style="color:rgba(233,188,71,1)">{{ bds.copy?.title }} (Composed {{ bds.copy?.composition_date_string }})</h1>
                    </header>
                    <div id="archive-tabs">
                        <div class="container-fluid overlaycopyinfo">
                            <div class="container">
                                <div class="tab-content">
                                    <div class="fadeinout tab-pane active in">
                                        <app-copy-information [copy]="bds.copy"></app-copy-information>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div style="height: 1%;background:#1d1d1d;"></div>
                <div id="toolbar" #toolbar style="z-index:999;"></div>
                <div style="width:20%; position:relative;margin:auto; margin-bottom:0%; z-index:999;background:none;border:#1d1d1d;" class="contrast-slider" range-slider min="0" max="200" show-values="false" [modelMax]="state.mycontrast" (modelMaxChange)="setContrast($event)" pin-handle="min" step="5" attach-handle-values="true" label-max="Brightness" [valueText]="percent"></div>




                <div id="previewwindow" class="reading-wrapper" auto-height adjust="120" breakpoint="768" [ngStyle]="{'filter':'brightness('+state.mycontrast+'%)'}" style="height:96%;margin-left:0px">





                    <seadragon id="seadragon" *ngIf="optionsSet" [options]="options" [label]="'Zoomable image: ' + (bds.copy?.title || 'work in preview')"></seadragon>







                </div>
                <div [ngStyle]="{'filter':'contrast('+state.mycontrastForMenu+'%)'}" style="display:grid;align-content:center;"><span style="float:right;margin:auto;position:relative"><a style="color:#e3b838;" scroll-to-top href="" aria-haspopup="dialog" (click)="setOverlayCopyInfo(true)">Work Information</a> <span style="color:#e3b838;">|</span> <span #notesToggle (click)="toggleEditorsNotes()" a11yPressable [attr.aria-expanded]="showEditorsNotes" aria-controls="preview-editors-notes" style="color:#e3b838;">Editors' Notes</span>
                <div id="preview-editors-notes" class="editorsnotesInPreview" [class.ng-hide]="!showEditorsNotes" [style.display]="showEditorsNotes ? null : 'none'">
                    <a style="text-decoration: none;color:white;font-size:25px;float:right;margin-top:-9px" class="closebtnright" a11yPressable aria-label="Close Editors' Notes" (click)="closeEditorsNotes(notesToggle, $event)">&times;</a>
                    <app-editor-notes [object]="bds.copyObjects?.[0]">
                    </app-editor-notes>

                </div>
                <span style="color:#e3b838;">|</span>
                <a style="color:#e3b838;" scroll-to-top href="" (click)="addToLightBox()" (keydown.enter)="addToLightBoxFromKeyboard($event)">Add to Lightbox</a>
                <span style="color:#e3b838;">|</span>
                <a style="color:#e3b838;" scroll-to-top href="javascript:toggleFullscreen();" (click)="toggleFullscreen($event)">Enter/Exit Full Screen</a>

            </span></div>





            </div>

        </div>


    </div>
</div>
`
})
export class PreviewComponent implements OnInit, OnDestroy {
  pId = '';
  state: ApplicationState;
  showEditorsNotes = false;
  optionsSet = false;
  options: any = PreviewComponent.defaultOptions();
  /**
   * Made inert while Work Information is open (WCAG 2.4.3, D11): what the overlay (fixed, the whole window,
   * z-index 100000) covers, so nothing a mouse can reach becomes unclickable. #main-content holds the overlay
   * and cannot be inert itself, so the page's parts beside the overlay are listed.
   */
  readonly overlayInert = ['app-blake-menu', 'footer', '.back-top', 'app-preview .item > :not(#OverlayCopyInfo)'];

  @ViewChild('toolbar', { static: true }) private toolbar!: ElementRef<HTMLElement>;

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private appState: ApplicationStateService,
    public bds: BlakeDataService,
    private lightbox: LightboxService,
    private wts: WorkTitleService,
    private focusRestore: FocusRestoreService,
    @Optional() private announcer?: AnnouncerService
  ) {
    this.state = this.appState.getCurrentState();
  }

  /** The viewer's settings: its buttons go in #toolbar, their pictures come from OpenSeadragon's site. */
  private static defaultOptions(): any {
    return {
      id: 'example',
      toolbar: 'toolbar',
      showFullPageControl: false,
      nextButton: 'en',
      prefixUrl: 'https://openseadragon.github.io/openseadragon/images/',
      tileSources: {
        type: 'image',
        url: ''
      }
    };
  }

  ngOnInit(): void {
    this.appState.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => this.state = state);

    // Angular keeps this component when the visitor goes from one work in
    // preview to another; AngularJS made a new controller, so start again.
    this.route.params
      .pipe(
        switchMap(params => {
          this.start(params['previewId']);
          return this.bds.setSelectedWork(this.pId).pipe(
            catchError(error => {
              // The AngularJS service answered undefined for a work it could not
              // load and kept that as the selected work, so the work shown before
              // does not stay in the banner.
              this.bds.work = undefined;
              this.bds.workCopies = undefined as any;
              throw error;
            }),
            switchMap(() => this.bds.setSelectedCopy(this.bds.workCopies[0].bad_id)),
            // A work that is not there leaves the page without a viewer, as before.
            catchError(() => EMPTY)
          );
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.options.tileSources = 'images/' + this.bds.copyObjects[0].dbi + '.300.dzi';
        this.optionsSet = true;
        this.showEditorsNotes = false;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private start(previewId: string): void {
    this.pId = previewId;
    this.optionsSet = false;
    // OpenSeadragon leaves its buttons in #toolbar when its viewer goes. The
    // AngularJS page started from a new template for each work; empty it here.
    this.toolbar.nativeElement.replaceChildren();
    this.options = PreviewComponent.defaultOptions();
    this.showEditorsNotes = false;

    const mycontrast = 100;
    this.appState.updateState({
      showWorkTitle: 'work',
      help: 'preview',
      worksNavState: false,
      activeapparatus: 'none',
      buttonsleft: '74%',
      zoom: false,
      mycontrast,
      // Set once: the links under the viewer keep this contrast whatever the slider says.
      mycontrastForMenu: mycontrast + 5
    });
  }

  /** The brightness slider's value for a screen reader: "100 percent". */
  readonly percent = (value: number) => value + ' percent';

  setContrast(value: number): void {
    this.appState.updateState({ mycontrast: value });
  }

  /**
   * Work Information is a modal dialog (focus in, Tab kept inside, page behind inert) when opened from the
   * keyboard. Opened with the mouse it stays non-modal and focus stays where the click put it: on the
   * AngularJS site the clicked link kept focus, and its focus underline shows through the 90% black overlay,
   * so moving focus would change what a mouse user sees.
   */
  overlayModal = false;

  setOverlayCopyInfo(open: boolean): void {
    if (open) {
      this.overlayModal = this.focusRestore.keyboardInitiated();
    }
    this.appState.updateState({ showOverlayCopyInfoForPreview: open });
  }

  toggleEditorsNotes(): void {
    this.showEditorsNotes = !this.showEditorsNotes;
  }

  /** The notes' &times;. Closed from the keyboard, focus goes back to "Editors' Notes" (it was on the hidden &times;). */
  closeEditorsNotes(toggle: HTMLElement, event?: MouseEvent): void {
    this.showEditorsNotes = false;
    if (!event || isKeyboardLikeClick(event)) {
      this.focusRestore.focusIfLost(() => (toggle.isConnected ? toggle : null));
    }
  }

  /** Adds the object's 300 dpi image to the lightbox and brings the banner's count up to date. */
  addToLightBox(): void {
    const item: any = {};
    item.url = '/images/' + this.bds.copyObjects[0].dbi + '.300.jpg';
    item.title = this.wts.getFullTitle();
    item.caption = this.wts.getCaptionFromGallery();
    this.lightbox.addToCart(item);

    // Updates the cart counter.
    this.lightbox.listCartItems().subscribe(data => this.appState.setCartItems(data));
    // Nothing on the page shows it but the banner's counter: tell a screen reader (WCAG 4.1.3).
    this.announcer?.announce('Added to Lightbox');
  }

  /**
   * Enter on "Add to Lightbox": adds without the click, so the link's scroll-to-top does not run and the focused
   * link stays in view (WCAG 2.4.3, SEARCH-29). A mouse click still scrolls to the top, as before.
   */
  addToLightBoxFromKeyboard(event: Event): void {
    event.preventDefault();
    if (!(event as KeyboardEvent).repeat) {
      this.addToLightBox();
    }
  }

  /**
   * Shows the viewer (#compare) on the whole screen, or leaves full screen.
   * The AngularJS page did this with a script in its template, called from the
   * link's javascript: address; the click is handled here instead.
   */
  toggleFullscreen(event: Event): void {
    event.preventDefault();
    const element: any = document.getElementById('compare');
    const doc: any = document;
    const isFullscreen = doc.fullscreenElement || doc.webkitIsFullScreen || doc.mozFullScreen || false;
    const request = element.requestFullscreen || element.webkitRequestFullScreen || element.mozRequestFullScreen;
    const cancel = doc.exitFullscreen || doc.webkitCancelFullScreen || doc.mozCancelFullScreen;
    const result = isFullscreen ? cancel?.call(doc) : request?.call(element);
    // A browser that refuses (no user gesture, an iframe) simply stays as it is.
    result?.catch?.(() => {});
  }
}
