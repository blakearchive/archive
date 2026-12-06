import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { StaticpageComponent, changeContentTarget, chooseSubSelection } from './staticpage.component';
import { ApplicationStateService } from '../services/application-state.service';
import { resetInputModalityForTests } from '../a11y/input-modality';
import { chromeScreenReaderClick } from '../a11y/virtual-press.testing';

describe('static pages', () => {
  const meta = {
    update: { title: "What's New?", initial: 'update', subSections: { update: 'Latest Update', 'all-updates': 'All Updates' } },
    resources: { title: 'Collection Lists', initial: 'collectionlists', subSections: { collectionlists: 'Collection Lists' } }
  };

  describe('chooseSubSelection', () => {
    it('opens the page\'s first sub-page when the address names none', () => {
      expect(chooseSubSelection(meta, 'update', null)).toBe('update');
      expect(chooseSubSelection(meta, 'resources', null)).toBe('collectionlists');
      expect(chooseSubSelection(meta, 'resources', '')).toBe('collectionlists');
    });

    it('opens the sub-page named in the address, also one that is not in the side menu', () => {
      expect(chooseSubSelection(meta, 'update', 'all-updates')).toBe('all-updates');
      expect(chooseSubSelection(meta, 'update', 'update-2016-12-16')).toBe('update-2016-12-16');
    });

    it('shows the empty placeholder for a page that is not in the list', () => {
      expect(chooseSubSelection(meta, 'nosuchpage', null)).toBe('empty');
      expect(chooseSubSelection(meta, 'nosuchpage', 'all-updates')).toBe('empty');
      expect(chooseSubSelection({}, 'update', null)).toBe('empty');
    });
  });

  describe('changeContentTarget', () => {
    it('reads the page out of the expression the static pages use', () => {
      expect(changeContentTarget("staticpage.changeContent('update-2025-02-28')")).toBe('update-2025-02-28');
      expect(changeContentTarget('staticpage.changeContent("update")')).toBe('update');
      expect(changeContentTarget(" staticpage.changeContent( 'update' ); ")).toBe('update');
    });

    it('ignores anything else', () => {
      expect(changeContentTarget('close()')).toBeNull();
      expect(changeContentTarget("staticpage.changeContent('a'); alert(1)")).toBeNull();
      expect(changeContentTarget('')).toBeNull();
      expect(changeContentTarget(null)).toBeNull();
    });
  });
});

