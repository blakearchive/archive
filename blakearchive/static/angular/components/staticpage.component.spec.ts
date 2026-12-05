import { convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { StaticpageComponent, changeContentTarget, chooseSubSelection } from './staticpage.component';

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

  it('takes up another static page: title, menu and text', () => {
    create('update', 'all-updates');

    arrive('comment', null);

    expect(lastTitle()).toBe('Contact the Archive');
    expect(appState.updateState).toHaveBeenCalledTimes(2);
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
