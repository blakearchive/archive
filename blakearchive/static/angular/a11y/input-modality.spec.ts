import {
  POINTER_FOCUS_ATTR, installInputModality, resetInputModalityForTests, simulateInputForTests
} from './input-modality';

describe('input modality: focus from a pointer press is marked', () => {
  beforeAll(() => installInputModality());
  beforeEach(() => {
    resetInputModalityForTests();
    document.body.innerHTML = '<button id="a">A</button><button id="b">B</button>';
  });
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const el = (id: string) => document.getElementById(id) as HTMLElement;

  it('marks an element focused after a pointer press, and unmarks it when it loses focus', () => {
    simulateInputForTests('pointer', el('a'));
    el('a').focus();
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(true);
    // A key pressed while it keeps focus (PageDown, Escape) leaves the mark: no ring is drawn.
    simulateInputForTests('key');
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(true);
    // Tab moves focus on: the new element is not marked, the old one loses its mark.
    el('b').focus();
    expect(el('b').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
  });

  it('does not mark focus that follows a key', () => {
    simulateInputForTests('key');
    el('a').focus();
    expect(el('a').hasAttribute(POINTER_FOCUS_ATTR)).toBe(false);
  });
});