describe('StaticpageComponent', () => {
  const meta = {
    update: { title: "What's New?", initial: 'update', subSections: { update: 'Latest Update', 'all-updates': 'All Updates' } },
    comment: { title: 'Contact the Archive', initial: 'comment', subSections: {} }
  };
  const files: { [url: string]: string } = {
    '/static/html/update.html': '<p>latest</p>',
    '/static/html/all-updates.html': '<p>all</p>',
    '/static/html/comment.html': '<p>comment</p>',
    '/static/html/empty.html': '<!-- placeholder -->'
  };

  let params: BehaviorSubject<any>;
  let query: BehaviorSubject<any>;
  let route: any;
  let router: any;
  let http: any;
  let appState: any;
  let component: StaticpageComponent;
  let scrollTo: jest.SpyInstance;

  /** The title last given to the banner. */
  const lastTitle = () => appState.setStaticPageTitle.mock.calls.slice(-1)[0][0];

  /** Changes the address the way the router does: snapshot first, then the query, then the page. */
  const arrive = (page: string, p: string | null, trigger: string | null = 'imperative') => {
    const pageChanged = route.snapshot.paramMap.get('initialPage') !== page;
    const queryChanged = route.snapshot.queryParamMap.get('p') !== p;
    route.snapshot = {
      paramMap: convertToParamMap({ initialPage: page }),
      queryParamMap: convertToParamMap(p ? { p } : {})
    };
    router.getCurrentNavigation.mockReturnValue(trigger ? { trigger } : null);
    if (queryChanged) { query.next(route.snapshot.queryParamMap); }
    if (pageChanged) { params.next(route.snapshot.paramMap); }
    router.getCurrentNavigation.mockReturnValue(null);
  };

  const create = (page: string, p: string | null) => {
    const snapshot = {
      paramMap: convertToParamMap({ initialPage: page }),
      queryParamMap: convertToParamMap(p ? { p } : {})
    };
    params = new BehaviorSubject(snapshot.paramMap);
    query = new BehaviorSubject(snapshot.queryParamMap);
    route = { paramMap: params, queryParamMap: query, snapshot };
    router = {
      getCurrentNavigation: jest.fn().mockReturnValue(null),
      navigate: jest.fn().mockReturnValue(Promise.resolve(true))
    };
    http = {
      get: jest.fn((url: string) => {
        if (url === '/static/controllers/staticpage/meta.json') { return of(meta); }
        return url in files ? of(files[url]) : throwError(() => new Error('404'));
      })
    };
    appState = { updateState: jest.fn(), setStaticPageTitle: jest.fn() };
    component = new StaticpageComponent(route, router, http, appState);
    component.ngOnInit();
  };

  beforeEach(() => {
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    component.ngOnDestroy();
    scrollTo.mockRestore();
  });

  it('sets the banner, the side menu and the first sub-page of a page', () => {
    create('update', null);

    expect(appState.updateState).toHaveBeenCalledWith({ worksNavState: false, showWorkTitle: 'static', help: 'static' });
    expect(lastTitle()).toBe("What's New?");
    expect(component.navigationKeys).toEqual(['update', 'all-updates']);
    expect(component.subSelection).toBe('update');
    expect(component.content).toBe('<p>latest</p>');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('opens the sub-page named in the address', () => {
    create('update', 'all-updates');

    expect(component.subSelection).toBe('all-updates');
    expect(component.content).toBe('<p>all</p>');
  });

  it('shows the empty placeholder, no menu and no title for an unknown page', () => {
    create('nosuchpage', 'all-updates');

    expect(lastTitle()).toBe('');
    expect(component.navigationKeys).toEqual([]);
    expect(component.content).toBe('<!-- placeholder -->');
  });

  it('shows nothing for a sub-page whose file does not exist', () => {
    create('update', 'update-0805');

    expect(component.subSelection).toBe('update-0805');
    expect(component.content).toBeNull();
  });

  it('does not ask for a sub-page whose name is not a file name', () => {
    create('update', '../../api/x?y=');

    expect(component.content).toBeNull();
    expect(http.get).toHaveBeenCalledTimes(1); // the list of pages only
  });

  it('changeContent puts the sub-page in the address and leaves the scrolling to the side menu', () => {
    create('update', null);

    component.changeContent('all-updates');
    expect(component.subSelection).toBe('all-updates');
    expect(router.navigate).toHaveBeenCalledWith([], { relativeTo: route, queryParams: { p: 'all-updates' }, queryParamsHandling: 'merge' });

    arrive('update', 'all-updates');
    expect(component.content).toBe('<p>all</p>');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('follows a link to another sub-page of the same page and shows it from the top', () => {
    create('update', null);

    arrive('update', 'all-updates');

    expect(component.subSelection).toBe('all-updates');
    expect(component.content).toBe('<p>all</p>');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('follows the Back button without scrolling', () => {
    create('update', 'all-updates');

    arrive('update', null, 'popstate');

    expect(component.subSelection).toBe('update');
    expect(component.content).toBe('<p>latest</p>');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('?p= of the sub-page already shown (side menu entry being read, then Back): nothing shown anew, the window title is told', () => {
    create('update', null);
    const shownCalls = () => appState.updateState.mock.calls.filter((call: any[]) => 'staticPageShown' in call[0]).map((call: any[]) => call[0].staticPageShown);
    const loads = http.get.mock.calls.length;

    arrive('update', 'update');
    arrive('update', null, 'popstate');

    expect(shownCalls()).toEqual([
      { page: 'update', p: null, title: "What's New?", subTitle: 'Latest Update' },
      { page: 'update', p: 'update', title: "What's New?", subTitle: 'Latest Update' },
      { page: 'update', p: null, title: "What's New?", subTitle: 'Latest Update' }
    ]);
    expect(http.get.mock.calls.length).toBe(loads);
    expect(component.subSelection).toBe('update');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('takes up another static page: title, menu and text', () => {
    create('update', 'all-updates');

    arrive('comment', null);

    expect(lastTitle()).toBe('Contact the Archive');
    // The banner state, once per page.
    expect(appState.updateState.mock.calls.filter((call: any[]) => 'showWorkTitle' in call[0]).length).toBe(2);
    // What the window title reads (a11y/page-title.ts): the page and sub-page shown, for this address.
    expect(appState.updateState.mock.calls.filter((call: any[]) => 'staticPageShown' in call[0]).map((call: any[]) => call[0].staticPageShown)).toEqual([
      { page: 'update', p: 'all-updates', title: "What's New?", subTitle: 'All Updates' },
      { page: 'comment', p: null, title: 'Contact the Archive', subTitle: '' }
    ]);
    expect(component.navigationKeys).toEqual([]);
    expect(component.subSelection).toBe('comment');
    expect(component.content).toBe('<p>comment</p>');
    // The half-changed address (old page, new query) is never loaded.
    expect(http.get.mock.calls.map((call: any[]) => call[0])).not.toContain('/static/html/update.html');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('handles the AngularJS attributes in the text of a page', () => {
    create('update', 'all-updates');
    const content = document.createElement('div');
    content.innerHTML = `<p ng-click="staticpage.changeContent('update')" scroll-to-top><a>May 2025</a>: text</p><a href="">plain</a>`;
    const click = (element: Element) =>
      component.onContentClick({ target: element, currentTarget: content } as unknown as MouseEvent);
    const changeContent = jest.spyOn(component, 'changeContent');

    click(content.querySelector('a[href]')!);
    expect(changeContent).not.toHaveBeenCalled();

    click(content.querySelector('p > a')!);
    expect(changeContent).toHaveBeenCalledWith('update');
  });
});

describe('StaticpageComponent for keyboard and screen-reader users', () => {
  const meta = {
    update: { title: "What's New?", initial: 'update', subSections: { update: 'Latest Update', 'all-updates': 'All Updates' } }
  };

  afterEach(() => {
    document.body.innerHTML = '';
    jest.useRealTimers();
  });

  function render(p: string | null = null, html = '<p>text</p>') {
    const snapshot = { paramMap: convertToParamMap({ initialPage: 'update' }), queryParamMap: convertToParamMap(p ? { p } : {}) };
    const route: any = { paramMap: new BehaviorSubject(snapshot.paramMap), queryParamMap: new BehaviorSubject(snapshot.queryParamMap), snapshot };
    const router: any = { getCurrentNavigation: jest.fn().mockReturnValue(null), navigate: jest.fn().mockReturnValue(Promise.resolve(true)) };
    const http: any = {
      get: jest.fn((url: string) => url === '/static/controllers/staticpage/meta.json' ? of(meta) : of(html))
    };
    const appState: any = { updateState: jest.fn(), setStaticPageTitle: jest.fn(), uiState$: new BehaviorSubject({}), on: () => new BehaviorSubject(null) };
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: route },
        { provide: Router, useValue: router },
        { provide: HttpClient, useValue: http },
        { provide: ApplicationStateService, useValue: appState }
      ]
    });
    const fixture = TestBed.createComponent(StaticpageComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    return { fixture, router, el: fixture.nativeElement as HTMLElement };
  }

  it('the side menu entries are Tab stops (links) and the shown one is the current page', () => {
    const { el } = render();
    const links = Array.from(el.querySelectorAll('.static-page-sidebar a')) as HTMLElement[];
    expect(links.map(a => a.textContent!.trim())).toEqual(['Latest Update', 'All Updates']);
    links.forEach(a => {
      expect(a.getAttribute('tabindex')).toBe('0');
      expect(a.getAttribute('role')).toBe('link');
      // No href: the print style (a[href]:after) and the cursor stay as they were.
      expect(a.hasAttribute('href')).toBe(false);
    });
    expect(links[0].getAttribute('aria-current')).toBe('page');
    expect(links[1].hasAttribute('aria-current')).toBe(false);
  });

  it('Enter on a side menu entry shows that sub-page', () => {
    const { el, router } = render();
    const entry = el.querySelectorAll('.static-page-sidebar a')[1] as HTMLElement;
    entry.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(router.navigate.mock.calls[0][1].queryParams).toEqual({ p: 'all-updates' });
  });

  it('a question link followed from the keyboard moves focus to its answer; a mouse click does not', () => {
    jest.useFakeTimers();
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { fixture, el } = render();
    const content = el.querySelector('#content') as HTMLElement;
    content.innerHTML = '<a href="" offset="55" scroll-to-element="#q1" id="ask">Question</a><p>gap</p><h4 id="q1">Answer</h4>';
    const ask = content.querySelector('#ask') as HTMLElement;
    const answer = content.querySelector('#q1') as HTMLElement;

    ask.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    jest.advanceTimersByTime(400);
    expect(document.activeElement).not.toBe(answer);

    ask.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
    jest.advanceTimersByTime(400);
    expect(document.activeElement).toBe(answer);
    expect(answer.getAttribute('tabindex')).toBe('-1');
    expect(answer.classList.contains('a11y-focus-target')).toBe(true);
    fixture.destroy();
  });

  it('a question link followed from the keyboard, then the page left within 300 ms: focus is not moved', () => {
    jest.useFakeTimers();
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { fixture, el } = render();
    const content = el.querySelector('#content') as HTMLElement;
    content.innerHTML = '<a href="" offset="55" scroll-to-element="#q9" id="ask">Question</a>';
    const ask = content.querySelector('#ask') as HTMLElement;
    // An element with the same id on whatever page comes next.
    const elsewhere = document.createElement('h4');
    elsewhere.id = 'q9';
    document.body.appendChild(elsewhere);
    ask.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
    fixture.destroy();
    jest.advanceTimersByTime(400);
    expect(document.activeElement).not.toBe(elsewhere);
    expect(elsewhere.hasAttribute('tabindex')).toBe(false);
    elsewhere.remove();
  });

  it('a question link followed by a screen reader (Chrome: click detail 1) moves focus to its answer', () => {
    jest.useFakeTimers();
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    resetInputModalityForTests();
    const { fixture, el } = render();
    const content = el.querySelector('#content') as HTMLElement;
    content.innerHTML = '<a href="" offset="55" scroll-to-element="#q1" id="ask">Question</a><p>gap</p><h4 id="q1">Answer</h4>';
    const ask = content.querySelector('#ask') as HTMLElement;
    const answer = content.querySelector('#q1') as HTMLElement;
    chromeScreenReaderClick(ask);
    jest.advanceTimersByTime(400);
    expect(document.activeElement).toBe(answer);
    resetInputModalityForTests();
    fixture.destroy();
  });

  it('the clickable paragraphs of All Updates become links that Enter follows; a mouse press does not focus them', () => {
    jest.useFakeTimers();
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const html =
      '<p ng-click="staticpage.changeContent(\'update\')" scroll-to-top><a>November 2026</a>: Etchings</p>' +
      '<p ng-click="somethingElse()">other</p><p>plain</p>';
    const { fixture, el, router } = render('all-updates', html);
    jest.advanceTimersByTime(200);
    const [entry, other, plain] = Array.from(el.querySelectorAll('#content p')) as HTMLElement[];
    expect(entry.getAttribute('role')).toBe('link');
    expect(entry.getAttribute('tabindex')).toBe('0');
    expect(other.hasAttribute('role')).toBe(false);
    expect(other.hasAttribute('tabindex')).toBe(false);
    expect(plain.hasAttribute('tabindex')).toBe(false);

    // A mouse press: the tabindex is off while the browser decides on focus.
    entry.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(entry.hasAttribute('tabindex')).toBe(false);
    jest.advanceTimersByTime(1);
    expect(entry.getAttribute('tabindex')).toBe('0');

    entry.focus();
    entry.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(router.navigate.mock.calls.slice(-1)[0][1].queryParams).toEqual({ p: 'update' });
    // The new text is on show: focus goes to its start.
    fixture.componentInstance.enhanceContent();
    expect(document.activeElement).toBe(el.querySelector('#content'));
    fixture.destroy();
  });

  it('an All Updates entry followed by a screen reader (Chrome click) moves focus to the new text; a mouse click does not', () => {
    jest.useFakeTimers();
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
    resetInputModalityForTests();
    const html = '<p ng-click="staticpage.changeContent(\'update\')" scroll-to-top><a>November 2026</a>: Etchings</p>';
    const { fixture, el, router } = render('all-updates', html);
    jest.advanceTimersByTime(200);
    const entry = el.querySelector('#content p') as HTMLElement;
    const content = el.querySelector('#content') as HTMLElement;

    // A person's click (detail 1): the new text comes, focus is not moved.
    (document.activeElement as HTMLElement | null)?.blur();
    entry.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    expect(router.navigate.mock.calls.slice(-1)[0][1].queryParams).toEqual({ p: 'update' });
    fixture.componentInstance.enhanceContent();
    expect(document.activeElement).not.toBe(content);

    // A screen reader's click on an entry of the list again.
    fixture.componentInstance.subSelection = 'all-updates';
    chromeScreenReaderClick(entry);
    expect(router.navigate.mock.calls.slice(-1)[0][1].queryParams).toEqual({ p: 'update' });
    fixture.componentInstance.enhanceContent();
    expect(document.activeElement).toBe(content);
    resetInputModalityForTests();
    fixture.destroy();
  });
});
