import { of } from 'rxjs';
import { ApplicationStateService } from '../services/application-state.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { ObjectComparisonComponent, moveItem } from './object-comparison.component';

describe('ObjectComparisonComponent', () => {
  let appState: ApplicationStateService;
  let cof: CompareObjectsService;
  let bds: any;
  let compare: ObjectComparisonComponent;

  const main = { object_id: 1, desc_id: 'songsie.n.illbk.08', copy_bad_id: 'songsie.n' };
  const a = { object_id: 2, desc_id: 'songsie.b.illbk.35', copy_bad_id: 'songsie.b' };
  const b = { object_id: 3, desc_id: 'songsie.f.illbk.42', copy_bad_id: 'songsie.f' };

  beforeEach(() => {
    appState = new ApplicationStateService();
    cof = new CompareObjectsService();
    bds = { object: main, fragment_pairs: [], changeCopy: jest.fn(() => of(undefined)) };
    cof.addComparisonObject(a);
    cof.addComparisonObject(b);
    compare = new ObjectComparisonComponent(bds, cof, appState, {} as any, { focusIfLost: jest.fn() } as any);
    compare.ngOnInit();
    compare.ngDoCheck();
  });

  afterEach(() => compare.ngOnDestroy());

  it('puts the selected object first, as the main one', () => {
    expect(cof.comparisonObjects).toEqual([main, a, b]);
    expect(cof.isMain(main)).toBe(true);
  });

  it('makes a clicked object the main one, staying in Compare', () => {
    appState.updateState({ view: { mode: 'compare', scope: 'image' } });
    compare.click(b);
    expect(bds.changeCopy).toHaveBeenCalledWith('songsie.f', 'songsie.f.illbk.42');
    expect(appState.getCurrentState().descIDFromCompare).toBe('songsie.f.illbk.42');

    bds.object = b;
    compare.ngDoCheck();
    expect(cof.isMain(b)).toBe(true);
    expect(cof.comparisonObjects).toEqual([main, a, b]);
    expect(appState.getCurrentState().view.mode).toBe('compare');
  });

  it('leaves Compare on a double click, and on a click on the matching-text tab', () => {
    appState.updateState({ view: { mode: 'compare', scope: 'image' } });
    compare.doubleClick(a);
    expect(appState.getCurrentState().view).toEqual({ mode: 'object', scope: 'image' });
    expect(cof.getMainObject()).toEqual({});
    expect(bds.changeCopy).toHaveBeenCalledWith('songsie.b', 'songsie.b.illbk.35');

    appState.updateState({ view: { mode: 'compare', scope: 'both' }, selectedTab: '#objects-with-text-matches' });
    compare.click(b);
    expect(appState.getCurrentState().view.mode).toBe('object');
  });

  it('hands the matching passages to the transcriptions as the AngularJS template wrote them', () => {
    bds.fragment_pairs = ['Tyger Tyger<br>burning bright'];
    expect(compare.fragmentPairs()).toBe('["Tyger Tyger<br>burning bright"]');
  });
});

describe('moveItem', () => {
  it('moves an entry as ng-sortable did', () => {
    const list = ['a', 'b', 'c', 'd'];
    moveItem(list, 0, 2);
    expect(list).toEqual(['b', 'c', 'a', 'd']);
    moveItem(list, 3, 0);
    expect(list).toEqual(['d', 'b', 'c', 'a']);
  });
});
