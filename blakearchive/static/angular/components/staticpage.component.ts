import { CUSTOM_ELEMENTS_SCHEMA, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, combineLatest, merge, of } from 'rxjs';
import { catchError, distinctUntilChanged, map, shareReplay, switchMap, takeUntil, tap } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { AffixDirective } from '../directives/affix.directive';
import { ScrollToTopDirective, scrollToTop } from '../directives/scroll-to-top.directive';
import { scrollToElement } from '../directives/scroll-to-element.directive';
import { SafeHtmlPipe } from '../pipes/safe-html.pipe';
import { PressableDirective } from '../a11y/pressable.directive';
import { afterRender, makeFocusTarget, preventMouseFocus } from '../a11y/focusable';
import { isKeyboardLikeClick } from '../a11y/input-modality';

/** The page shown before the list of pages has arrived, and for a page that is not in it. */
const EMPTY = 'empty';

/**
 * The sub-page a static page shows: the one named in the address (?p=...),
 * or else the page's first one. A page that is not in the list shows the
 * empty placeholder whatever the address says.
 */
export function chooseSubSelection(meta: any, page: string, p: string | null): string {
  const entry = meta?.[page];
  if (!entry) {
    return EMPTY;
  }
  return p || entry.initial;
}

/**
 * The page name in the one expression the static pages' own HTML uses in
 * ng-click, staticpage.changeContent('name'); null for anything else.
 */
