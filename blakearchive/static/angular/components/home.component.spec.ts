import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { DRIFT_EASING, DRIFT_SPEEDS, HomeComponent, assignColumns, timeOnDriftCurve, worksInColumn } from './home.component';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';

describe('home page columns', () => {
  const work = (bad_id: string, title = bad_id) => ({ bad_id, title });

  it('puts three works in each column, in order', () => {
    const works = assignColumns(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(id => work(id)));

    expect(works.map(w => w.column)).toEqual([1, 1, 1, 2, 2, 2, 3]);
  });

  it('gives no column to a second object from a copy already placed', () => {
    const works = assignColumns([work('a'), work('b'), work('a'), work('c'), work('d')]);

    expect(works.map(w => w.column)).toEqual([1, 1, undefined, 1, 2]);
    expect(worksInColumn(works, '1').map(w => w.bad_id)).toEqual(['a', 'b', 'c']);
    expect(worksInColumn(works, '2').map(w => w.bad_id)).toEqual(['d']);
    expect(worksInColumn(works, '3')).toEqual([]);
  });

  it('repairs the title of the Laocoön as it is stored', () => {
    const works = assignColumns([work('laocoon.b', 'LaocoÃ¶n')]);

    expect(works[0].title).toBe('Laocoön');
  });

  it('matches columns the way the AngularJS filter did, on part of the number', () => {
    // 31 different copies fill columns 1 to 11.
    const works = assignColumns(Array.from({ length: 31 }, (_, i) => work('copy' + i)));

    expect(worksInColumn(works, '1').map(w => w.column)).toEqual([1, 1, 1, 10, 10, 10, 11]);
    expect(worksInColumn(works, '2').map(w => w.column)).toEqual([2, 2, 2]);
  });
});

