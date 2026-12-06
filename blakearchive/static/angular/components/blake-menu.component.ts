import { Component, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationState, ApplicationStateService } from '../services/application-state.service';
import { CartStorageService } from '../services/cart-storage.service';
import { LightboxService } from '../services/lightbox.service';
import { TooltipDirective } from '../directives/tooltip.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { AnnouncerService } from '../a11y/announcer.service';
import { focusableIn } from '../a11y/focusable';
import { POINTER_FOCUS_ATTR } from '../a11y/input-modality';
import { DpiComponent } from './dpi.component';
import { NavMenuComponent } from './nav-menu.component';
import { SearchBoxComponent } from './search-box.component';
import { ViewSubMenuComponent } from './view-sub-menu.component';
import { WorkTitleComponent } from './work-title.component';

/**
 * The banner fixed to the top of every page (AngularJS <blake-menu>): the
 * Archive's name, the current mode, the page's title, the lightbox counter and
 * the button that opens the works menu; under it the G/R/? buttons, the search
 * field and the works menu itself.
 *
 * The markup and class names are those of the AngularJS template, because the
 * site stylesheet (styles.css, override.css) is written against them.
 */
@Component({
  selector: 'app-blake-menu',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    TooltipDirective,
    PressableDirective,
    DpiComponent,
    NavMenuComponent,
    SearchBoxComponent,
    ViewSubMenuComponent,
    WorkTitleComponent
  ],
  template: `
    <nav class="navbar navbar-default navbar-fixed-top" aria-label="Site" (keydown)="onBannerKeydown($event)"
      [class.menu-open]="state.worksNavState" [class.menu-closed]="!state.worksNavState">
      <div class="site-header-container">
        <div class="container-fluid site-header">
          <a class="navbar-brand" [routerLink]="state.showmePage ? null : '/'"><span class="name">The William Blake Archive</span><span class="sig"></span></a>
          <!-- The lightbox comes before the Table of Contents button in the DOM (it
               was after it), so that Tab goes from the button towards the menu
               (DAO 3A). It is absolutely placed (override.css), so it is drawn
               where it was. -->
          <div class="lightbox hidden-xs" [class.hidden]="state.showmePage">
            <a tooltip="Open Lightbox" tooltip-placement="bottom" class="lb-amount black-tooltip-arrow" target="_lightbox" href="/lightbox" [attr.aria-label]="'Open Lightbox, ' + cartCount + (cartCount == 1 ? ' item' : ' items') + ' (opens in a new window)'">
              <span>{{ cartCount }}</span></a>
            <a tooltip="Clear Lightbox" tooltip-placement="bottom" class="black-tooltip-arrow" id="clear-cart-link" a11yPressable aria-label="Clear Lightbox" (click)="clearCart()">X</a>
          </div>
          <span *ngIf="state.persistentMode == 'gallery' && !state.showmePage" class="gr-display">GALLERY MODE</span>
          <span *ngIf="state.persistentMode == 'reading' && !state.showmePage" class="gr-display">READING MODE</span>
          <span *ngIf="state.showmePage && state.showmeType == 'text'" class="gr-display">DIPLOMATIC TRANSCRIPTION</span>
          <span *ngIf="state.showmePage && state.showmeType == 'desc'" class="gr-display">ILLUSTRATION DESCRIPTION</span>
          <span *ngIf="state.showmePage && state.showmeType == 'note'" class="gr-display">EDITORS' NOTES</span>
          <span *ngIf="state.showmePage && state.showmeType == 'enlargement'" class="gr-display">ENLARGEMENT</span>
          <span *ngIf="state.showmePage && state.showmeType == 'truesize'" class="gr-display">TRUE SIZE</span>
          <button tooltip="Open/Close Table of Contents" tooltip-placement="bottom" (click)="toggleWorksNav()" type="button" class="collapse-archive" [class.hidden]="state.showmePage" [class.menu-open]="state.worksNavState" [class.menu-closed]="!state.worksNavState" [attr.aria-expanded]="!!state.worksNavState" aria-controls="works-menu">

            <span class="sr-only">Table of Contents</span>
            <span class="icon-bar"></span>
            <span class="icon-bar"></span>
            <span class="icon-bar"></span>
          </button>
          <!-- Layout anchor, draws nothing. The lightbox, an absolutely placed box
               with its own top, used to follow the floated button here; Chrome then
               places the button (and the GALLERY MODE label) on the first line. With
               nothing of the kind after the float, both drop by the work title's
               15px top margin (measured: button at y 23 instead of 8, banner 57px
               instead of 52px). This empty box keeps the layout exactly as it was. -->
          <span aria-hidden="true" style="position:absolute; top:0; left:0; width:0; height:0; overflow:hidden"></span>

          <app-work-title *ngIf="state.showWorkTitle"></app-work-title>
        </div>
      </div>
      <!-- The works menu comes first in the DOM (it came after G/R/? and the
           search box), so that Tab from the Table of Contents button reaches
           its headings next (DAO 3A). At 768px and wider G/R/? and the search
           form are absolutely placed and do not move; below 768px they now sit
           under the menu bar (decision D4, allowed by the site's owner).
           Landmarks: this <nav> also holds G/R/? and the search form, so it is
           not a landmark of its own (role="none"; they belong to the banner's
           "Site" navigation); the works menu is the "Table of Contents"
           navigation while it is open (closed, it is hidden, D5). -->

      <nav class="navbar navbar-default" role="none" [class.hidden]="state.showmePage">
        <div class="container-fluid">
          <app-nav-menu [attr.role]="state.worksNavState ? 'navigation' : null" [attr.aria-label]="state.worksNavState ? 'Table of Contents' : null"></app-nav-menu>
          <app-view-sub-menu [class.hidden]="state.showmePage"></app-view-sub-menu>
          <app-search-box></app-search-box>
        </div>
      </nav>

      <app-dpi *ngIf="showDpi"></app-dpi>
    </nav>
  `
})
export class BlakeMenuComponent implements OnInit, OnDestroy {
  state: ApplicationState;
  cartCount = 0;

