import { NavigationEnd } from '@angular/router';
import { Subject, of } from 'rxjs';
import { ViewSubMenuComponent } from './view-sub-menu.component';

describe('ViewSubMenuComponent', () => {
  const create = (state: any, url = '/copy/songsie.b?descId=songsie.b.illbk.03') => {
    const current: any = { persistentMode: 'gallery', view: { mode: 'object', scope: 'image' }, ...state };
    const appState: any = {
      getCurrentState: () => current,
      updateState: jest.fn((patch: any) => Object.assign(current, patch)),
      setViewMode: jest.fn(), setViewScope: jest.fn(),
      setPersistentMode: jest.fn((mode: string) => (current.persistentMode = mode)),
      emitEvent: jest.fn(),
      uiState$: of(current)
    };
    const router: any = { url, events: new Subject<any>(), parseUrl: (u: string) => ({ queryParams: Object.fromEntries(new URLSearchParams(u.split('?')[1] || '')) }) };
    const modal: any = { open: jest.fn() };
    const cof: any = { resetComparisonObjects: jest.fn() };
    const component = new ViewSubMenuComponent(appState, cof, modal, router);
    return { component, appState, current, modal, cof, router };
  };

  it('opens Reading Mode at the object in the address', () => {
    const { component, appState, current } = create({});

    component.changeView('read', 'both');

    expect(appState.emitEvent).toHaveBeenCalledWith('viewSubMenu::readingMode', { target: '#songsie-b-illbk-03' });
    expect(current.persistentMode).toBe('reading');
  });

  it('opens Reading Mode once at the object chosen in Compare, then at the one from "compare with"', () => {
    const { component, appState, current } = create({ descIDFromCompare: 'thel.a.illbk.02', descIdFromReadingCompare: 'thel.b.illbk.05' });

    component.changeView('read', 'both');
    expect(appState.emitEvent.mock.calls.slice(-1)[0]).toEqual(['viewSubMenu::readingMode', { target: '#thel-a-illbk-02' }]);
    expect(current.descIDFromCompare).toBeUndefined();
    expect(current.persistentMode).toBe('reading');

    component.changeView('read', 'both');
    expect(appState.emitEvent.mock.calls.slice(-1)[0]).toEqual(['viewSubMenu::readingMode', { target: '#thel-b-illbk-05' }]);
    expect(current.descIdFromReadingCompare).toBeUndefined();

    // As $routeParams.descId in AngularJS, the object stays the one to open
    // at until the address changes.
    component.changeView('read', 'both');
    expect(appState.emitEvent.mock.calls.slice(-1)[0]).toEqual(['viewSubMenu::readingMode', { target: '#thel-b-illbk-05' }]);
  });

  it('goes back to the object in the address once the address has changed', () => {
    const { component, appState, router } = create({ descIDFromCompare: 'thel.a.illbk.02' });
    component.ngOnInit();

    component.changeView('read', 'both');
    component.changeView('read', 'both');
    expect(appState.emitEvent.mock.calls.slice(-1)[0]).toEqual(['viewSubMenu::readingMode', { target: '#thel-a-illbk-02' }]);

    router.events.next(new NavigationEnd(1, '/copy/songsie.b?descId=songsie.b.illbk.03', '/copy/songsie.b?descId=songsie.b.illbk.03'));
    component.changeView('read', 'both');
    expect(appState.emitEvent.mock.calls.slice(-1)[0]).toEqual(['viewSubMenu::readingMode', { target: '#songsie-b-illbk-03' }]);
    component.ngOnDestroy();
  });

  it('returns to Gallery Mode and clears the comparison', () => {
    const { component, appState, cof } = create({ persistentMode: 'reading' });

    component.changeView('object', 'image');

    expect(appState.setPersistentMode).toHaveBeenCalledWith('gallery');
    expect(cof.resetComparisonObjects).toHaveBeenCalled();
    expect(appState.setViewScope.mock.calls.slice(-1)[0]).toEqual(['image']);
  });

  it('opens the help for the page', () => {
    const cases: [any, string][] = [
      [{ help: 'home' }, '/static/html/help-home.html'],
      [{ help: 'copy' }, '/static/html/help-object.html'],
      [{ help: 'copy', view: { mode: 'compare' } }, '/static/html/help-compare.html'],
      [{ help: 'copy', persistentMode: 'reading' }, '/static/html/help-reading.html'],
      [{ help: 'preview' }, '/static/html/help-preview.html']
    ];
    cases.forEach(([state, url]) => {
      const { component, modal } = create(state);
      component.helpOpen();
      expect(modal.open).toHaveBeenCalledWith(url);
    });
  });
});
