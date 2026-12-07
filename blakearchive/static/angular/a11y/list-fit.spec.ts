import { Component } from '@angular/core';
import { NgFor } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { listFitHeight, listFitWidth, listRoomScroll, listShiftLeft } from './list-fit';
import { ListFitDirective, listFitBrowser, scrollerIsTabStop } from './list-fit.directive';
import { resetInputModalityForTests, simulateInputForTests } from './input-modality';

describe('listFitHeight (D23)', () => {
  // /copy/bb134.3 at 1400x900, page at the top: the list hangs from y=861, the banner ends at 52, 38 entries.
  const bb134 = { listBottom: 861, bannerBottom: 52, naturalHeight: 998, minHeight: 116 };

  it('is null (no change) when the open list fits between the banner and its button', () => {
    expect(listFitHeight({ listBottom: 861, bannerBottom: 52, naturalHeight: 374, minHeight: 116 })).toBeNull();
    expect(listFitHeight({ listBottom: 400, bannerBottom: 52, naturalHeight: 348, minHeight: 116 })).toBeNull();
    expect(listFitHeight({ listBottom: 400, bannerBottom: 52, naturalHeight: 348.4, minHeight: 116 })).toBeNull();
  });

  it('is the room there is when the list is taller', () => {
    expect(listFitHeight(bb134)).toBe(809);
    expect(listFitHeight({ ...bb134, listBottom: 372.6 })).toBe(320);
    expect(listFitHeight({ listBottom: 400, bannerBottom: 52, naturalHeight: 349, minHeight: 116 })).toBe(348);
  });

  it('is never less than four entries (or the whole list when it is shorter than that)', () => {
    expect(listFitHeight({ ...bb134, listBottom: 100 })).toBe(116);
    expect(listFitHeight({ ...bb134, listBottom: -50 })).toBe(116);
    expect(listFitHeight({ listBottom: 100, bannerBottom: 52, naturalHeight: 90, minHeight: 116 })).toBe(90);
  });

  it('with no banner, the room reaches up to the top of the window', () => {
    expect(listFitHeight({ ...bb134, bannerBottom: 0 })).toBe(861);
  });
});

describe('listRoomScroll (D23, R5)', () => {
  const base = { bannerBottom: 52, naturalHeight: 998, minHeight: 116, viewportHeight: 900 };

  it('is 0 when there is room for four entries', () => {
    expect(listRoomScroll({ ...base, listBottom: 300, buttonBottom: 323, scrollY: 500 })).toBe(0);
    expect(listRoomScroll({ ...base, listBottom: 168, buttonBottom: 191, scrollY: 500 })).toBe(0);
  });

  it('scrolls the page up just far enough', () => {
    expect(listRoomScroll({ ...base, listBottom: 100, buttonBottom: 123, scrollY: 500 })).toBe(68);
  });

  it('only as far as the page can go and the button stays in the window', () => {
    expect(listRoomScroll({ ...base, listBottom: 100, buttonBottom: 123, scrollY: 30 })).toBe(30);
    expect(listRoomScroll({ ...base, listBottom: 100, buttonBottom: 123, scrollY: 0 })).toBe(0);
    expect(listRoomScroll({ ...base, viewportHeight: 140, listBottom: 100, buttonBottom: 123, scrollY: 500 })).toBe(17);
  });

  it('a list shorter than four entries needs only its own height', () => {
    expect(listRoomScroll({ ...base, naturalHeight: 60, listBottom: 100, buttonBottom: 123, scrollY: 500 })).toBe(12);
  });
});

describe('listFitWidth (D23, R7)', () => {
  it('leaves the width alone with overlay scrollbars, or when the text still fits', () => {
    expect(listFitWidth({ naturalWidth: 160, scrollbarWidth: 0, contentWidth: 158, innerWidth: 158 })).toBeNull();
    expect(listFitWidth({ naturalWidth: 160, scrollbarWidth: 15, contentWidth: 143, innerWidth: 143 })).toBeNull();
  });

  it('widens by the scrollbar when it would cut the text off', () => {
    expect(listFitWidth({ naturalWidth: 212, scrollbarWidth: 15, contentWidth: 210, innerWidth: 195 })).toBe(227);
  });
});

