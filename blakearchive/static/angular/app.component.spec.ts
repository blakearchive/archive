import { CUSTOM_ELEMENTS_SCHEMA, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, NavigationStart, RouterOutlet, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject } from 'rxjs';
import { AppComponent } from './app.component';
import { ApplicationStateService } from './services/application-state.service';
import { WindowSizeService } from './services/window-size.service';
import { resetInputModalityForTests, simulateInputForTests } from './a11y/input-modality';
import { PageTitleService } from './a11y/page-title.service';

/**
 * Where the page is scrolled after a change of address (AngularJS ng-view
 * autoscroll and $anchorScroll), with a stand-in router.
 */
describe('AppComponent scrolling on a change of address', () => {
  let events: Subject<any>;
  let navigationState: any;
  let app: AppComponent;
  let scrollTo: jest.SpyInstance;
  let scrollIntoView: jest.Mock;
  let id = 0;

  function go(url: string, trigger: 'imperative' | 'popstate' = 'imperative', state?: any): void {
    id++;
    navigationState = state;
    events.next(new NavigationStart(id, url, trigger));
    events.next(new NavigationEnd(id, url, url));
  }

  beforeEach(() => {
    jest.useFakeTimers();
    events = new Subject();
    navigationState = undefined;
    const router: any = { events, getCurrentNavigation: () => ({ extras: { state: navigationState } }) };
    const appState: any = { uiState$: new BehaviorSubject({ showmePage: false }), emitEvent: jest.fn() };
    const windowSize: any = { measure: () => ({ height: 900, width: 1400 }) };
    const zone: any = { run: (fn: () => void) => fn() } as NgZone;
    app = new AppComponent(appState, router, windowSize, zone);
    app.ngOnInit();
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    scrollIntoView = jest.fn();
    (Element.prototype as any).scrollIntoView = scrollIntoView;
    document.body.innerHTML = '<div id="art"></div>';
    go('/staticpage/relatedsites');
    scrollTo.mockClear();
  });

  afterEach(() => {
    app.ngOnDestroy();
    scrollTo.mockRestore();
    jest.useRealTimers();
  });

  it('starts a new page at the top, but leaves Back and Forward to the browser', () => {
    go('/work/thel');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockClear();
    go('/staticpage/relatedsites', 'popstate');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('keeps the place for a new query on a copy page and for a move to another copy by the page itself', () => {
    go('/copy/thel.b?descId=thel.b.illbk.01');
    scrollTo.mockClear();
    go('/copy/thel.b?descId=thel.b.illbk.02');
    go('/copy/thel.a?descId=thel.a.illbk.02', 'imperative', { samePage: true });
    expect(scrollTo).not.toHaveBeenCalled();
    go('/copy/thel.b?descId=thel.b.illbk.01');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('starts at the top for a new query on the pages AngularJS built again (work)', () => {
    go('/work/thel?x=1');
    scrollTo.mockClear();
    go('/work/thel?x=2');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('scrolls to the #name when only it changes, also after Back and Forward, and to the top when it is gone', () => {
    go('/staticpage/relatedsites#art');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    go('/staticpage/relatedsites', 'popstate');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    go('/staticpage/relatedsites#art', 'popstate');
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    go('/staticpage/relatedsites#nosuch');
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });
});

describe('AppComponent accessibility: skip link, main landmark, focus on a new page', () => {
  let events: Subject<any>;
  let app: AppComponent;
  let routeFocus: { pageChanged: jest.Mock; focusMain: jest.Mock };
  let id = 100;

  function go(url: string, trigger: 'imperative' | 'popstate' = 'imperative'): void {
    id++;
    events.next(new NavigationStart(id, url, trigger));
    events.next(new NavigationEnd(id, url, url));
  }

  beforeEach(() => {
    jest.useFakeTimers();
    events = new Subject();
    const router: any = { events, getCurrentNavigation: () => ({ extras: {} }), navigate: jest.fn(() => Promise.resolve(true)) };
    const appState: any = { uiState$: new BehaviorSubject({ showmePage: false }), emitEvent: jest.fn() };
    const windowSize: any = { measure: () => ({ height: 900, width: 1400 }) };
    const zone: any = { run: (fn: () => void) => fn() } as NgZone;
    routeFocus = { pageChanged: jest.fn(), focusMain: jest.fn() };
    app = new AppComponent(appState, router, windowSize, zone, routeFocus as any);
    app.ngOnInit();
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    app.ngOnDestroy();
    (window.scrollTo as any).mockRestore?.();
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('tells RouteFocusService about each new page (not the first load), with Back/Forward flagged', () => {
    go('/work/thel');
    expect(routeFocus.pageChanged).not.toHaveBeenCalled();
    go('/copy/thel.b');
    expect(routeFocus.pageChanged.mock.calls.pop()).toEqual([{ popstate: false, first: false }]);
    go('/work/thel', 'popstate');
    expect(routeFocus.pageChanged.mock.calls.pop()).toEqual([{ popstate: true, first: false }]);
    routeFocus.pageChanged.mockClear();
    // Another object of the same copy is not a new page.
    go('/copy/thel.b?descId=1');
    go('/copy/thel.b?descId=2');
    expect(routeFocus.pageChanged).toHaveBeenCalledTimes(1);
  });

  it('tells PageTitleService about every navigation (the first one flagged), after RouteFocusService', () => {
    app.ngOnDestroy();
    const order: string[] = [];
    const pageTitle = { navigated: jest.fn((url: string, info: { first: boolean }) => order.push('title ' + url + (info.first ? ' (first)' : ''))) };
    routeFocus.pageChanged.mockImplementation(() => order.push('focus'));
    const router: any = { events, getCurrentNavigation: () => ({ extras: {} }), navigate: jest.fn(() => Promise.resolve(true)) };
    const appState: any = { uiState$: new BehaviorSubject({ showmePage: false }), emitEvent: jest.fn() };
    const zone: any = { run: (fn: () => void) => fn() } as NgZone;
    app = new AppComponent(appState, router, { measure: () => ({ height: 900, width: 1400 }) } as any, zone, routeFocus as any, pageTitle as any);
    app.ngOnInit();
    go('/work/thel');
    go('/copy/thel.b');
    go('/copy/thel.b?descId=2');
    expect(pageTitle.navigated.mock.calls).toEqual([
      ['/work/thel', { first: true }],
      ['/copy/thel.b', { first: false }],
      ['/copy/thel.b?descId=2', { first: false }]
    ]);
    expect(order).toEqual(['title /work/thel (first)', 'focus', 'title /copy/thel.b', 'title /copy/thel.b?descId=2']);
  });

  it('the skip link focuses <main> without changing the address', () => {
    const event = new MouseEvent('click', { cancelable: true });
    app.skipToMain(event);
    expect(event.defaultPrevented).toBe(true);
    expect(routeFocus.focusMain).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('a #name link followed from the keyboard moves focus to its target; after a mouse click it does not', async () => {
    resetInputModalityForTests();
    (Element.prototype as any).scrollIntoView = jest.fn();
    document.body.innerHTML = '<a href="#q1" id="link">Q1</a><h3 id="q1">Answer</h3>';
    const link = document.getElementById('link') as HTMLElement;
    link.focus();
    simulateInputForTests('pointer', link);
    const click = (target: Element) => {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
      Object.defineProperty(event, 'target', { value: target });
      app.onDocumentClick(event);
    };
    click(link);
    await Promise.resolve();
    await Promise.resolve();
    expect(document.activeElement).toBe(link);
    simulateInputForTests('key');
    click(link);
    await Promise.resolve();
    await Promise.resolve();
    const answer = document.getElementById('q1') as HTMLElement;
    expect(document.activeElement).toBe(answer);
    expect(answer.getAttribute('tabindex')).toBe('-1');
  });
});

describe('AppComponent template: skip link and <main>', () => {
  it('puts the skip link first and the routed page inside <main id="main-content">', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ApplicationStateService, useValue: { uiState$: new BehaviorSubject({ showmePage: false }), emitEvent: jest.fn() } },
        { provide: WindowSizeService, useValue: { measure: () => ({ height: 900, width: 1400 }) } },
        { provide: PageTitleService, useValue: { navigated: jest.fn() } }
      ]
    });
    TestBed.overrideComponent(AppComponent, { set: { imports: [CommonModule, RouterOutlet], schemas: [CUSTOM_ELEMENTS_SCHEMA] } });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const first = el.firstElementChild as HTMLElement;
    expect(first.tagName).toBe('A');
    expect(first.getAttribute('href')).toBe('#main-content');
    expect(first.className).toBe('sr-only sr-only-focusable a11y-skip-link');
    expect(first.textContent).toBe('Skip to main content');
    const main = el.querySelector('main#main-content') as HTMLElement;
    // Focusable only while focused by script (makeFocusTarget): a mouse click inside must not focus it.
    expect(main.hasAttribute('tabindex')).toBe(false);
    expect(main.classList.contains('a11y-focus-target')).toBe(true);
    expect(main.querySelector('router-outlet')).not.toBeNull();
    expect(el.querySelector('app-blake-menu')!.closest('main')).toBeNull();
    expect(el.querySelector('footer')!.closest('main')).toBeNull();
    expect((el.querySelector('#external-links') as HTMLElement).closest('main')).toBeNull();
    expect(el.querySelector('img[src="images/instagram.png"]')!.getAttribute('alt')).toBe('');
    fixture.destroy();
  });
});
