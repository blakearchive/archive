import { Component, Directive, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { distinctUntilChanged, map, takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';
import { WindowSizeService } from '../services/window-size.service';
import { TooltipDirective } from '../directives/tooltip.directive';
import { ShowMeDirective } from '../directives/show-me.directive';
import { ToTopOnBroadcastDirective } from '../directives/to-top-on-broadcast.directive';
import { TextTranscriptionComponent } from './text-transcription.component';
import { IllustrationDescriptionComponent } from './illustration-description.component';
import { EditorNotesComponent } from './editor-notes.component';
import { PressableDirective } from '../a11y/pressable.directive';
import { isVirtualPress } from '../a11y/input-modality';
import { ScrollRegionDirective } from '../directives/scroll-region.directive';

/**
 * Opens and closes a panel with Bootstrap's sliding animation, as
 * angular-ui-bootstrap's `collapse` did for the body of an accordion group:
 *
 *   <div class="panel-collapse" [collapse]="!isOpen">
 *
 * Closed, the element has the class "collapse" and no height; open, "collapse
 * in" and its natural height; in between, "collapsing" while the height
 * changes (the stylesheet animates it).
 */
@Directive({
  selector: '[collapse]',
  standalone: true
})
export class CollapseDirective implements OnChanges, OnDestroy {
  @Input() collapse = false;

  private initialAnimSkip = true;
  private cancelTransition: (() => void) | null = null;

  constructor(private element: ElementRef<HTMLElement>) {}

  ngOnChanges(): void {
    if (this.collapse) {
      this.doCollapse();
    } else {
      this.expand();
    }
  }

  ngOnDestroy(): void {
    this.cancelTransition?.();
  }

  private expand(): void {
    const element = this.element.nativeElement;
    if (this.initialAnimSkip) {
      this.initialAnimSkip = false;
      this.expandDone();
    } else {
      element.classList.remove('collapse');
      element.classList.add('collapsing');
      this.transition(element.scrollHeight + 'px', () => this.expandDone());
    }
  }

  private expandDone(): void {
    const element = this.element.nativeElement;
    element.classList.remove('collapsing');
    element.classList.add('collapse', 'in');
    element.style.height = 'auto';
  }

  private doCollapse(): void {
    const element = this.element.nativeElement;
    if (this.initialAnimSkip) {
      this.initialAnimSkip = false;
      this.collapseDone();
      element.style.height = '0px';
    } else {
      // CSS transitions don't work with height: auto, so we have to manually change the height to a specific value
      element.style.height = element.scrollHeight + 'px';
      // trigger reflow so a browser realizes that height was updated from auto to a specific value
      void element.offsetWidth;

      element.classList.remove('collapse', 'in');
      element.classList.add('collapsing');

      this.transition('0px', () => this.collapseDone());
    }
  }

  private collapseDone(): void {
    const element = this.element.nativeElement;
    element.classList.remove('collapsing');
    element.classList.add('collapse');
  }

  /** Sets the height the element is to slide to and calls done() when it has arrived. */
  private transition(height: string, done: () => void): void {
    const element = this.element.nativeElement;
    let finished = false;

    this.cancelTransition?.();

    const finish = (run: boolean) => {
      if (finished) {
        return;
      }
      finished = true;
      element.removeEventListener('transitionend', onEnd);
      clearTimeout(start);
      clearTimeout(fallback);
      if (this.cancelTransition === cancel) {
        this.cancelTransition = null;
      }
      if (run) {
        done();
      }
    };
    const onEnd = (event: Event) => {
      if (event.target === element) {
        finish(true);
      }
    };
    const cancel = () => finish(false);

    element.addEventListener('transitionend', onEnd);
    const start = setTimeout(() => (element.style.height = height));
    // Nothing slides when the height is already there (or the panel cannot be
    // seen), and then no end is announced: finish once the animation would be over.
    const fallback = setTimeout(() => finish(true), 500);

    this.cancelTransition = cancel;
  }
}

/**
 * Makes <accordion> and <accordion-heading> known to Angular so that templates
 * can keep the elements angular-ui-bootstrap left in the page (the stylesheet
 * addresses the accordion by its id). They do nothing themselves: a component
 * that shows an accordion renders the panels and opens and closes them.
 */
@Directive({
  selector: 'accordion, accordion-heading',
  standalone: true
})
export class AccordionElementDirective {}

/**
 * The tray at the left of the object viewer with the selected object's
 * diplomatic transcription, illustration description and editors' notes, one
 * open at a time (AngularJS <info-tray>).
 *
 *   <app-info-tray (toggle)="toggleTray()"></app-info-tray>
 *
 * (toggle) is announced when "Open/Close Tray" is clicked; the copy page slides
 * the tray in and out.
 */
@Component({
  selector: 'app-info-tray',
  standalone: true,
  imports: [
    CommonModule,
    TooltipDirective,
    ShowMeDirective,
    ToTopOnBroadcastDirective,
    CollapseDirective,
    AccordionElementDirective,
    TextTranscriptionComponent,
    IllustrationDescriptionComponent,
    EditorNotesComponent,
    PressableDirective,
    ScrollRegionDirective
  ],
  preserveWhitespaces: true,
  template: `<div id="object-detail-tray" [style.min-height]="trayHeight" role="region" aria-label="Information tray">
    <div tooltip-placement="right" tooltip="Diplomatic Transcription, Illustration Description, Editors' Notes" class="tray-toggle" (click)="anchorInTray(); toggle.emit()" a11yPressable aria-label="Information tray" [attr.aria-expanded]="isOpen" aria-controls="object-detail-tray-inner">Open/Close Tray</div>
    <div id="object-detail-tray-inner" to-top-on-broadcast="change::selectedObject" target=".panel-body" [attr.inert]="isOpen ? null : ''">

        <accordion close-others="true" id="object-detail-tray-accordion"><div class="panel-group">
            <div class="panel panel-default" id="textual-transcription">
  <div class="panel-heading">
    <h4 class="panel-title">
      <a href="" class="accordion-toggle" (click)="toggleOpen('text', $event)" id="a11y-tray-heading-text" role="button" a11yPressable aria-label="Diplomatic Transcription" [attr.aria-expanded]="!!open.text" aria-controls="a11y-tray-panel-text">
                        Diplomatic Transcription
                    </a>
      <a show-me="text" [object]="bds.object" copy-bad="{{bds.copy?.bad_id}}" class="new-window" title="New Window" a11yPressable a11yPressableRole="link" aria-label="Diplomatic Transcription in a New Window" (mousedown)="focusHeadingOnPress('text', $event)" (click)="toggleOpen('text', $event)">New Window</a>
    </h4>
  </div>
  <div class="panel-collapse" [collapse]="!open.text" id="a11y-tray-panel-text" role="region" aria-labelledby="a11y-tray-heading-text">
	  <div class="panel-body" a11yScrollRegion="Diplomatic Transcription text">
                <div [style.max-height]="trayBodyHeight">
                    <accordion-heading></accordion-heading>
                    <app-text-transcription [object]="bds.object"></app-text-transcription>
                </div>
            </div>
  </div>
</div>

            <div class="panel panel-default" id="illustration-description">
  <div class="panel-heading">
    <h4 class="panel-title">
      <a href="" class="accordion-toggle" (click)="toggleOpen('desc', $event)" id="a11y-tray-heading-desc" role="button" a11yPressable aria-label="Illustration Description" [attr.aria-expanded]="!!open.desc" aria-controls="a11y-tray-panel-desc">
                      Illustration Description
                  </a>
      <a show-me="desc" [object]="bds.object" copy-bad="{{bds.copy?.bad_id}}" class="new-window" title="New Window" a11yPressable a11yPressableRole="link" aria-label="Illustration Description in a New Window" (mousedown)="focusHeadingOnPress('desc', $event)" (click)="toggleOpen('desc', $event)">New Window</a>
    </h4>
  </div>
  <div class="panel-collapse" [collapse]="!open.desc" id="a11y-tray-panel-desc" role="region" aria-labelledby="a11y-tray-heading-desc">
	  <div class="panel-body" a11yScrollRegion="Illustration Description text">
              <div [style.max-height]="trayBodyHeight">
                  <accordion-heading></accordion-heading>

                  <app-illustration-description [object]="bds.object"></app-illustration-description>
              </div>
            </div>
  </div>
</div>

            <div class="panel panel-default" id="editors-notes">
  <div class="panel-heading">
    <h4 class="panel-title">
      <a href="" class="accordion-toggle" (click)="toggleOpen('notes', $event)" id="a11y-tray-heading-notes" role="button" a11yPressable aria-label="Editors’ Notes" [attr.aria-expanded]="!!open.notes" aria-controls="a11y-tray-panel-notes">
                      Editors’ Notes
                  </a>
      <a show-me="note" [object]="bds.object" copy-bad="{{bds.copy?.bad_id}}" class="new-window" title="New Window" a11yPressable a11yPressableRole="link" aria-label="Editors’ Notes in a New Window" (mousedown)="focusHeadingOnPress('notes', $event)" (click)="toggleOpen('notes', $event)">New Window</a>
    </h4>
  </div>
  <div class="panel-collapse" [collapse]="!open.notes" id="a11y-tray-panel-notes" role="region" aria-labelledby="a11y-tray-heading-notes">
	  <div class="panel-body" a11yScrollRegion="Editors’ Notes text">
              <div [style.max-height]="trayBodyHeight">
                  <accordion-heading></accordion-heading>

                  <app-editor-notes [object]="bds.object"></app-editor-notes>
              </div>
            </div>
  </div>
</div>

        </div></accordion>

      </div>
</div>
`
})
export class InfoTrayComponent implements OnInit, OnDestroy {
  /** "Open/Close Tray" was clicked. */
  @Output() toggle = new EventEmitter<void>();

  /**
   * Whether the copy page shows the tray open (it slides it in and out). Read
   * by the keyboard and screen readers only: the toggle reports it as
   * aria-expanded, and the closed tray (off screen, or clipped to nothing) is
   * inert, so Tab does not stop on its hidden headings.
   */
  @Input('open') isOpen = false;

  firstLine = 1;
  panelAdjust = 55;
  scrollBarHeight = 15;
  adjustHeight = 136;
  panelCount = 3;

  trayPixels = 0;
  /** The least height of the tray: the window less the banner and the tools. */
  trayHeight: string | number = 0;
  /** The most one panel's content may take before it scrolls. */
  trayBodyHeight = '';

  // Which panel of the accordion is open (never more than one).
  open: { [panel: string]: boolean } = {
    'text': false,
    'desc': false,
    'notes': false,
    'meta': false,
    'tei': false
  };

  private destroy$ = new Subject<void>();

  constructor(
    public bds: BlakeDataService,
    private appState: ApplicationStateService,
    private windowSize: WindowSizeService,
    private host: ElementRef<HTMLElement>
  ) {
    this.resize();
  }

  ngOnInit(): void {
    // The tray is shorter beside a comparison than beside a single object.
    this.appState.state$
      .pipe(
        map(state => state.view.mode),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(mode => {
        const adjust = mode == 'object' ? 0 : 50;
        this.resize(adjust);
      });

    this.appState.on('resize::resize')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.resize());

    this.appState.on<boolean>('copyCtrl::toggleTools')
      .pipe(takeUntil(this.destroy$))
      .subscribe(tools => {
        if (tools) {
          this.resize();
        } else {
          this.resize(-47);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.releaseAnchor();
  }

  /** How long the tray is the scroll anchor after a toggle: the sliding of a section (0.35 s, at most 0.5 s) and more. */
  static readonly ANCHOR_MS = 1000;
  private anchorContainer: HTMLElement | null = null;
  private anchorTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * The tray opens or closes, or one of its sections slides open or shut:
   * for a moment, Chrome is to keep the page still around the tray, as it
   * did on the old site.
   *
   * When the page is scrolled and content changes height, Chrome keeps one
   * element (its scroll anchor: the first one on screen, in DOM order) where
   * it was. Below 992px decision D7 put the tray after the viewer in the DOM
   * (it is drawn above it), so Chrome chose the image, and the page followed
   * the image when the tray changed height: between 768 and 991px a click on a
   * section heading while a section above it was open scrolled the page with
   * the closing section, and opening the tray on a scrolled page (below 768px,
   * D19) pushed the tray and its focused close button off the top of the
   * window. The class a11y-anchor-tray (css/a11y.css section 5) takes the
   * viewer out of the choice for ANCHOR_MS, so Chrome anchors in the tray, as
   * on the old site where the tray came first. Not at other times: there the
   * viewer stays a candidate, as before (an image that changes size, for one).
   */
  anchorInTray(): void {
    const container = this.host.nativeElement.closest<HTMLElement>('#object-container');
    if (!container) {
      return;
    }
    this.releaseAnchor();
    container.classList.add('a11y-anchor-tray');
    this.anchorContainer = container;
    this.anchorTimer = setTimeout(() => this.releaseAnchor(), InfoTrayComponent.ANCHOR_MS);
  }

  private releaseAnchor(): void {
    if (this.anchorTimer !== null) {
      clearTimeout(this.anchorTimer);
      this.anchorTimer = null;
    }
    this.anchorContainer?.classList.remove('a11y-anchor-tray');
    this.anchorContainer = null;
  }

  resize(adjust?: number): void {
    if (this.appState.getCurrentState().view.mode == 'compare' && adjust === undefined) {
      adjust = 50;
    }
    const adjusted = adjust !== undefined ? this.adjustHeight - adjust : this.adjustHeight;
    this.trayPixels = this.windowSize.height - adjusted;
    if (this.windowSize.width <= 992) {
      this.trayHeight = 0;
    } else {
      this.trayHeight = this.trayPixels + 'px';
    }
    this.panelCount = 3;
    this.trayBodyHeight = (this.trayPixels - this.scrollBarHeight - (this.panelCount * this.panelAdjust)) + 'px';
  }

  /**
   * Opens a panel, closing whichever was open, or closes it if it is the open
   * one. The heading is a link with nowhere to go. The "New Window" link next
   * to it (decision D20: it was inside the heading's link, a link inside a
   * link) opens its window and, as on the AngularJS site where its click
   * reached the heading's link, toggles the panel as well.
   */
  toggleOpen(panel: string, event: Event): void {
    event.preventDefault();
    this.anchorInTray();

    const isOpen = !this.open[panel];
    if (isOpen) {
      Object.keys(this.open).forEach(other => (this.open[other] = false));
    }
    this.open[panel] = isOpen;
  }

  /**
   * A mouse, touch or pen press on a "New Window" link focuses the heading's
   * link next to it, as it did while the "New Window" link was inside it: the
   * browser gave focus to the nearest focusable element around the press,
   * the heading's link (the "New Window" link itself was not focusable). Now
   * outside it, a press would otherwise leave focus on nothing (<body>).
   * Not for presses made by assistive technologies (they count as keys).
   */
  focusHeadingOnPress(panel: string, event: MouseEvent): void {
    if (event.button !== 0 || isVirtualPress(event)) {
      return;
    }
    const heading = this.host.nativeElement.querySelector<HTMLElement>('#a11y-tray-heading-' + panel);
    if (!heading) {
      return;
    }
    event.preventDefault();
    heading.focus({ preventScroll: true });
  }
}
