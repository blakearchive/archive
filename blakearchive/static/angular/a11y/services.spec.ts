import { AnnouncerService } from './announcer.service';
import { FocusRestoreService } from './focus-restore.service';
import { resetInputModalityForTests, simulateInputForTests } from './input-modality';
import { chromeScreenReaderClick } from './virtual-press.testing';
import { RouteFocusService } from './route-focus.service';

describe('FocusRestoreService', () => {
  let service: FocusRestoreService;

  beforeEach(() => {
    jest.useFakeTimers();
    resetInputModalityForTests();
    simulateInputForTests('key');
    service = new FocusRestoreService();
    document.body.innerHTML = `
      <h2 id="heading">Heading</h2>
      <button id="a" data-a11y-key="copy-1">A</button>
      <div data-a11y-key="row-2"><a href="/x" id="inner">x</a></div>
      <button id="fallback">F</button>`;
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('focus(): makes a heading focusable by script (tabindex -1, a11y-focus-target) and focuses it', () => {
    expect(service.focus('#heading')).toBe(true);
    const heading = document.getElementById('heading')!;
    expect(document.activeElement).toBe(heading);
    expect(heading.getAttribute('tabindex')).toBe('-1');
    expect(heading.classList.contains('a11y-focus-target')).toBe(true);
    expect(service.focus('#missing')).toBe(false);
  });

  it('a focus target is focusable only while it has focus: the tabindex goes when focus leaves', () => {
    service.focus('#heading');
    const heading = document.getElementById('heading')!;
    document.getElementById('a')!.focus();
    jest.advanceTimersByTime(0);
    expect(heading.hasAttribute('tabindex')).toBe(false);
    expect(heading.classList.contains('a11y-focus-target')).toBe(true);
    // And again the next time.
    service.focus('#heading');
    expect(document.activeElement).toBe(heading);
    expect(heading.getAttribute('tabindex')).toBe('-1');
  });

  it('a tabindex the page set itself is left alone', () => {
    const own = document.getElementById('heading')!;
    own.setAttribute('tabindex', '-1');
    service.focus(own);
    document.getElementById('a')!.focus();
    jest.advanceTimersByTime(0);
    expect(own.getAttribute('tabindex')).toBe('-1');
    expect(own.classList.contains('a11y-focus-target')).toBe(false);
  });

  it('focusIfLost(): only when focus is on <body> or on an element that left the page', () => {
    document.getElementById('a')!.focus();
    service.focusIfLost('#fallback');
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('a');

    document.getElementById('a')!.remove();
    service.focusIfLost(() => document.getElementById('fallback'));
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('fallback');
  });

  it('focusIfLost() does nothing after a mouse press', () => {
    (document.activeElement as HTMLElement)?.blur();
    simulateInputForTests('pointer');
    service.focusIfLost('#fallback');
    jest.advanceTimersByTime(200);
    expect(document.activeElement).toBe(document.body);
  });

  it('focusIfLost() and keyboardInitiated() after a screen reader click count it as a key', () => {
    simulateInputForTests('pointer');
    const a = document.getElementById('a')!;
    chromeScreenReaderClick(a);
    expect(service.keyboardInitiated()).toBe(true);
    a.remove();
    service.focusIfLost('#fallback');
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('fallback');
  });

  it('keyOfFocused() and restoreByKey() across a rebuild', () => {
    document.getElementById('inner')!.focus();
    const key = service.keyOfFocused();
    expect(key).toBe('row-2');
    // The rebuild: the old elements go, new ones with the same keys come.
    document.body.innerHTML = '<div data-a11y-key="row-2" id="new-row"></div><button id="fallback">F</button>';
    service.restoreByKey(key, () => document.getElementById('fallback'));
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('new-row');

    (document.activeElement as HTMLElement).blur();
    service.restoreByKey('gone', () => document.getElementById('fallback'));
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('fallback');
  });

  it('keyboardInitiated() follows the last input', () => {
    expect(service.keyboardInitiated()).toBe(true);
    simulateInputForTests('pointer');
    expect(service.keyboardInitiated()).toBe(false);
  });
});

describe('AnnouncerService', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('puts one polite live region at the end of <body> and sets the text 100 ms after clearing it', () => {
    document.body.innerHTML = '<app-root inert></app-root>';
    const announcer = new AnnouncerService();
    announcer.announce('Added to Lightbox');
    const region = document.getElementById('a11y-announcer')!;
    expect(region.parentElement).toBe(document.body);
    expect(region.className).toBe('sr-only');
    expect(region.getAttribute('role')).toBe('status');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.getAttribute('aria-atomic')).toBe('true');
    expect(region.textContent).toBe('');
    jest.advanceTimersByTime(100);
    expect(region.textContent).toBe('Added to Lightbox');

    // The same message again: cleared, then set again (read again).
    announcer.announce('Added to Lightbox');
    expect(region.textContent).toBe('');
    jest.advanceTimersByTime(100);
    expect(region.textContent).toBe('Added to Lightbox');
    expect(document.querySelectorAll('#a11y-announcer').length).toBe(1);
  });

  it('assertive, and clear()', () => {
    const announcer = new AnnouncerService();
    announcer.announce('No results', 'assertive');
    jest.advanceTimersByTime(100);
    const region = document.getElementById('a11y-announcer')!;
    expect(region.getAttribute('aria-live')).toBe('assertive');
    announcer.clear();
    expect(region.textContent).toBe('');
  });
});