describe('listShiftLeft (D24)', () => {
  // /copy/songsie.b at 1024 wide (measured on the old site): the list runs from 799 to 1073, the window without the
  // page's scrollbar ends at 1009.
  it('is 0 when the list lies inside the window, also when it ends exactly at its edge (E2)', () => {
    expect(listShiftLeft({ left: 799, right: 1007.4, viewportWidth: 1009 })).toBe(0);
    expect(listShiftLeft({ left: 799, right: 1009, viewportWidth: 1009 })).toBe(0);
    expect(listShiftLeft({ left: 799, right: 1009.005, viewportWidth: 1009 })).toBe(0);
  });

  it('is exactly as far as the list runs past the edge, no more (E1)', () => {
    expect(listShiftLeft({ left: 799, right: 1073, viewportWidth: 1009 })).toBe(64);
    expect(listShiftLeft({ left: 799.28, right: 1073.5, viewportWidth: 1009 })).toBeCloseTo(64.5, 6);
    // Wider once it scrolls (its scrollbar takes 15 px): it grows to the left, its right border stays at the edge.
    expect(listShiftLeft({ left: 799, right: 1088, viewportWidth: 1009 })).toBe(79);
  });

  it('measures against the window without the page scrollbar there is now (E7)', () => {
    expect(listShiftLeft({ left: 799, right: 1073, viewportWidth: 1024 })).toBe(49);
    expect(listShiftLeft({ left: 799, right: 1073, viewportWidth: 1094 })).toBe(0);
  });

  it('never moves the left border past the window\'s left edge, and never moves the list right (E6)', () => {
    expect(listShiftLeft({ left: 40, right: 340, viewportWidth: 250 })).toBe(40);
    expect(listShiftLeft({ left: 0, right: 300, viewportWidth: 250 })).toBe(0);
    expect(listShiftLeft({ left: -10, right: 300, viewportWidth: 250 })).toBe(0);
  });
});

@Component({
  standalone: true,
  imports: [ListFitDirective, NgFor],
  template: `
    <nav class="navbar-fixed-top" style="position:fixed;top:0"><span class="hang"></span><div class="tooltip bottom fade"><div class="tooltip-inner">Reading Mode</div></div></nav>
    <span class="dropdown" [class.open]="open"><button dropdown-toggle>Compare with</button>
      <ul class="dropdown-menu" style="border-radius:0px;top:inherit;bottom:100%;margin:2px 0 2px" [a11yListFit]="true">
        <li *ngFor="let c of copies"><a tabindex="0">{{ c }}</a></li>
      </ul>
    </span>
  `
})
class HostComponent {
  open = false;
  copies = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
}