describe('HomeComponent', () => {
  let events: Subject<any>;
  let appState: any;
  let host: HTMLElement;

  const create = (featured: any) => {
    events = new Subject<any>();
    appState = { updateState: jest.fn(), on: jest.fn().mockReturnValue(events) };
    const bds: any = { getFeaturedWorks: jest.fn().mockReturnValue(featured), setSelectedWork: jest.fn() };
    host = document.createElement('div');
    const component = new HomeComponent(bds, appState, { nativeElement: host } as any);
    component.ngOnInit();
    return { component, bds };
  };

  it('opens with the works menu showing and the home notice in the banner', () => {
    const { bds } = create(of([]));

    expect(appState.updateState).toHaveBeenCalledWith({ showOverlay: false, worksNavState: true, showWorkTitle: 'home', help: 'home' });
    expect(bds.setSelectedWork).not.toHaveBeenCalled();
  });

  it('shows the featured works in their columns', () => {
    const { component } = create(of(['a', 'b', 'c', 'd'].map(bad_id => ({ bad_id, title: bad_id }))));

    expect(component.columnKeys).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(component.worksByColumn['1'].map(w => w.bad_id)).toEqual(['a', 'b', 'c']);
    expect(component.worksByColumn['2'].map(w => w.bad_id)).toEqual(['d']);
    expect(component.worksByColumn['6']).toEqual([]);
  });

  it('shows nothing, and nothing made up, when the request fails', () => {
    const { component } = create(throwError(() => new Error('500')));

    expect(component.featured_works).toEqual([]);
    expect(component.worksByColumn).toEqual({});
  });

  it('moves the columns at different speeds as the page scrolls', () => {
    const { component } = create(of([]));
    expect(appState.on).toHaveBeenCalledWith('scroll::scroll');

    events.next({ offset: 100 });
    expect(component.columnKeys.map(key => component.columns[key].topOffset))
      .toEqual(['-110px', '-60px', '-104px', '-60px', '-140px', '-50px']);

    events.next({ offset: 0 });
    expect(component.columnKeys.map(key => component.columns[key].topOffset))
      .toEqual(['-90px', '-20px', '-90px', '-20px', '-90px', '-20px']);

    component.ngOnDestroy();
    events.next({ offset: 100 });
    expect(component.columns['1'].topOffset).toBe('-90px');
  });

  describe('the columns moving by themselves', () => {
    const realMatchMedia = window.matchMedia;
    let animations: any[];

    // Six columns in a window 600 px tall; each column is 1400 px tall and starts 90 px above it.
    const layOut = (columnHeight = 1400, columnTop = -40) => {
      host.innerHTML = '<div id="home">' + '<div class="scrolling"></div>'.repeat(6) + '</div>';
      const home = host.querySelector('#home') as any;
      home.getBoundingClientRect = () => ({ top: 50, bottom: 650 });
      animations = [];
      host.querySelectorAll('.scrolling').forEach((column: any) => {
        column.getBoundingClientRect = () => ({ top: columnTop, bottom: columnTop + columnHeight });
        column.animate = jest.fn((keyframes: any, options: any) => {
          const animation = { keyframes, options, currentTime: 0, pause: jest.fn(), play: jest.fn(), cancel: jest.fn() };
          animations.push(animation);
          return animation;
        });
      });
      home.animate = jest.fn();
    };

    const settleImages = (component: HomeComponent) => {
      const shown = component.columnKeys.reduce((n, key) => n + (component.worksByColumn[key] || []).length, 0);
      for (let i = 0; i < shown; i++) {
        component.imageSettled();
      }
    };

    const works = () => of(['a', 'b', 'c', 'd'].map(bad_id => ({ bad_id, title: bad_id })));

    beforeEach(() => {
      jest.useFakeTimers();
      (window as any).matchMedia = (query: string) => ({ matches: false, media: query });
      (window as any).innerWidth = 1400;
    });

    afterEach(() => {
      jest.useRealTimers();
      (window as any).matchMedia = realMatchMedia;
    });

    it('starts once the images are in, each column between its first and its last image in full view', () => {
      const { component } = create(works());
      layOut();

      expect(component.moving).toBe(false);
      settleImages(component);

      expect(component.moving).toBe(true);
      expect(animations.length).toBe(6);
      // 90 px down brings the top edge into the window, 710 px up the bottom edge.
      expect(animations[0].keyframes).toEqual([{ transform: 'translateY(90px)' }, { transform: 'translateY(-710px)' }]);
      expect(animations[0].options).toEqual({ duration: 800 / DRIFT_SPEEDS[0] * 1000, iterations: Infinity, direction: 'alternate', easing: DRIFT_EASING });
      expect(animations[1].options.duration).toBe(800 / DRIFT_SPEEDS[1] * 1000);
      // It begins where the column stands (90 of the 800 px on its way), not at an end.
      expect(animations[0].currentTime).toBeCloseTo(animations[0].options.duration * timeOnDriftCurve(90 / 800), 6);
      expect(animations[0].currentTime).toBeGreaterThan(0);
    });

    it('starts anyway when an image never arrives', () => {
      const { component } = create(works());
      layOut();

      jest.advanceTimersByTime(6000);

      expect(component.moving).toBe(true);
    });

    it('stops while the pointer or the focus is on the images, and with the Pause button', () => {
      const { component } = create(works());
      layOut();
      settleImages(component);

      component.hold(true);
      expect(animations[0].pause).toHaveBeenCalledTimes(1);
      component.hold(false);
      expect(animations[0].play).toHaveBeenCalledTimes(1);

      component.togglePause();
      expect(component.paused).toBe(true);
      expect(animations[5].pause).toHaveBeenCalledTimes(2);
      // Leaving the images does not start them again while Pause is on.
      component.hold(true);
      component.hold(false);
      expect(animations[5].play).toHaveBeenCalledTimes(1);

      component.togglePause();
      expect(animations[5].play).toHaveBeenCalledTimes(2);
    });

    it('does not start for a visitor who asked for reduced motion', () => {
      (window as any).matchMedia = (query: string) => ({ matches: /reduce/.test(query), media: query });
      const { component } = create(works());
      layOut();
      settleImages(component);

      expect(component.moving).toBe(false);
      expect(animations.length).toBe(0);
    });

    it('does not start where the columns are stacked, or where nothing is hidden', () => {
      (window as any).innerWidth = 600;
      let made = create(works());
      layOut();
      settleImages(made.component);
      expect(made.component.moving).toBe(false);

      (window as any).innerWidth = 1400;
      made = create(works());
      // Columns that lie wholly inside the window.
      layOut(500, 60);
      settleImages(made.component);
      expect(made.component.moving).toBe(false);
      expect(animations.length).toBe(0);
    });

    it('is worked out again when the window changes size, and ends with the page', () => {
      const { component } = create(works());
      layOut();
      settleImages(component);
      const first = animations.slice();

      events.next({ height: 700, width: 1200 });

      expect(first[0].cancel).toHaveBeenCalled();
      expect(animations.length).toBe(12);

      const second = animations.slice(6);
      expect(second[0].cancel).not.toHaveBeenCalled();
      component.ngOnDestroy();
      expect(second[0].cancel).toHaveBeenCalled();
    });

    it('leaves no timer and starts nothing once the page is left before its images are in', () => {
      const { component } = create(works());
      layOut();
      expect(jest.getTimerCount()).toBe(1);

      component.ngOnDestroy();
      expect(jest.getTimerCount()).toBe(0);

      // An image or a change of window size arriving late starts nothing.
      jest.advanceTimersByTime(6000);
      settleImages(component);
      events.next({ height: 700, width: 1200 });
      expect(animations.length).toBe(0);
      expect(component.moving).toBe(false);
    });

    it('when the page is built again for a new query, only the new page moves', () => {
      const old = create(works());
      layOut();
      settleImages(old.component);
      const oldAnimations = animations.slice();
      const oldEvents = events;
      expect(oldAnimations.length).toBe(6);

      // BlakeRouteReuseStrategy: the old page goes, a new one is made.
      old.component.ngOnDestroy();
      const fresh = create(works());
      layOut();
      settleImages(fresh.component);

      expect(oldAnimations.every(a => a.cancel.mock.calls.length === 1)).toBe(true);
      expect(animations.length).toBe(6);
      expect(animations.every(a => a.cancel.mock.calls.length === 0)).toBe(true);
      expect(jest.getTimerCount()).toBe(0);

      // The old page hears nothing more: a resize reaches only the new one.
      oldEvents.next({ height: 700, width: 1200 });
      expect(animations.length).toBe(6);
      expect(old.component.moving).toBe(false);
      expect(fresh.component.moving).toBe(true);
    });
  });
});

