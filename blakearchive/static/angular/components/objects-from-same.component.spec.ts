import { of, throwError } from 'rxjs';
import { ApplicationStateService } from '../services/application-state.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { ObjectsFromSameComponent } from './objects-from-same.component';

describe('ObjectsFromSameComponent', () => {
  let cof: CompareObjectsService;
  let appState: ApplicationStateService;
  let bds: any;
  let matrix: ObjectsFromSameComponent;
  let sequence: ObjectsFromSameComponent;

  const m1 = { object_id: 11, desc_id: 'm1' };
  const m2 = { object_id: 12, desc_id: 'm2' };
  const s1 = { object_id: 21, desc_id: 's1' };

  const make = (type: string): ObjectsFromSameComponent => {
    const component = new ObjectsFromSameComponent(bds, cof, appState);
    component.type = type;
    return component;
  };
  /** What Angular does after every event: lets each component look at the state. */
  const check = (): void => {
    matrix.ngDoCheck();
    sequence.ngDoCheck();
  };

  beforeEach(() => {
    cof = new CompareObjectsService();
    appState = new ApplicationStateService();
    bds = {
      object: { desc_id: 'selected', matrix: [m1, m2], sequence: [s1], textmatch: [m1, m2] },
      fragment_pairs: [],
      getFragmentPair: jest.fn()
    };
    matrix = make('matrix');
    sequence = make('sequence');
  });

  it('lists the related objects of its kind, and none while they are not loaded', () => {
    expect(matrix.objects).toEqual([m1, m2]);
    bds.object = { desc_id: 'loading', matrix: {} };
    expect(matrix.objects).toEqual([]);
    bds.object = {};
    expect(matrix.objects).toEqual([]);
  });

  it('ticks and unticks one object', () => {
    matrix.selectOne(m1);
    check();
    expect(cof.comparisonType).toBe('matrix');
    expect(cof.isComparisonObject(m1, 'matrix')).toBe(true);

    matrix.selectOne(m1);
    check();
    expect(cof.isComparisonObject(m1)).toBe(false);
    // the type stays until the selection is cleared
    expect(cof.comparisonType).toBe('matrix');
  });

  it('selects all, then clears all', () => {
    matrix.selectAll();
    check();
    expect(matrix.compareText).toBe('Clear All Objects');
    expect(matrix.selectedAll).toBe(true);
    expect(cof.comparisonObjects.map(o => o.desc_id)).toEqual(['m1', 'm2']);

    matrix.selectAll();
    check();
    expect(matrix.compareText).toBe('Select All Objects');
    expect(matrix.selectedAll).toBe(false);
    expect(cof.comparisonObjects).toEqual([]);
    expect(cof.comparisonType).toBe('');
  });

  it('a selection made in another tab replaces this one and resets "Clear All Objects"', () => {
    matrix.selectAll();
    check();
    expect(matrix.compareText).toBe('Clear All Objects');

    sequence.selectOne(s1);
    check();
    expect(cof.comparisonType).toBe('sequence');
    expect(cof.comparisonObjects).toEqual([s1]);
    expect(matrix.compareText).toBe('Select All Objects');
    expect(matrix.selectedAll).toBe(false);
    expect(sequence.compareText).toBe('Select All Objects');
  });

  it('dropping the selection elsewhere (another copy, leaving Compare) resets "Clear All Objects"', () => {
    matrix.selectAll();
    check();
    cof.resetComparisonObjects();
    check();
    expect(matrix.compareText).toBe('Select All Objects');
    expect(matrix.selectedAll).toBe(false);
  });

  it('switches the page to Compare, image only', () => {
    appState.updateState({ worksNavState: true });
    matrix.activateCompare();
    const state = appState.getCurrentState();
    expect(state.view).toEqual({ mode: 'compare', scope: 'image' });
    expect(state.worksNavState).toBe(false);
  });

  it('compares matching text with image and text side by side', () => {
    make('textmatch').activateCompare();
    expect(appState.getCurrentState().view).toEqual({ mode: 'compare', scope: 'both' });
  });

  describe('matching text', () => {
    let textmatch: ObjectsFromSameComponent;

    beforeEach(() => {
      textmatch = make('textmatch');
    });

    it('remembers the passage shared with a ticked object', () => {
      bds.getFragmentPair.mockReturnValue(of({ fragment: 'one<br>two' }));
      textmatch.selectOne(m1);
      expect(bds.getFragmentPair).toHaveBeenCalledTimes(1);
      expect(bds.getFragmentPair).toHaveBeenCalledWith('selected', 'm1');
      expect(bds.fragment_pairs).toEqual(['one<br>two']);
    });

    it('asks for the pair the other way round when the first answer has no line break', () => {
      bds.getFragmentPair.mockImplementation((first: string) =>
        of({ fragment: first === 'selected' ? 'one line' : 'three<br>four' }));
      textmatch.selectOne(m1);
      expect(bds.getFragmentPair.mock.calls).toEqual([['selected', 'm1'], ['m1', 'selected']]);
      expect(bds.fragment_pairs).toEqual(['three<br>four']);
    });

    it('unticking leaves a gap where the passage was', () => {
      bds.getFragmentPair.mockImplementation((first: string, second: string) =>
        of({ fragment: (second === 'm1' ? 'one' : 'two') + '<br>more' }));
      textmatch.selectOne(m1);
      textmatch.selectOne(m2);
      expect(bds.fragment_pairs).toEqual(['one<br>more', 'two<br>more']);

      textmatch.selectOne(m1);
      expect(cof.isComparisonObject(m1)).toBe(false);
      expect(bds.fragment_pairs.length).toBe(2);
      expect(0 in bds.fragment_pairs).toBe(false);
      expect(bds.fragment_pairs[1]).toBe('two<br>more');
    });

    it('a pair that cannot be loaded changes nothing', () => {
      bds.getFragmentPair.mockReturnValue(throwError(() => new Error('500')));
      expect(() => textmatch.selectOne(m1)).not.toThrow();
      expect(cof.isComparisonObject(m1)).toBe(true);
      expect(bds.fragment_pairs).toEqual([]);
    });

    it('the other kinds of relation ask for no passage', () => {
      matrix.selectOne(m1);
      expect(bds.getFragmentPair).not.toHaveBeenCalled();
    });
  });
});
