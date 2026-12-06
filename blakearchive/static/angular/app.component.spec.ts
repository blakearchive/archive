import { NgZone } from '@angular/core';
import { NavigationEnd, NavigationStart } from '@angular/router';
import { BehaviorSubject, Subject } from 'rxjs';
import { AppComponent } from './app.component';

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
