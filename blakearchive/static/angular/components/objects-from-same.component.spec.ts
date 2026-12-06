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
  let announcer: { announce: jest.Mock };
  let focusRestore: { keyboardInitiated: jest.Mock; afterRender: jest.Mock; focus: jest.Mock };

  const m1 = { object_id: 11, desc_id: 'm1' };
  const m2 = { object_id: 12, desc_id: 'm2' };
  const s1 = { object_id: 21, desc_id: 's1' };

  const make = (type: string): ObjectsFromSameComponent => {
    const component = new ObjectsFromSameComponent(bds, cof, appState, announcer as any, focusRestore as any);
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
    announcer = { announce: jest.fn() };
    focusRestore = { keyboardInitiated: jest.fn(() => false), afterRender: jest.fn((fn: () => void) => fn()), focus: jest.fn() };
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

  describe('keyboard and screen readers (B8)', () => {
    it('says how many objects are ticked after each change', () => {
      matrix.selectOne(m1);
      expect(announcer.announce.mock.calls[announcer.announce.mock.calls.length - 1][0]).toBe('1 object selected for comparison');
      matrix.selectAll();
      expect(announcer.announce.mock.calls[announcer.announce.mock.calls.length - 1][0]).toBe('2 objects selected for comparison');
      matrix.selectAll();
      expect(announcer.announce.mock.calls[announcer.announce.mock.calls.length - 1][0]).toBe('0 objects selected for comparison');
    });

    it('names each corner by the object it ticks', () => {
      expect(matrix.selectLabel({ copy_title: 'The Book of Thel', title: 'THEL', full_object_id: 'Object 2' }))
        .toBe('Select The Book of Thel, THEL, Object 2 for comparison');
      expect(matrix.selectLabel({ full_object_id: 'Object 2' })).toBe('Select Object 2 for comparison');
      expect(matrix.selectLabel({})).toBe('Select object for comparison');
    });

    it('Compare Selected Objects from the keyboard puts focus on the comparison, without scrolling (B9)', () => {
      const region = document.createElement('app-object-comparison');
      region.innerHTML = '<div id="compare"></div>';
      document.body.appendChild(region);
      focusRestore.keyboardInitiated.mockReturnValue(true);
      matrix.activateCompare();
      expect(focusRestore.focus).toHaveBeenCalledWith(region.firstElementChild, { preventScroll: true });
      region.remove();
    });

    it('Compare Selected Objects with the mouse leaves focus alone', () => {
      matrix.activateCompare();
      expect(focusRestore.focus).not.toHaveBeenCalled();
      expect(appState.getCurrentState().view.mode).toBe('compare');
    });
  });
});

describe('ObjectsFromSameComponent (rendered, keyboard)', () => {
  it('the corner is a checkbox in the tab order and Select All a toggle button; Space ticks', async () => {
    const { TestBed } = await import('@angular/core/testing');
    const { BlakeDataService } = await import('../services/blake-data.service');
    const { provideHttpClient } = await import('@angular/common/http');
    const { provideHttpClientTesting } = await import('@angular/common/http/testing');
    const o1 = { object_id: 11, desc_id: 'm1', dbi: 'm1', copy_title: 'Thel C', full_object_id: 'Object 1', copy_bad_id: 'thel.c' };
    const o2 = { object_id: 12, desc_id: 'm2', dbi: 'm2', copy_title: 'Thel D', full_object_id: 'Object 1', copy_bad_id: 'thel.d' };
    const bds = { object: { desc_id: 'sel', matrix: [o1, o2] }, fragment_pairs: [] };
    await TestBed.configureTestingModule({
      imports: [ObjectsFromSameComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: BlakeDataService, useValue: bds }]
    }).compileComponents();
    TestBed.inject(CompareObjectsService).resetComparisonObjects();
    const fixture = TestBed.createComponent(ObjectsFromSameComponent);
    fixture.componentInstance.type = 'matrix';
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const corners = Array.from(fixture.nativeElement.querySelectorAll('span.selected')) as HTMLElement[];
    expect(corners.length).toBe(2);
    expect(corners[0].getAttribute('role')).toBe('checkbox');
    expect(corners[0].getAttribute('tabindex')).toBe('0');
    expect(corners[0].getAttribute('aria-checked')).toBe('false');
    expect(corners[0].getAttribute('aria-label')).toBe('Select Thel C, Object 1 for comparison');
    corners[0].dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    corners[0].dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(corners[0].getAttribute('aria-checked')).toBe('true');
    const all = fixture.nativeElement.querySelector('a.select-all-objects') as HTMLElement;
    expect(all.getAttribute('role')).toBe('button');
    expect(all.getAttribute('tabindex')).toBe('0');
    // Its label says what it does next (Select All / Clear All): no aria-pressed as well, which would say it twice.
    expect(all.hasAttribute('aria-pressed')).toBe(false);
    expect(all.textContent).toBe('Select All Objects');
    all.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(all.hasAttribute('aria-pressed')).toBe(false);
    expect(all.textContent).toBe('Clear All Objects');
    fixture.destroy();
  });
});
