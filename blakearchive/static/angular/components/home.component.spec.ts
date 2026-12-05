import { Subject, of, throwError } from 'rxjs';
import { HomeComponent, assignColumns, worksInColumn } from './home.component';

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

  const create = (featured: any) => {
    events = new Subject<any>();
    appState = { updateState: jest.fn(), on: jest.fn().mockReturnValue(events) };
    const bds: any = { getFeaturedWorks: jest.fn().mockReturnValue(featured), setSelectedWork: jest.fn() };
    const component = new HomeComponent(bds, appState);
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
});