describe('RouteFocusService', () => {
  let service: RouteFocusService;

  beforeEach(() => {
    jest.useFakeTimers();
    resetInputModalityForTests();
    document.body.innerHTML = '<a href="/x" id="link">x</a><main id="main-content" tabindex="-1" class="a11y-focus-target"></main>';
    service = new RouteFocusService(new AnnouncerService());
    document.getElementById('link')!.focus();
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('a new page reached from the keyboard: focus to <main>', () => {
    simulateInputForTests('key');
    service.pageChanged({ popstate: false, first: false });
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('main-content');
  });

  it('not on the first load, not on Back/Forward, not after a mouse click', () => {
    simulateInputForTests('key');
    service.pageChanged({ popstate: false, first: true });
    service.pageChanged({ popstate: true, first: false });
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('link');
    simulateInputForTests('pointer');
    service.pageChanged({ popstate: false, first: false });
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('link');
  });

  it('a new page reached by a screen reader click on a link (after an earlier mouse click): focus to <main>', () => {
    simulateInputForTests('pointer');
    chromeScreenReaderClick(document.getElementById('link')!);
    service.pageChanged({ popstate: false, first: false });
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('main-content');
  });

  it('not when no key has been pressed (a page that redirects itself while loading), nor long after the last key', () => {
    service.pageChanged({ popstate: false, first: false });
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('link');
    simulateInputForTests('key');
    jest.advanceTimersByTime(RouteFocusService.KEY_WINDOW_MS + 1);
    service.pageChanged({ popstate: false, first: false });
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('link');
  });

  it('not when focus is in a text field (a search sent with Enter keeps focus in the field)', () => {
    const field = document.createElement('input');
    field.type = 'text';
    document.body.appendChild(field);
    field.focus();
    simulateInputForTests('key');
    service.pageChanged({ popstate: false, first: false });
    jest.advanceTimersByTime(200);
    expect(document.activeElement).toBe(field);
    // A button is not a text field: focus goes to <main>.
    document.getElementById('link')!.focus();
    simulateInputForTests('key');
    service.pageChanged({ popstate: false, first: false });
    jest.advanceTimersByTime(200);
    expect(document.activeElement!.id).toBe('main-content');
  });

  it('watches keys and presses from its creation (the key that starts the first navigation counts)', () => {
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const modality = require('./input-modality');
      const { RouteFocusService: FreshRouteFocus } = require('./route-focus.service');
      const { AnnouncerService: FreshAnnouncer } = require('./announcer.service');
      expect(modality.isInputModalityInstalled()).toBe(false);
      new FreshRouteFocus(new FreshAnnouncer());
      expect(modality.isInputModalityInstalled()).toBe(true);
    });
  });

  it('setPageTitle() sets the window title and announces it', () => {
    service.setPageTitle('The Book of Thel');
    expect(document.title).toBe('The Book of Thel | The William Blake Archive');
    jest.advanceTimersByTime(100);
    expect(document.getElementById('a11y-announcer')!.textContent).toBe('The Book of Thel | The William Blake Archive');
  });
});
