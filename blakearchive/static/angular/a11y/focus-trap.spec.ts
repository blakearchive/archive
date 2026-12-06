import { activeTrapCount, focusableIn, trapFocus } from './focus-trap';

function tab(shift = false): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true });
  (document.activeElement || document.body).dispatchEvent(event);
  return event;
}

describe('trapFocus', () => {
  let opener: HTMLButtonElement;
  let page: HTMLElement;
  let dialog: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="page"><button id="opener">Open</button><a href="/x" id="behind">behind</a></div>
      <div id="dialog">
        <h4 class="modal-title">Title</h4>
        <button id="first">First</button>
        <a id="nohref">not focusable</a>
        <input id="hidden-input" type="text" style="display:none">
        <a href="/y" id="last">Last</a>
      </div>`;
    opener = document.getElementById('opener') as HTMLButtonElement;
    page = document.getElementById('page')!;
    dialog = document.getElementById('dialog')!;
    opener.focus();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('lists the focusable elements that are shown', () => {
    expect(focusableIn(dialog).map(el => el.id)).toEqual(['first', 'last']);
  });

  it('focuses the title (made focusable by script, class a11y-focus-target)', () => {
    const trap = trapFocus(dialog);
    const title = dialog.querySelector('.modal-title') as HTMLElement;
    expect(document.activeElement).toBe(title);
    expect(title.getAttribute('tabindex')).toBe('-1');
    expect(title.classList.contains('a11y-focus-target')).toBe(true);
    trap.deactivate();
  });

  it('takes initialFocus as a selector, and [data-a11y-autofocus] before the title', () => {
    let trap = trapFocus(dialog, { initialFocus: '#last' });
    expect(document.activeElement!.id).toBe('last');
    trap.deactivate();
    document.getElementById('first')!.setAttribute('data-a11y-autofocus', '');
    trap = trapFocus(dialog);
    expect(document.activeElement!.id).toBe('first');
    trap.deactivate();
  });

  it('wraps Tab from the last to the first, and Shift+Tab from the first to the last', () => {
    const trap = trapFocus(dialog, { initialFocus: '#last' });
    let event = tab();
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement!.id).toBe('first');
    event = tab(true);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement!.id).toBe('last');
    // In the middle the browser moves focus: not prevented.
    (document.getElementById('first') as HTMLElement).focus();
    expect(tab().defaultPrevented).toBe(false);
    trap.deactivate();
  });

  it('Shift+Tab from the title (before the first Tab stop) wraps to the last, not to the page behind', () => {
    const trap = trapFocus(dialog);
    expect(document.activeElement!.classList.contains('modal-title')).toBe(true);
    const event = tab(true);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement!.id).toBe('last');
    trap.deactivate();
  });

  it('Tab from a focused element after the last Tab stop wraps to the first', () => {
    const tail = document.createElement('p');
    tail.id = 'tail';
    tail.setAttribute('tabindex', '-1');
    dialog.appendChild(tail);
    const trap = trapFocus(dialog, { initialFocus: '#tail' });
    expect(document.activeElement).toBe(tail);
    const event = tab();
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement!.id).toBe('first');
    trap.deactivate();
  });

  it('a trap whose container has left the page no longer takes Tab and Escape', () => {
    const onEscape = jest.fn();
    const trap = trapFocus(dialog, { onEscape, initialFocus: '#first' });
    dialog.remove();
    (document.getElementById('behind') as HTMLElement).focus();
    expect(tab().defaultPrevented).toBe(false);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(onEscape).not.toHaveBeenCalled();
    trap.deactivate();
  });

  it('brings focus that got outside back in on Tab', () => {
    const trap = trapFocus(dialog, { initialFocus: '#first' });
    (document.getElementById('behind') as HTMLElement).focus();
    tab();
    expect(document.activeElement!.id).toBe('first');
    trap.deactivate();
  });

  it('calls onEscape and stops the event there', () => {
    const onEscape = jest.fn();
    const behind = jest.fn();
    document.addEventListener('keydown', behind);
    const trap = trapFocus(dialog, { onEscape });
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(behind).not.toHaveBeenCalled();
    document.removeEventListener('keydown', behind);
    trap.deactivate();
  });

  it('makes the page inert while active, and gives focus back to the opener on deactivate', () => {
    const trap = trapFocus(dialog, { inert: ['#page'] });
    expect(page.hasAttribute('inert')).toBe(true);
    trap.deactivate();
    expect(page.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(opener);
    expect(activeTrapCount()).toBe(0);
  });

  it('leaves inert alone where it was already set', () => {
    page.setAttribute('inert', '');
    const trap = trapFocus(dialog, { inert: ['#page'] });
    trap.deactivate();
    expect(page.hasAttribute('inert')).toBe(true);
  });

  it('uses fallbackFocus when the opener is gone, and restoreFocus: false leaves focus alone', () => {
    let trap = trapFocus(dialog, { fallbackFocus: () => document.getElementById('behind') });
    opener.remove();
    trap.deactivate();
    expect(document.activeElement!.id).toBe('behind');

    trap = trapFocus(dialog, { initialFocus: '#first' });
    trap.deactivate({ restoreFocus: false });
    expect(document.activeElement!.id).toBe('first');
  });

  it('only the topmost trap handles keys', () => {
    const inner = document.createElement('div');
    inner.innerHTML = '<button id="a">a</button><button id="b">b</button>';
    document.body.appendChild(inner);
    const outerEscape = jest.fn();
    const innerEscape = jest.fn();
    const outer = trapFocus(dialog, { onEscape: outerEscape });
    const top = trapFocus(inner, { onEscape: innerEscape, initialFocus: '#b' });
    tab();
    expect(document.activeElement!.id).toBe('a');
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(innerEscape).toHaveBeenCalled();
    expect(outerEscape).not.toHaveBeenCalled();
    top.deactivate();
    outer.deactivate();
  });

  it('with sentinels, a focus arriving at either end goes to the other end of the controls', () => {
    const trap = trapFocus(dialog, { sentinels: true, initialFocus: '#first' });
    const sentinels = dialog.querySelectorAll('[data-a11y-sentinel]');
    expect(sentinels.length).toBe(2);
    expect(dialog.firstElementChild).toBe(sentinels[0]);
    expect(dialog.lastElementChild).toBe(sentinels[1]);
    // Focusable, so not aria-hidden (axe aria-hidden-focus); empty and without a role.
    expect(Array.from(sentinels).map(s => [s.hasAttribute('aria-hidden'), s.hasAttribute('role'), s.textContent])).toEqual([[false, false, ''], [false, false, '']]);
    expect(focusableIn(dialog).filter(el => !el.hasAttribute('data-a11y-sentinel')).map(el => el.id)).toEqual(['first', 'last']);
    (sentinels[1] as HTMLElement).focus();
    expect(document.activeElement!.id).toBe('first');
    (sentinels[0] as HTMLElement).focus();
    expect(document.activeElement!.id).toBe('last');
    trap.deactivate();
    expect(dialog.querySelectorAll('[data-a11y-sentinel]').length).toBe(0);
  });
});
