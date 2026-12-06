import { Component, HostListener, NgZone, OnDestroy, OnInit, Optional } from '@angular/core';
import { Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from './services/application-state.service';
import { WindowSizeService } from './services/window-size.service';
import { CommonModule } from '@angular/common';
import { NavigationEnd, NavigationStart, Router, RouterOutlet, RouterModule } from '@angular/router';

// Import all components that might be used in templates
import { BlakeMenuComponent } from './components/blake-menu.component';
import { SearchBoxComponent } from './components/search-box.component';
import { HandprintBlockComponent } from './components/handprint-block.component';
import { TextTranscriptionComponent } from './components/text-transcription.component';

// Import directives
import { ScrollToTopDirective } from './directives/scroll-to-top.directive';
import { AutoWidthDirective } from './directives/auto-width.directive';
import { TwitterShareDirective } from './directives/twitter-share.directive';
import { AffixDirective } from './directives/affix.directive';
import { ParallaxDirective } from './directives/parallax.directive';
import { ScrollToElementDirective } from './directives/scroll-to-element.directive';
import { AutoHeightDirective } from './directives/auto-height.directive';
import { LeftOnBroadcastDirective } from './directives/left-on-broadcast.directive';
import { ToTopOnBroadcastDirective } from './directives/to-top-on-broadcast.directive';
import { MagnifyImageDirective } from './directives/magnify-image.directive';
import { ShowMeDirective } from './directives/show-me.directive';
import { ToTopButtonDirective } from './directives/to-top-button.directive';
import { OvpImageDirective } from './directives/ovp-image.directive';
import { RouteFocusService } from './a11y/route-focus.service';
import { PageTitleService } from './a11y/page-title.service';
import { makeFocusTarget } from './a11y/focusable';
import { installInputModality, lastInputWasPointer } from './a11y/input-modality';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterModule,
    BlakeMenuComponent,
    SearchBoxComponent,
    HandprintBlockComponent,
    TextTranscriptionComponent,
    ScrollToTopDirective,
    AutoWidthDirective,
    TwitterShareDirective,
    AffixDirective,
    ParallaxDirective,
    ScrollToElementDirective,
    AutoHeightDirective,
    LeftOnBroadcastDirective,
    ToTopOnBroadcastDirective,
    MagnifyImageDirective,
    ShowMeDirective,
    ToTopButtonDirective,
    OvpImageDirective
  ],
  // The page shell of the AngularJS main.html: banner, the place of the
  // loading bar (LoadingBarService adds it there), the current view, the
  // back-to-top button, then the footer. The stylesheet positions each view
  // under the fixed banner itself, so there is no wrapper or offset here.
  // Accessibility (WCAG 2.4.1, 1.3.1): a "Skip to main content" link first,
  // shown only while it has keyboard focus (.sr-only-focusable, placed by
  // css/a11y.css), and the page itself in <main id="main-content">, which
  // takes focus on a new page (RouteFocusService). No stylesheet selects main
  // or depends on the parent of the page component, and main has no box of
  // its own (no margin, padding or border), so nothing moves.
  template: `
      <a class="sr-only sr-only-focusable a11y-skip-link" href="#main-content" (click)="skipToMain($event)">Skip to main content</a>
      <ng-container *ngIf="!bareShell; else bare">
      <app-blake-menu></app-blake-menu>

      <div class="loading-bar-container"></div>
      <main id="main-content" class="a11y-focus-target"><router-outlet></router-outlet></main>
      <span class="back-top" scroll-to-top to-top-button>Back to top</span>

      <!-- Footer -->
      <div class="container" [class.hidden]="showmePage">
        <footer>
          <br>
          <div class="row">
            <div class="span12 text-center" style="margin-left:5px;">
              <ul class="list-unstyled list-inline" id="external-links">
                <li class="hidden-xs">|</li>
                <li><a href="https://blake-frontend-grantg.apps.cloudapps.unc.edu/" target="_blank">BIBLIOGRAPHY</a></li>
                <li class="hidden-xs">|</li>
                <li><a href="https://blog.blakearchive.org" target="_blank">BLOG</a></li>
                <li class="hidden-xs">|</li>
                <li><span style="color:rgba(233,188,71,1)">BLAKE / AN ILLUSTRATED QUARTERLY: </span><a href="https://blake.lib.rochester.edu/blakeojs/index.php/blake" target="_blank">Current</a><span style="color:rgba(233,188,71,1)">;</span> <a href="https://bq.blakearchive.org" target="_blank">Issue Archive</a></li>
                <li class="hidden-xs">|</li>
                <li><a href="https://erdman.blakearchive.org" target="_blank"><span class="hidden-xs hidden-sm">THE COMPLETE POETRY AND PROSE OF WILLIAM BLAKE, ED. </span>ERDMAN</a></li>
                <li class="hidden-xs">|</li>
              </ul>
            </div>
          </div>
          
          <br>
          
          <div class="row">
            <div class="span12 text-center">
              <ul class="nav nav-pills">
                <li><a href="/staticpage/update">What's New?</a></li>
                <li><a href="/staticpage/biography">About Blake</a></li>
                <li><a href="/staticpage/resources?p=collectionlists">Collection Lists</a></li>
                <li><a href="/staticpage/archiveataglance">About the Archive</a></li>
                <li><a href="/staticpage/permissionsNEW">Copyright and Permissions</a></li>
                <li><a href="/staticpage/comment">Contact the Archive</a></li>
                <li><a href="/staticpage/relatedsites">Related Sites</a></li>
              </ul>
            </div>
          </div>
          
          <hr>
          
          <div class="row">
            <div class="col-sm-12 col-md-7 subscribe">
              <form class="form-inline" role="form" action="https://bbb0ebf6.sibforms.com/serve/MUIFAGdL_mCUq8QGExoy3qb0czZUQYfrQP2BKbyPiZUDOofUUjRwc7l0HyfoKQj-8mgeo607VTAH_OSgGyaZLlEfjbSiNb_UVlIFD43cU1WoY-3ZyyTe63oN_ysJxfBaiiIsWD3ldi1hUfeVyfvn5qjaHSARfGuBjEHPvBa_wbitZ3UgNs0ty5VxmfeeOFt031UBY9JyoeR2IsOdYQ==" method="POST">
                <div class="form-group">
                  <div class="input-group">
                    <label class="sr-only" for="inputEmail">Subscribe</label>
                    <input type="email" class="form-control" id="inputEmail" name="EMAIL" placeholder="Enter email address." required>
                    <input type="hidden" name="locale" value="en" autocomplete="off">
                    <input type="hidden" name="email_address_check" value="" autocomplete="off">
                  </div>
                </div>
                <button type="submit" class="btn btn-default">Subscribe</button><p style="color:rgba(233,188,71,1)"> to The William Blake Archive Newsletter.</p>
              </form>
            </div>
            
            <div class="col-sm-12 col-md-5 copyright" style="text-align: right">
              <p>© Copyright 2027, The William Blake Archive<br></p>
              <p><a href="https://www.instagram.com/williamblakearchive" target="_blank" style="font-size:14px;color:rgb(98, 98, 98)"><img src="images/instagram.png" alt="" style="width:30px"> Follow us on Instagram</a></p>
            </div>
          </div>
        </footer>
      </div>
      </ng-container>

      <!-- The lightbox and cropper windows: the page alone (AngularJS html/lightbox.html) -->
      <ng-template #bare>
        <div class="container-fluid" style="padding:0px;margin:0px;"><main id="main-content" class="a11y-focus-target"><router-outlet></router-outlet></main></div>
      </ng-template>
  `
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'Blake Archive';
  showmePage = false; // "Show me" pop-up windows have no footer
  // The lightbox and its cropper open in windows of their own, which have no banner and no footer
  bareShell = AppComponent.isBareShell(window.location.pathname);

  /** The routes that had reloadOnSearch: false in the AngularJS route table. */
  private static keepsPageOnSearch(path: string): boolean {
    return /^\/(staticpage|copy|exhibit|preview|new-window|lightbox|cropper)(\/|$)/.test(path);
  }

  private static isBareShell(path: string): boolean {
    return /^\/(lightbox|cropper)(\/|$)/.test(path);
  }

  /**
   * AngularJS $anchorScroll: to the element with that id, else the first one
   * with that name; to the top for no #name; nowhere if there is no such
   * element.
   */
  private static scrollToHash(hash: string): void {
    let name = hash;
    try {
      name = decodeURIComponent(hash);
    } catch (error) {}
    if (!name) {
      window.scrollTo(0, 0);
      return;
    }
    (document.getElementById(name) || document.getElementsByName(name)[0])?.scrollIntoView();
  }

  private destroy$ = new Subject<void>();
  private lastPath: string | null = null;
  private lastUrl: string | null = null;
  private lastHash = '';

  constructor(
    private appState: ApplicationStateService,
    private router: Router,
    private windowSize: WindowSizeService,
    private zone: NgZone,
    @Optional() private routeFocus?: RouteFocusService,
    @Optional() private pageTitle?: PageTitleService
  ) {}

  /**
   * The skip link: focus the start of the page's content, without changing
   * the address and without scrolling (scrolling <main> into view moved the
   * page 50px under the fixed banner; the next Tab scrolls to what it reaches).
   */
  skipToMain(event: Event): void {
    event.preventDefault();
    this.routeFocus?.focusMain({ preventScroll: true });
  }

  ngOnInit(): void {
    // Which input (key or pointer press) the visitor used: watched from the
    // start, so that the first navigation of the page is judged right.
    installInputModality();
    this.appState.uiState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => (this.showmePage = state.showmePage));

    // A new page starts at its top (ng-view autoscroll in the AngularJS app).
    // A change of query keeps the place on the pages whose AngularJS route had
    // reloadOnSearch: false (a copy page moving between objects); on the others
    // (home, work, search) ngRoute built the page again, so a new search, for
    // one, starts at the top. After Back or Forward the browser put the page
    // back where it had been (as far as the page was already long enough),
    // after ng-view had scrolled to the top, so there the browser's place
    // stands.
    // A move to another copy by the page itself (reading view, Compare:
    // BlakeDataService.changeCopy) changed the address with AngularJS
    // $location.path(path, false), which did not build the page again, so it
    // kept its place too.
    let fromHistory = false;
    let samePage = false;
    this.router.events
      .pipe(
        filter((event): event is NavigationStart | NavigationEnd => event instanceof NavigationStart || event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe(event => {
        if (event instanceof NavigationStart) {
          fromHistory = event.navigationTrigger === 'popstate';
          samePage = !fromHistory && this.router.getCurrentNavigation()?.extras.state?.['samePage'] === true;
          return;
        }
        // The #name of a place on the page is not part of what page it is.
        const [url, hash = ''] = event.urlAfterRedirects.split('#');
        const path = url.split('?')[0];
        const newPage = this.lastPath !== null && !samePage &&
          (path !== this.lastPath || (url !== this.lastUrl && !AppComponent.keepsPageOnSearch(path)));
        const hashChanged = this.lastPath !== null && url === this.lastUrl && hash !== this.lastHash;
        const first = this.lastPath === null;
        this.lastPath = path;
        this.lastUrl = url;
        this.lastHash = hash;
        this.bareShell = AppComponent.isBareShell(path);
        if (newPage) {
          // Focus to the start of the new page's content: not on Back/Forward
          // and not after a mouse click (RouteFocusService decides).
          this.routeFocus?.pageChanged({ popstate: fromHistory, first: false });
        }
        // The window title (D21), after the focus move above, so that its
        // announcement comes after it (PageTitleService).
        this.pageTitle?.navigated(event.urlAfterRedirects, { first });
        if (newPage && !fromHistory) {
          window.scrollTo(0, 0);
        } else if (hashChanged) {
          // AngularJS $anchorScroll watched the #name of the address: when
          // only that changed (a link to #name, Back or Forward between such
          // places on one page) it scrolled to that element, or to the top
          // when the address no longer had one, whatever the browser had
          // restored.
          AppComponent.scrollToHash(hash);
        }
      });

    this.watchWindowSize();
  }

  /**
   * The AngularJS resize directive on <body>: it measured the room the page
   * has (without the window's scroll bars) and, once shortly after the
   * application had started and again whenever that size had changed and then
   * been still for 300 ms, wrote it into WindowSize and announced it to the
   * whole application ('resize::resize'). The parts that size themselves to
   * the window listen for it with appState.on(). A scroll bar appearing or
   * going counts as a change too.
   */
  private resizeTimer: any;
  private measuredSize = '';
  private emittedSize = '';
  private sizeObserver?: ResizeObserver;

  @HostListener('window:resize')
  onWindowResize(): void {
    const { height, width } = this.windowSize.measure();

    if (height + 'x' + width === this.measuredSize) {
      return;
    }
    this.measuredSize = height + 'x' + width;

    clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(() => {
      // A scroll bar that shows for a moment (switching between Gallery and
      // Reading Mode) can be gone again without the observer hearing of it:
      // the size is read again, and nothing is written or announced if it is
      // back to the one announced last (AngularJS only compared the sizes it saw).
      const now = this.windowSize.measure();
      this.measuredSize = now.height + 'x' + now.width;
      if (this.measuredSize === this.emittedSize) {
        return;
      }
      this.emittedSize = this.measuredSize;
      this.windowSize.height = now.height;
      this.windowSize.width = now.width;
      this.appState.emitEvent('resize::resize', now);
    }, 300);
  }

  private watchWindowSize(): void {
    // The first announcement.
    this.onWindowResize();

    // A scroll bar that appears changes the room for the page without a
    // resize event from the window.
    if (typeof ResizeObserver !== 'undefined') {
      this.sizeObserver = new ResizeObserver(() => this.zone.run(() => this.onWindowResize()));
      this.sizeObserver.observe(document.documentElement);
    }
  }

  /**
   * Ordinary links, wherever they come from (the work descriptions and static
   * pages are HTML written for the AngularJS site), behave as they did there:
   *
   * - a link to a page of the application is followed without reloading it;
   * - <a href=""> does nothing by itself (it only carries a click handler);
   * - <a href="#name"> scrolls to that place on the page and puts the #name in
   *   the address. With <base href="/">
   *   the browser would otherwise take both of these to the home page;
   * - a link with a target or a download, a click with Ctrl, Cmd or Shift, and a link to a file
   *   (/static, /images, /bad ...) or to another site, is left to the browser.
   */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    // As AngularJS $location: Ctrl, Cmd and Shift leave the link to the
    // browser (new tab or window), Alt does not.
    if (event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }

    const anchor = (event.target as Element | null)?.closest?.('a');
    if (!anchor || anchor.hasAttribute('target') || anchor.hasAttribute('download')) {
      return;
    }

    const href = anchor.getAttribute('href');
    if (href === null) {
      return;
    }

    if (href.trim() === '') {
      event.preventDefault();
      return;
    }

    if (href.startsWith('#')) {
      event.preventDefault();
      const name = decodeURIComponent(href.slice(1));
      if (name) {
        // AngularJS kept the address, replaced only its #name ($location.hash)
        // and then scrolled there ($anchorScroll). The address changes first,
        // so that Back returns to where the visitor was before the jump.
        // From the keyboard, focus follows to the target (WCAG 2.4.3), without
        // scrolling again; after a mouse click focus stays where it was, as before.
        const byKeyboard = !lastInputWasPointer();
        const scroll = () => {
          const target = (document.getElementById(name) || document.getElementsByName(name)[0]) as HTMLElement | undefined;
          target?.scrollIntoView();
          if (target && byKeyboard) {
            makeFocusTarget(target);
            target.focus({ preventScroll: true });
          }
        };
        this.router.navigate([], { fragment: name, queryParamsHandling: 'preserve' }).then(scroll, scroll);
      }
      return;
    }

    let url: URL;
    try {
      url = new URL(href, document.baseURI);
    } catch (error) {
      return;
    }

    if (url.origin !== window.location.origin ||
        /^\/(static|images|bad|api|icon)\//.test(url.pathname)) {
      return;
    }

    event.preventDefault();
    this.router.navigateByUrl(url.pathname + url.search + url.hash);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.sizeObserver?.disconnect();
    clearTimeout(this.resizeTimer);
  }
}