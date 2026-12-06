import { makeFocusTarget, preventMouseFocus } from './focusable';
import { installInputModality, resetInputModalityForTests, trustUntrustedEventsForTests } from './input-modality';

describe('preventMouseFocus and an assistive technology\'s press', () => {
  let remove: () => void;
  let host: HTMLElement;

  beforeAll(() => installInputModality());
  beforeEach(() => {
    jest.useFakeTimers();
    resetInputModalityForTests();
    document.body.innerHTML = '<span id="host" role="button" tabindex="0">Rotate</span>';
    host = document.getElementById('host')!;
    remove = preventMouseFocus(host, () => true, () => '0');
  });
  afterEach(() => {
    remove();
    trustUntrustedEventsForTests(false);
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  const press = (props: Record<string, unknown>) => {
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: (props['detail'] as number) ?? 0 });
    if ('mozInputSource' in props) {
      Object.defineProperty(event, 'mozInputSource', { value: props['mozInputSource'] });
    }
    host.dispatchEvent(event);
  };

  it('a person\'s press: the tabindex is off for the press and back in the next task (as before)', () => {
    trustUntrustedEventsForTests(true);
    press({ detail: 1 });
    expect(host.hasAttribute('tabindex')).toBe(false);
    jest.advanceTimersByTime(0);
    expect(host.getAttribute('tabindex')).toBe('0');
  });

  it('Chrome\'s accessibility press (focus first, mousedown detail 0): the tabindex and the focus stay', () => {
    trustUntrustedEventsForTests(true);
    host.focus();
    press({ detail: 0 });
    expect(host.getAttribute('tabindex')).toBe('0');
    expect(document.activeElement).toBe(host);
  });

  it('Firefox\'s accessibility press (mozInputSource 0): the tabindex stays, so the press can focus it', () => {
    trustUntrustedEventsForTests(true);
    press({ detail: 1, mozInputSource: 0 });
    expect(host.getAttribute('tabindex')).toBe('0');
  });

  it('an untrusted mousedown (a script) is treated as before: the tabindex goes for the press', () => {
    press({ detail: 0 });
    expect(host.hasAttribute('tabindex')).toBe(false);
    jest.advanceTimersByTime(0);
    expect(host.getAttribute('tabindex')).toBe('0');
  });
});

describe('makeFocusTarget', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '<h2 id="t">Title</h2><a href="/x" id="other">other</a>';
  });
  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('keeps tabindex -1 while the element has focus, and takes it away after it loses focus', () => {
    const t = document.getElementById('t')!;
    makeFocusTarget(t).focus();
    jest.advanceTimersByTime(0);
    expect(document.activeElement).toBe(t);
    expect(t.getAttribute('tabindex')).toBe('-1');
    expect(t.classList.contains('a11y-focus-target')).toBe(true);
    document.getElementById('other')!.focus();
    jest.advanceTimersByTime(0);
    expect(t.hasAttribute('tabindex')).toBe(false);
  });

  it('takes the tabindex away again when the focus that follows does not happen (hidden or inert target)', () => {
    const t = document.getElementById('t')!;
    makeFocusTarget(t);
    // No focus() (as when the element is display:none or inside [inert]).
    jest.advanceTimersByTime(0);
    expect(t.hasAttribute('tabindex')).toBe(false);
  });
});