describe('timeOnDriftCurve', () => {
  it('gives the time at which a column has covered a share of its way', () => {
    expect(timeOnDriftCurve(0)).toBeCloseTo(0, 6);
    expect(timeOnDriftCurve(0.5)).toBeCloseTo(0.5, 6);
    expect(timeOnDriftCurve(1)).toBeCloseTo(1, 6);
    // Slow at the start: a tenth of the way takes more than a tenth of the time.
    expect(timeOnDriftCurve(0.1)).toBeGreaterThan(0.1);
    expect(timeOnDriftCurve(0.9)).toBeLessThan(0.9);
    expect(timeOnDriftCurve(-1)).toBeCloseTo(0, 6);
    expect(timeOnDriftCurve(2)).toBeCloseTo(1, 6);
  });

  it('rises steadily', () => {
    let last = -1;
    for (let p = 0; p <= 1.0001; p += 0.05) {
      const t = timeOnDriftCurve(p);
      expect(t).toBeGreaterThan(last);
      last = t;
    }
  });
});

describe('home page images for keyboard and screen-reader users', () => {
  afterEach(() => (document.body.innerHTML = ''));

  function render() {
    const works = ['a', 'b', 'c', 'd'].map((bad_id, i) => ({ bad_id, title: 'Title ' + bad_id, desc_id: bad_id + '.1', dbi: 'dbi' + i, byline: 'Copy ' + i }));
    TestBed.configureTestingModule({
      providers: [
        { provide: BlakeDataService, useValue: { getFeaturedWorks: () => of(works), setSelectedWork: jest.fn() } },
        { provide: ApplicationStateService, useValue: { updateState: jest.fn(), on: () => new Subject() } }
      ]
    });
    const fixture = TestBed.createComponent(HomeComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('each object is one Tab stop: the image link is out of the Tab order and hidden, the image has an empty alt', () => {
    const { el } = render();
    const containers = Array.from(el.querySelectorAll('span.object-container'));
    expect(containers.length).toBe(4);
    containers.forEach(c => {
      const [imageLink, captionLink] = Array.from(c.querySelectorAll('a'));
      expect(imageLink.getAttribute('tabindex')).toBe('-1');
      expect(imageLink.getAttribute('aria-hidden')).toBe('true');
      expect(imageLink.querySelector('img')!.getAttribute('alt')).toBe('');
      expect(captionLink.hasAttribute('tabindex')).toBe(false);
      expect(captionLink.hasAttribute('aria-hidden')).toBe(false);
      expect(captionLink.getAttribute('href')).toBe(imageLink.getAttribute('href'));
      expect(captionLink.textContent).toContain('Title');
    });
  });

  it('the Pause button is named by its visible text only', () => {
    const { fixture, el } = render();
    fixture.componentInstance.moving = true;
    fixture.detectChanges();
    const button = el.querySelector('button') as HTMLElement;
    expect(button.textContent!.trim()).toBe('Pause');
    expect(button.hasAttribute('aria-label')).toBe(false);
    expect(button.hasAttribute('aria-pressed')).toBe(false);
  });
});