  private destroy$ = new Subject<void>();
  private announcer = inject(AnnouncerService);
  private host = inject(ElementRef) as ElementRef<HTMLElement>;

  constructor(
    private appState: ApplicationStateService,
    private cartStorage: CartStorageService,
    private lightbox: LightboxService
  ) {
    this.state = this.appState.getCurrentState();
  }

  /** The 100/300 DPI switch belongs to pages that show an object at full size. */
  get showDpi(): boolean {
    const { help, showmeType } = this.state;
    return !['exhibit', 'preview', 'home', 'work', 'static', 'search'].includes(help)
      && !['text', 'desc', 'note', 'enlargement'].includes(showmeType);
  }

  ngOnInit(): void {
    this.appState.uiState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => (this.state = state));

    this.cartStorage.cartItems$
      .pipe(takeUntil(this.destroy$))
      .subscribe(items => (this.cartCount = items.length));

    // Read the lightbox's contents from storage; the count arrives through cartItems$.
    this.lightbox.listCartItems().subscribe();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggleWorksNav(): void {
    this.appState.setWorksNavState(!this.appState.getCurrentState().worksNavState);
  }

  /**
   * The open Table of Contents from the keyboard (DAO 1A, 3A; WCAG 2.4.3):
   * - Tab from its button goes to the first menu heading, and Shift+Tab from that heading back to the button. On
   *   a copy page the two links of the work title come between them in the DOM; the menu is drawn under the
   *   button and the title is not part of it. While the menu is open Tab passes the title links by; with the
   *   menu closed (Escape) Tab goes from the button to the title links, as before.
   * - Escape on the button or in the menu (below 768px also on G/R/? and the search form, which are drawn in the
   *   open panel there) closes it and leaves focus on the button. An open sub-menu is closed
   *   first by its own Escape (DropdownDirective); the next Escape closes the Table of Contents.
   * Keys only: nothing changes for a mouse.
   */
  onBannerKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey || !this.state.worksNavState || this.state.showmePage) {
      return;
    }
    const root = this.host.nativeElement;
    const button = root.querySelector<HTMLElement>('button.collapse-archive');
    const menu = root.querySelector<HTMLElement>('app-nav-menu');
    const target = event.target as HTMLElement | null;
    if (!button || !menu || !target) {
      return;
    }
    if (event.key === 'Tab') {
      const items = focusableIn(menu);
      if (!items.length) {
        return;
      }
      if (!event.shiftKey && target === button) {
        event.preventDefault();
        items[0].focus();
      } else if (event.shiftKey && target === items[0]) {
        event.preventDefault();
        button.focus();
      }
    } else if (event.key === 'Escape' || event.key === 'Esc') {
      if ((target !== button && !menu.contains(target) && !this.inSmallScreenPanel(target)) || menu.querySelector('[dropdown].open')) {
        return;
      }
      event.preventDefault();
      this.appState.setWorksNavState(false);
      if (document.activeElement !== button) {
        button.focus();
      }
    }
  }

  /**
   * Below 768px the G/R/? buttons and the search form are drawn inside the open Table of Contents panel and
   * fade out with it (styles.css, a11y.css: nav.navbar.menu-closed form.navbar-form). There Escape on them closes
   * the panel too, and focus goes to the button (the control it was on is hidden). From 768px they stand apart
   * from the menu and Escape on them leaves it open, as before. Keyboard focus only: after a mouse click into the
   * search field (or on G/R/?), Escape does here what it did on the old site.
   */
  private inSmallScreenPanel(target: HTMLElement): boolean {
    // Focus put there by a mouse, touch or pen press (data-a11y-pointer-focus): Escape leaves the panel open and
    // focus where it is, as on the old site (closing it would move focus to the button and draw the ring).
    if (target.hasAttribute(POINTER_FOCUS_ATTR)) {
      return false;
    }
    const form = target.closest('nav.navbar-fixed-top > nav.navbar form.navbar-form');
    return !!form && this.host.nativeElement.contains(form)
      && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches;
  }

  clearCart(): void {
    this.lightbox.clearCart().subscribe(() => {
      this.lightbox.listCartItems().subscribe();
      // Screen readers hear that it worked (the count beside it changes silently).
      this.announcer.announce('Lightbox cleared');
    });
  }
}