export function changeContentTarget(expression: string | null): string | null {
  const match = /^\s*staticpage\.changeContent\(\s*(['"])([^'"]*)\1\s*\)\s*;?\s*$/.exec(expression || '');
  return match ? match[2] : null;
}

/**
 * The static pages (AngularJS StaticpageController and staticpage.html):
 * /staticpage/:initialPage with an optional ?p=<sub-page>.
 *
 * controllers/staticpage/meta.json lists the pages: each has a title for the
 * banner, the sub-pages of its side menu and the one to open first. The text
 * of a sub-page is the file /static/html/<name>.html, part of the Archive's
 * content, shown as it is written.
 *
 * Those files were written for AngularJS. The features they use, and how each
 * is provided here, since the files are inserted as plain HTML:
 *
 * - ng-click="staticpage.changeContent('name')" (the list of all updates):
 *   opens that sub-page. Handled by onContentClick(). These are paragraphs,
 *   so for the keyboard each gets role "link" and tabindex 0 once the text is
 *   on show (enhanceContent(); the files are not changed, decision D16), and
 *   Enter clicks it (onContentKeydown()); focus then goes to the start of the
 *   new text. A mouse press does not focus them (preventMouseFocus).
 * - scroll-to-top (same list): scrolls back to the top. onContentClick().
 * - scroll-to-element="#id" with offset="n" (tables of contents within a
 *   page): scrolls to that element. onContentClick().
 * - Links to pages of the site (work/..., copy/..., staticpage/...?p=...),
 *   <a href=""> and <a href="#name">: followed by the application's link
 *   handler in app.component.ts, without reloading.
 * - Embedded video (iframe) and inline styles: kept by inserting the file
 *   with the safeHtml pipe.
 */
@Component({
  selector: 'app-staticpage',
  standalone: true,
  imports: [CommonModule, AffixDirective, ScrollToTopDirective, SafeHtmlPipe, PressableDirective],
  // For <ng-include>, the element AngularJS left around the text of a page
  // (with its src attribute, which there held the expression, as written).
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // The page stands where AngularJS had <div ng-view>, a block.
  host: { style: 'display: block' },
  // The white space of the AngularJS template is kept.
  preserveWhitespaces: true,
  template: `
<div class="static-page-wrapper">
    <div class="sidebar-wrapper">
        <ul class="nav nav-sidebar static-page-sidebar" affix offset-top="75" offset-start="-75" offset-bottom="420" min-width="768">
            <li *ngFor="let nav of navigationKeys" [class.active]="subSelection == nav">
                <a (click)="changeContent(nav)" scroll-to-top a11yPressable a11yPressableRole="link" [attr.aria-current]="subSelection == nav ? 'page' : null">{{ navigation[nav] }}</a>
            </li>
        </ul>
    </div>

    <div class="container-fluid main">
        <div class="container" style="margin-top: 50px">
            <div class="row">
                <div id="content" #contentBox (click)="onContentClick($event)" (keydown)="onContentKeydown($event)">
                    <ng-include style="font-size: 17px" src="'/static/html/' + staticpage.subSelection + '.html'" *ngIf="content !== null" [innerHTML]="content | safeHtml"></ng-include>
                </div>
            </div>
        </div><!-- /.container -->
    </div><!-- /.container.main -->
</div>
  `
})
export class StaticpageComponent implements OnInit, OnDestroy {
  /** The page in the address (/staticpage/<page>); null until the list of pages has arrived. */
  page: string | null = null;
  subSelection = EMPTY;
  /** The side menu: sub-page name -> label, in the order of meta.json. */
  navigation: { [name: string]: string } = {};
  navigationKeys: string[] = [];
  /** The HTML of the sub-page on show; null when there is none (nothing loaded yet, or no such file). */
  content: string | null = null;

  private destroy$ = new Subject<void>();
  /** The sub-page select() last showed and the staticPageShown last written (for noteSameSubPage). */
  private shown: { subSelection: string; state: { page: string; p: string | null; title: string; subTitle: string } } | null = null;
  /** True while changeContent() is changing the address. */
  private changingContent = false;

  @ViewChild('contentBox') private contentBox?: ElementRef<HTMLElement>;
  /** Removers of the mouse-press guards on the clickable paragraphs of the text on show. */
  private contentGuards: Array<() => void> = [];
  private cancelEnhance: (() => void) | null = null;
  /** Set when Enter opened another sub-page from the text: focus goes to the new text once it is on show. */
  private focusAfterLoad = false;
  /** Cancels the pending focus of a scroll-to-element target (a new page or sub-page, or leaving, cancels it). */
  private cancelScrollFocusTimer: (() => void) | null = null;

  private cancelScrollFocus(): void {
    this.cancelScrollFocusTimer?.();
    this.cancelScrollFocusTimer = null;
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private http: HttpClient,
    private appState: ApplicationStateService
  ) {}

  ngOnInit(): void {
    // Angular keeps this component when the visitor goes from one static page
    // to another, so the banner state is set on every arrival (the AngularJS
    // controller ran again each time).
    this.route.paramMap
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.appState.updateState({ worksNavState: false, showWorkTitle: 'static', help: 'static' });
      });

    const meta$ = this.http.get<any>('/static/controllers/staticpage/meta.json').pipe(
      catchError(() => of({})),
      shareReplay(1)
    );

    // The page and sub-page follow the address, so links between sub-pages
    // and the browser's Back button show the page they name. (On the
    // AngularJS site only the side menu and a fresh arrival changed what was
    // shown: a link to another sub-page of the page being read, and Back,
    // changed the address and nothing else.)
    //
    // The router announces a change of page and a change of ?p= one after the
    // other, so both are read from the route's snapshot, which by then has
    // the whole new address.
    combineLatest([meta$, merge(this.route.paramMap, this.route.queryParamMap)])
      .pipe(
        map(([meta]) => {
          const snapshot = this.route.snapshot;
          const page = snapshot.paramMap.get('initialPage') || '';
          return { meta, page, subSelection: chooseSubSelection(meta, page, snapshot.queryParamMap.get('p')) };
        }),
        tap(selection => this.noteSameSubPage(selection.page, selection.subSelection)),
        distinctUntilChanged((a, b) => a.page === b.page && a.subSelection === b.subSelection),
        switchMap(selection => {
          const startAtTop = this.select(selection.meta, selection.page, selection.subSelection);
          return this.loadContent(selection.subSelection).pipe(map(content => ({ content, startAtTop })));
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(({ content, startAtTop }) => {
        // What was on show stays until the new text has arrived.
        this.content = content;
        if (startAtTop) {
          window.scrollTo(0, 0);
        }
        this.scheduleEnhance();
      });
  }

  ngOnDestroy(): void {
    this.cancelScrollFocus();
    this.destroy$.next();
    this.destroy$.complete();
    if (this.cancelEnhance) {
      this.cancelEnhance();
      this.cancelEnhance = null;
    }
    this.releaseContentGuards();
  }

  private scheduleEnhance(): void {
    if (this.cancelEnhance) {
      this.cancelEnhance();
    }
    this.cancelEnhance = afterRender(() => {
      this.cancelEnhance = null;
      this.enhanceContent();
    });
  }

  private releaseContentGuards(): void {
    this.contentGuards.forEach(remove => remove());
    this.contentGuards = [];
  }

  /**
   * Once a text is on show: its clickable paragraphs (ng-click with
   * changeContent) become links in the Tab order, and, after Enter on one of
   * them, focus goes to the start of the new text.
   */
  enhanceContent(): void {
    this.releaseContentGuards();
    const box = this.contentBox?.nativeElement;
    if (!box) {
      return;
    }
    box.querySelectorAll('[ng-click]').forEach(el => {
      if (!(el instanceof HTMLElement) || !changeContentTarget(el.getAttribute('ng-click'))) {
        return;
      }
      if (!el.hasAttribute('role')) {
        el.setAttribute('role', 'link');
      }
      if (!el.hasAttribute('tabindex')) {
        el.setAttribute('tabindex', '0');
        this.contentGuards.push(preventMouseFocus(el, () => true, () => '0'));
      }
    });
    if (this.focusAfterLoad) {
      this.focusAfterLoad = false;
      const start = document.getElementById('main-content') || box;
      const target = makeFocusTarget(start);
      try {
        target.focus({ preventScroll: true });
      } catch (error) {
        target.focus();
      }
    }
  }

  /** Enter on a clickable paragraph of the text (see enhanceContent()) clicks it. */
  onContentKeydown(event: KeyboardEvent): void {
    const el = event.target as HTMLElement | null;
    if (event.key !== 'Enter' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.repeat ||
        !el || el.getAttribute('role') !== 'link' || !el.hasAttribute('ng-click')) {
      return;
    }
    const target = changeContentTarget(el.getAttribute('ng-click'));
    if (!target) {
      return;
    }
    event.preventDefault();
    // The paragraph goes with the old text; focus then goes to the new one.
    this.focusAfterLoad = target !== this.subSelection;
    el.click();
  }

  /**
   * Takes up a new page or sub-page: banner title and side menu for a new
   * page, the active entry of the menu. Returns whether the new text should
   * be shown from its top: that is so for a sub-page reached by a link within
   * the text. (The side menu scrolls up by itself, a new page is scrolled up
   * by the application, and Back is left to the browser.)
   */
  private select(meta: any, page: string, subSelection: string): boolean {
    // Another text: a question link's pending focus belonged to the old one.
    this.cancelScrollFocus();
    const samePage = page === this.page;
    const fromChangeContent = this.changingContent;
    this.changingContent = false;

    if (!samePage) {
      const entry = meta?.[page];
      this.page = page;
      this.navigation = entry?.subSections || {};
      this.navigationKeys = Object.keys(this.navigation);
      // A page that is not in the list has no title.
      this.appState.setStaticPageTitle(entry?.title || '');
      // Coming from another static page, its text goes at once.
      if (this.content !== null) {
        this.content = '';
      }
    }
    this.subSelection = subSelection;

    // For the window title (a11y/page-title.ts): the page and sub-page shown
    // for this address, by the names of the banner and the side menu.
    const entry = meta?.[page];
    this.shown = {
      subSelection,
      state: {
        page,
        p: this.route.snapshot.queryParamMap.get('p'),
        title: entry?.title || '',
        subTitle: entry?.subSections?.[subSelection] || ''
      }
    };
    this.appState.updateState({ staticPageShown: this.shown.state });

    return samePage && !fromChangeContent && this.router.getCurrentNavigation()?.trigger === 'imperative';
  }

  /**
   * The address changed its ?p= but names the page and sub-page already shown
   * (no ?p= -> ?p=<the first sub-page>, after a click on the side menu's entry
   * being read, or Back from there): nothing is shown anew, but the window
   * title (a11y/page-title.ts) takes its words only from a staticPageShown
   * whose ?p= is the address's, so it is told that this ?p= shows it too.
   */
  private noteSameSubPage(page: string, subSelection: string): void {
    const shown = this.shown;
    if (!shown || shown.state.page !== page || shown.subSelection !== subSelection) {
      return;
    }
    const p = this.route.snapshot.queryParamMap.get('p');
    if ((shown.state.p || null) !== (p || null)) {
      this.shown = { subSelection, state: { ...shown.state, p } };
      this.appState.updateState({ staticPageShown: this.shown.state });
    }
  }

  /** Side menu, and ng-click in the pages' own HTML: show another sub-page and put it in the address. */
  changeContent(page: string): void {
    this.subSelection = page;
    this.changingContent = true;
    const done = () => { this.changingContent = false; };
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { p: page },
      queryParamsHandling: 'merge'
    }).then(done, done);
  }

  /**
   * Clicks inside the text of a page, for the AngularJS attributes its HTML
   * carries (see the list at the top of this file).
   */
  onContentClick(event: MouseEvent): void {
    const content = event.currentTarget as Element;
    const closest = (attribute: string): Element | null => {
      const found = (event.target as Element | null)?.closest?.(`[${attribute}]`) || null;
      return found && content.contains(found) ? found : null;
    };

    const clickable = closest('ng-click');
    const target = clickable && changeContentTarget(clickable.getAttribute('ng-click'));
    if (target) {
      // A screen reader's click (or Enter, see onContentKeydown): the paragraph
      // goes with the old text, so focus goes to the new one. Not after a
      // mouse click, as on the AngularJS site.
      if (isKeyboardLikeClick(event) && target !== this.subSelection) {
        this.focusAfterLoad = true;
      }
      this.changeContent(target);
    }

    if (closest('scroll-to-top')) {
      scrollToTop();
    }

    const scroller = closest('scroll-to-element');
    if (scroller) {
      scrollToElement(scroller, scroller.getAttribute('scroll-to-element'), scroller.getAttribute('offset'));
      // Followed from the keyboard or a screen reader (isKeyboardLikeClick), focus goes to the
      // part scrolled to, so that the next Tab goes on from there and a screen
      // reader reads it. Not after a mouse click, as on the AngularJS site.
      if (isKeyboardLikeClick(event)) {
        this.cancelScrollFocus();
        this.cancelScrollFocusTimer = StaticpageComponent.focusScrollTarget(scroller.getAttribute('scroll-to-element'));
      }
    }
  }

  /**
   * Focuses the element a scroll-to-element selector names, when the scroll
   * starts (300 ms after the click, when scrollToElement looks it up too),
   * without scrolling (the slow scroll does that). An element that does not
   * take focus gets tabindex -1 while it has focus and no ring (makeFocusTarget).
   */
  static focusScrollTarget(selector: string | null): () => void {
    if (!selector) {
      return () => {};
    }
    const timer = setTimeout(() => {
      // As scrollToElement: "#1757" (ids that start with a digit) by id.
      const id = /^#([\w-]+)$/.exec(selector);
      let target: Element | null = null;
      try {
        target = id ? document.getElementById(id[1]) : document.querySelector(selector);
      } catch (error) {
        target = null;
      }
      if (target instanceof HTMLElement) {
        const el = makeFocusTarget(target);
        try {
          el.focus({ preventScroll: true });
        } catch (error) {
          el.focus();
        }
      }
    }, 300);
    return () => clearTimeout(timer);
  }

  /**
   * The text of a sub-page, or null when there is no such file. Names are
   * those of files in /static/html, so anything that could point the request
   * elsewhere is refused.
   */
  private loadContent(subSelection: string): Observable<string | null> {
    if (!/^[\w.-]+$/.test(subSelection)) {
      return of(null);
    }
    return this.http.get(`/static/html/${subSelection}.html`, { responseType: 'text' }).pipe(
      catchError(() => of(null))
    );
  }
}