describe('ListFitDirective (D23)', () => {
  const ENTRY = 26;
  const FRAME = 12; // padding 5 + 5, border 1 + 1
  type Part = { left: number; right: number; bottom: number };
  let page: { scrollY: number; listBottomAtTop: number; banner: number; innerHeight: number; hang: Part | null; tip: Part | null; hidden?: boolean };
  // Animation frames, run by hand: frame() runs the callbacks asked for since the last frame.
  let frames: Map<number, FrameRequestCallback>;
  let frameIds = 0;
  const frame = () => {
    const due = Array.from(frames.entries());
    frames.clear();
    due.forEach(([, cb]) => cb(0));
  };

  beforeEach(() => {
    resetInputModalityForTests();
    page = { scrollY: 0, listBottomAtTop: 861, banner: 52, innerHeight: 900, hang: null, tip: null };
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => page.scrollY });
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => page.innerHeight });
    (window as any).scrollBy = jest.fn((o: ScrollToOptions) => { page.scrollY += o.top || 0; });
    frames = new Map();
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { frames.set(++frameIds, cb); return frameIds; });
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => { frames.delete(id); });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** A layout without a browser: the list hangs from its bottom edge; its height is the entries' unless limited. */
  function build() {
    const fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const list = root.querySelector('ul') as HTMLElement;
    const nav = root.querySelector('nav') as HTMLElement;
    const toggle = root.querySelector('button') as HTMLElement;
    const natural = () => FRAME + list.querySelectorAll('li').length * ENTRY;
    const height = () => {
      const max = parseFloat(list.style.maxHeight);
      return isNaN(max) ? natural() : Math.min(max, natural());
    };
    const bottom = () => page.listBottomAtTop - page.scrollY;
    const rect = (top: number, h: number, w = 160) => ({ top, bottom: top + h, height: h, left: 0, right: w, width: w, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this === list) {
        // Not displayed (the bar is hidden below 768 pixels): a box of nothing at 0,0.
        return page.hidden ? rect(0, 0, 0) : rect(bottom() - height(), height(), parseFloat(list.style.width) || 160);
      }
      if (this === nav) {
        return rect(0, page.banner, 1400);
      }
      if (this === toggle) {
        return rect(bottom() + 2, 21);
      }
      // A part of the banner drawn below it (as the 100/300 DPI switch is), and a tooltip of the banner hanging
      // below it (as the R button's does, measured 45 to 181 at 991 pixels).
      const h = this.classList.contains('hang') ? page.hang
        : this.classList.contains('tooltip') || this.classList.contains('tooltip-inner') ? page.tip : null;
      if (h) {
        return { top: page.banner, bottom: h.bottom, height: h.bottom - page.banner, left: h.left, right: h.right, width: h.right - h.left, x: h.left, y: page.banner, toJSON: () => ({}) } as DOMRect;
      }
      return this.tagName === 'LI' ? rect(0, ENTRY) : rect(0, 0);
    });
    list.style.padding = '5px 0';
    list.style.border = '1px solid #ccc';
    // The style attribute as the template wrote it, with the padding and border used by the layout above.
    const written = list.getAttribute('style');
    Object.defineProperty(list, 'offsetWidth', { configurable: true, get: () => 160 });
    Object.defineProperty(list, 'clientWidth', { configurable: true, get: () => 158 });
    Object.defineProperty(list, 'scrollWidth', { configurable: true, get: () => 158 });
    Object.defineProperty(list, 'scrollHeight', { configurable: true, get: () => natural() - 2 });
    const open = async (how: 'pointer' | 'key', on = true) => {
      simulateInputForTests(how);
      fixture.componentInstance.open = on;
      fixture.detectChanges();
      await Promise.resolve();
      await Promise.resolve();
    };
    return { fixture, list, toggle, written, open, natural };
  }

  it('changes nothing at all while the list is closed, and while it is open and fits', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 400; // room 348, list 272
    const before = list.outerHTML;
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    expect(list.hasAttribute('tabindex')).toBe(false);
    expect(list.classList.contains('a11y-ring-inset')).toBe(false);
    expect((window.scrollBy as jest.Mock)).not.toHaveBeenCalled();
  });

  it('limits a list taller than the room, scrolling inside, and gives back exactly what was written on close', async () => {
    const { list, open, written } = build();
    page.listBottomAtTop = 200; // room 148, list 272
    await open('pointer');
    expect(list.style.maxHeight).toBe('148px');
    expect(list.style.overflowY).toBe('auto');
    expect(list.style.overflowX).toBe('hidden');
    expect(list.classList.contains('a11y-ring-inset')).toBe(true);
    expect(list.hasAttribute('tabindex')).toBe(false); // not Firefox
    expect(list.style.width).toBe('');
    expect(list.scrollTop).toBe(0);
    await open('pointer', false);
    expect(list.getAttribute('style')).toBe(written);
    expect(list.classList.contains('a11y-ring-inset')).toBe(false);
    expect(list.className).toBe('dropdown-menu');
  });

  it('never makes it lower than four entries; a mouse opening does not scroll the page', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 600; page.scrollY = 520; // room 28
    await open('pointer');
    expect(list.style.maxHeight).toBe(FRAME + 4 * ENTRY + 'px');
    expect(window.scrollBy).not.toHaveBeenCalled();
  });

  it('after a keyboard opening the page is first scrolled up just far enough for four entries', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 600; page.scrollY = 520; // room 28, four entries need 116
    await open('key');
    expect(window.scrollBy).toHaveBeenCalledTimes(1);
    expect((window.scrollBy as jest.Mock).mock.calls[0][0].top).toBe(-88);
    expect(page.scrollY).toBe(432);
    expect(list.style.maxHeight).toBe('116px');
  });

  it('follows the page scrolled, the bar moved, the window and the entries changed (next frame), and lets go when it fits', async () => {
    const { fixture, list, open } = build();
    page.listBottomAtTop = 200;
    await open('pointer');
    expect(list.style.maxHeight).toBe('148px');
    frame();
    expect(list.style.maxHeight).toBe('148px');
    page.scrollY = -50; // the list moves down (the page scrolled, or the bar moved)
    frame();
    expect(list.style.maxHeight).toBe('198px');
    page.banner = 0;
    frame();
    expect(list.style.maxHeight).toBe('250px');
    fixture.componentInstance.copies = fixture.componentInstance.copies.concat(['K', 'L', 'M']);
    fixture.detectChanges();
    frame();
    expect(list.style.maxHeight).toBe('250px');
    fixture.componentInstance.copies = ['A', 'B', 'C'];
    fixture.detectChanges();
    frame();
    expect(list.hasAttribute('style') && list.style.maxHeight).toBe('');
    expect(list.classList.contains('a11y-ring-inset')).toBe(false);
    // Copies that arrive after the list was opened, making it too tall again.
    fixture.componentInstance.copies = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
    fixture.detectChanges();
    frame();
    expect(list.style.maxHeight).toBe('250px');
  });

  it('keeps where the list was scrolled to when it is fitted again', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 200;
    await open('pointer');
    list.scrollTop = 60;
    page.scrollY = -10;
    frame();
    expect(list.style.maxHeight).toBe('158px');
    expect(list.scrollTop).toBe(60);
  });

  it('a list scrolled to its end stays at its end when the page scrolls on behind it', async () => {
    const { list, open, natural } = build();
    Object.defineProperty(list, 'clientHeight', { configurable: true, get: () => (parseFloat(list.style.maxHeight) || natural()) - 2 });
    page.listBottomAtTop = 250; // room 198: client 196 of 270
    await open('pointer');
    expect(list.style.maxHeight).toBe('198px');
    list.scrollTop = 74; // its end
    page.scrollY = 50; // the wheel at its end scrolled the page on: room 148
    frame();
    expect(list.style.maxHeight).toBe('148px');
    expect(list.scrollTop).toBe(124);
    page.scrollY = 0; // and back: room 198
    frame();
    expect(list.scrollTop).toBe(74);
  });

  it('sets nothing on an open list that is not displayed, and fits it again when it is shown', async () => {
    const { list, open, written } = build();
    page.listBottomAtTop = 200;
    await open('pointer');
    expect(list.style.maxHeight).toBe('148px');
    page.hidden = true; // the window made narrower than 768 pixels while it is open
    frame();
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu');
    frame();
    expect(list.getAttribute('style')).toBe(written);
    page.hidden = false;
    frame();
    expect(list.style.maxHeight).toBe('148px');
  });

  it('watches nothing once the list is closed (no frame asked for), and adds no window listener', async () => {
    const { open } = build();
    page.listBottomAtTop = 200;
    const add = jest.spyOn(window, 'addEventListener');
    await open('pointer');
    expect(frames.size).toBe(1);
    frame();
    expect(frames.size).toBe(1);
    await open('pointer', false);
    expect(frames.size).toBe(0);
    expect(add).not.toHaveBeenCalled();
  });

  it('in Firefox the scrolling list is taken out of the Tab order, and given back on close', async () => {
    expect(scrollerIsTabStop('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:128.0) Gecko/20100101 Firefox/128.0')).toBe(true);
    expect(scrollerIsTabStop('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')).toBe(false);
    expect(scrollerIsTabStop('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')).toBe(false);
    jest.spyOn(listFitBrowser, 'scrollerIsTabStop').mockReturnValue(true);
    const { list, open } = build();
    page.listBottomAtTop = 200;
    await open('pointer');
    expect(list.getAttribute('tabindex')).toBe('-1');
    await open('pointer', false);
    expect(list.hasAttribute('tabindex')).toBe(false);
  });

  it('keeps the list below a part of the banner that hangs below it over the list, not one beside it', async () => {
    const { fixture, list, open } = build();
    const hang = fixture.nativeElement.querySelector('.hang') as HTMLElement;
    page.listBottomAtTop = 200; // room 148 below the banner
    page.hang = { left: 1200, right: 1400, bottom: 73 }; // beside the list (0 to 160)
    await open('pointer');
    expect(list.style.maxHeight).toBe('148px');
    page.hang = { left: 100, right: 300, bottom: 73 }; // over its right end
    frame();
    expect(list.style.maxHeight).toBe('127px');
    hang.style.visibility = 'hidden';
    frame();
    expect(list.style.maxHeight).toBe('148px');
    await open('pointer', false);
    hang.style.visibility = '';
    // A list that fits under the banner, but not under the part hanging over it, is limited too.
    page.listBottomAtTop = 330; // room 278 under the banner, 257 under the part; list 272
    await open('pointer');
    expect(list.style.maxHeight).toBe('257px');
  });

  it('a tooltip of the banner hanging over a list that fits changes nothing (R1), nor does a part at opacity 0', async () => {
    const { fixture, list, open } = build();
    const hang = fixture.nativeElement.querySelector('.hang') as HTMLElement;
    page.listBottomAtTop = 400; // room 348 under the banner, list 272
    page.tip = { left: 50, right: 120, bottom: 181 }; // room 219 under the tooltip
    const before = list.outerHTML;
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    frame();
    expect(list.outerHTML).toBe(before);
    await open('pointer', false);
    // A part of the banner that hangs over the list but is transparent (opacity 0, on it or on a parent).
    page.tip = null;
    page.hang = { left: 50, right: 120, bottom: 181 };
    hang.style.opacity = '0';
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    hang.style.opacity = '';
    frame();
    expect(list.style.maxHeight).toBe('219px');
  });

  it('after a keyboard opening under a fading tooltip the page is scrolled only as far as the banner needs (R5)', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 600; page.scrollY = 520; // room 28 under the banner, four entries need 116
    page.tip = { left: 50, right: 120, bottom: 181 };
    await open('key');
    expect((window.scrollBy as jest.Mock).mock.calls[0][0].top).toBe(-88);
    expect(list.style.maxHeight).toBe('116px');
  });

  it('puts the scrollbar on the left side of a scrolling list that reaches past the window, only then (R2)', async () => {
    const { list, open, written } = build();
    const width = jest.spyOn(listFitBrowser, 'viewportWidth').mockReturnValue(1400);
    page.listBottomAtTop = 200;
    await open('pointer');
    expect(list.classList.contains('a11y-list-scrollbar-left')).toBe(false);
    await open('pointer', false);
    // The window ends at 150; the list runs from 0 to 160 (its right border from 159).
    width.mockReturnValue(150);
    await open('pointer');
    expect(list.style.maxHeight).toBe('148px');
    expect(list.classList.contains('a11y-list-scrollbar-left')).toBe(true);
    expect(list.style.width).toBe('');
    // The window made wider while it is open: the scrollbar goes back to the right.
    width.mockReturnValue(1400);
    page.scrollY = 1;
    frame();
    expect(list.classList.contains('a11y-list-scrollbar-left')).toBe(false);
    width.mockReturnValue(150);
    page.scrollY = 0;
    frame();
    expect(list.classList.contains('a11y-list-scrollbar-left')).toBe(true);
    await open('pointer', false);
    expect(list.className).toBe('dropdown-menu');
    expect(list.getAttribute('style')).toBe(written);
    // A list that fits is left alone, also when it reaches past the window.
    page.listBottomAtTop = 400;
    const before = list.outerHTML;
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    await open('pointer', false);
    // With an always-shown scrollbar that would cut the text off, the extra width goes to the left: the entries
    // stay where they were.
    page.listBottomAtTop = 200;
    Object.defineProperty(list, 'clientWidth', { configurable: true, get: () => (list.style.overflowY === 'auto' ? 143 : 158) });
    Object.defineProperty(list, 'scrollWidth', { configurable: true, get: () => 155 });
    await open('pointer');
    expect(list.classList.contains('a11y-list-scrollbar-left')).toBe(true);
    expect(list.style.width).toBe('175px');
    expect(list.style.left).toBe('-15px');
    await open('pointer', false);
    expect(list.getAttribute('style')).toBe(written);
  });

  it('widens the list by an always-shown scrollbar that would cut the text off', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 200;
    Object.defineProperty(list, 'offsetWidth', { configurable: true, get: () => 160 });
    Object.defineProperty(list, 'clientWidth', { configurable: true, get: () => (list.style.overflowY === 'auto' ? 143 : 158) });
    Object.defineProperty(list, 'scrollWidth', { configurable: true, get: () => 155 });
    await open('pointer');
    expect(list.style.width).toBe('175px');
    expect(list.style.maxHeight).toBe('148px');
    // Made wider, it reaches under a part of the banner that was beside it.
    await open('pointer', false);
    page.hang = { left: 165, right: 300, bottom: 73 };
    await open('pointer');
    expect(list.style.width).toBe('175px');
    expect(list.style.maxHeight).toBe('127px');
    frame();
    expect(list.style.maxHeight).toBe('127px');
  });
});
