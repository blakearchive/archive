import { CompareObjectsService } from './compare-objects.service';

describe('CompareObjectsService', () => {
  let cof: CompareObjectsService;
  const a = { object_id: 1, desc_id: 'a' };
  const b = { object_id: 2, desc_id: 'b' };
  const c = { object_id: 3, desc_id: 'c' };

  beforeEach(() => {
    cof = new CompareObjectsService();
  });

  it('starts with no main object, no type and no objects', () => {
    expect(cof.main).toEqual({});
    expect(cof.getMainObject()).toEqual({});
    expect(cof.comparisonType).toBe('');
    expect(cof.comparisonObjects).toEqual([]);
    expect(cof.hasObjects()).toBe(false);
  });

  it('adds an object once and removes it by object_id', () => {
    cof.addComparisonObject(a);
    cof.addComparisonObject({ object_id: 1, desc_id: 'the same object again' });
    cof.addComparisonObject(b);
    expect(cof.comparisonObjects).toEqual([a, b]);
    expect(cof.hasObjects()).toBe(true);

    cof.removeComparisonObject({ object_id: 1 });
    expect(cof.comparisonObjects).toEqual([b]);
    expect(cof.isComparisonObject(a)).toBe(false);
    expect(cof.isComparisonObject(b)).toBe(true);
  });

  it('puts the main object first, without doubling it', () => {
    cof.addComparisonObject(b);
    cof.setMainObject(a);
    expect(cof.comparisonObjects).toEqual([a, b]);
    expect(cof.isMain(a)).toBe(true);
    expect(cof.isMain(b)).toBe(false);

    cof.setMainObject(b);
    expect(cof.main).toBe(b);
    expect(cof.comparisonObjects).toEqual([a, b]);
  });

  it('selects copies of all the objects given, after the main object', () => {
    cof.setMainObject(a);
    const list = [b, c];
    cof.selectAll(list);
    expect(cof.comparisonObjects.map(o => o.desc_id)).toEqual(['a', 'b', 'c']);
    expect(cof.comparisonObjects[0]).toBe(a);
    expect(cof.comparisonObjects[1]).not.toBe(b);
    expect(cof.comparisonObjects[1]).toEqual(b);
  });

  it('clearing keeps the main object and forgets the type', () => {
    cof.checkCompareType('matrix');
    cof.setMainObject(a);
    cof.addComparisonObject(b);
    cof.clearComparisonObjects();
    expect(cof.comparisonObjects).toEqual([a]);
    expect(cof.comparisonType).toBe('');
    expect(cof.main).toBe(a);
  });

  it('resetting drops the main object too', () => {
    cof.checkCompareType('matrix');
    cof.setMainObject(a);
    cof.addComparisonObject(b);
    cof.resetComparisonObjects();
    expect(cof.comparisonObjects).toEqual([]);
    expect(cof.main).toEqual({});
    expect(cof.comparisonType).toBe('');
  });

  it('a selection belongs to the tab it was made in', () => {
    cof.checkCompareType('matrix');
    cof.addComparisonObject(a);
    expect(cof.isComparisonObject(a, 'matrix')).toBe(true);
    expect(cof.isComparisonObject(a, 'sequence')).toBe(false);
    expect(cof.isComparisonObject(a)).toBe(true);

    // the same tab again: nothing is lost
    cof.checkCompareType('matrix');
    expect(cof.comparisonObjects).toEqual([a]);

    // another tab: the selection starts again
    cof.checkCompareType('sequence');
    expect(cof.comparisonType).toBe('sequence');
    expect(cof.comparisonObjects).toEqual([]);
  });

  it('announces every change on state$', () => {
    const seen: any[] = [];
    cof.state$.subscribe(state => seen.push({ type: state.comparisonType, ids: state.comparisonObjects.map(o => o.desc_id), main: state.main.desc_id }));
    cof.checkCompareType('motif');
    cof.addComparisonObject(a);
    cof.setMainObject(b);
    expect(seen[seen.length - 1]).toEqual({ type: 'motif', ids: ['b', 'a'], main: 'b' });
  });
});
