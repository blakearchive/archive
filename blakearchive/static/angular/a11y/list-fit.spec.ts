import { Component } from '@angular/core';
import { NgFor } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { RING_REACH, listFitHeight, listFitWidth, listRingCut, listRoomScroll, listShiftLeft } from './list-fit';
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
  // /copy/songsie.b at 1024 wide (measured on the old site): the list runs from 799.28 to 1072.78, the window without
  // the page's scrollbar ends at 1009 (63.78 past it). Whole numbers below unless a fraction is the point.
  it('is 0 when the list lies inside the window, also when it ends exactly at its edge (E2)', () => {
    expect(listShiftLeft({ left: 799, right: 1007.4, viewportWidth: 1009 })).toBe(0);
    expect(listShiftLeft({ left: 799, right: 1009, viewportWidth: 1009 })).toBe(0);
    expect(listShiftLeft({ left: 799, right: 1009.005, viewportWidth: 1009 })).toBe(0);
  });

  it('is exactly as far as the list runs past the edge, no more (E1)', () => {
    expect(listShiftLeft({ left: 799, right: 1073, viewportWidth: 1009 })).toBe(64);
    expect(listShiftLeft({ left: 799.28, right: 1073.5, viewportWidth: 1009 })).toBe(64.5);
    // A fraction is rounded up to the browser's layout unit (1/64 px), never down: the list ends at the edge, not
    // a fraction past it.
    expect(listShiftLeft({ left: 799.28, right: 1072.78, viewportWidth: 1009 })).toBe(63.78125);
    expect(listShiftLeft({ left: 799, right: 1009.3, viewportWidth: 1009 })).toBe(0.3125);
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

describe('listRingCut (D24, the focus ring at the window\'s edge)', () => {
  // /copy/songsie.b at 1400, 1153 and 1024 wide (measured on 8013): the list 1047.28-1320.78 (cw 1385), 863.78-1137.28
  // (cw 1138, not moved), 735.5-1009 (cw 1009, moved).
  it('is false when the list lies inside the window by the ring\'s reach (4 px) or more on both sides', () => {
    expect(RING_REACH).toBe(4);
    expect(listRingCut({ left: 1047.28, right: 1320.78, viewportWidth: 1385 })).toBe(false);
    expect(listRingCut({ left: 4, right: 1005, viewportWidth: 1009 })).toBe(false);
  });

  it('is true when it ends at the edge (a moved list)', () => {
    expect(listRingCut({ left: 735.5, right: 1009, viewportWidth: 1009 })).toBe(true);
  });

  it('is true when it ends less than the reach inside the edge (not moved)', () => {
    expect(listRingCut({ left: 863.78, right: 1137.28, viewportWidth: 1138 })).toBe(true);
    expect(listRingCut({ left: 800, right: 1005.01, viewportWidth: 1009 })).toBe(true);
  });

  it('is true on the left side the same way (a window narrower than the list)', () => {
    expect(listRingCut({ left: 0, right: 160, viewportWidth: 150 })).toBe(true);
    expect(listRingCut({ left: 3.5, right: 163.5, viewportWidth: 1009 })).toBe(true);
  });
});

@Component({
  standalone: true,
  imports: [ListFitDirective, NgFor],
  template: `
    <nav class="navbar-fixed-top" style="position:fixed;top:0"><span class="wrap"><span class="hang" style="background-color:#eee"></span></span><span class="label">100 DPI</span><div class="tooltip bottom fade"><div class="tooltip-inner" style="background-color:#000">Reading Mode</div></div></nav>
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

describe('ListFitDirective (D23, D24)', () => {
  const ENTRY = 26;
  const FRAME = 12; // padding 5 + 5, border 1 + 1
  // A box below the banner's top: it starts at the banner's bottom edge unless top is given.
  type Part = { left: number; right: number; bottom: number; top?: number };
  let page: {
    scrollY: number; listBottomAtTop: number; banner: number; innerHeight: number; hang: Part | null; tip: Part | null; hidden?: boolean;
    // A label of the banner that draws only its text (as the DPI switch's labels): its box, and where its text is drawn
    // (16 high unless top is given).
    label?: Part | null; labelText?: Part | null;
    // The banner's top edge (0 unless given: the banner then reaches from bannerTop to banner); the boxes of other
    // elements; where the texts of the banner are drawn, by their words (before labelText).
    bannerTop?: number; boxes?: Map<Element, Part>; texts?: Record<string, Part>;
    // D24: where the list's left border lies by itself; how much wider the browser makes it once it scrolls (Chrome
    // widens a box sized by its content by its scrollbar); the window's width; the page's vertical scrollbar
    // (always, never, or only while the page also scrolls sideways: a page a few pixels shorter than the window).
    listLeft: number; barMove: number; listW: number; grow: number; win: number; vbar: 'always' | 'never' | 'withH'; bars: boolean;
  };
  /** The window's width without the page's vertical scrollbar, as a browser lays it out (from the state before). */
  let viewport: () => number;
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
    // The list lies 20 px from the window's left edge (further in than the focus ring's reach) unless a test says
    // otherwise.
    page = { scrollY: 0, listBottomAtTop: 861, banner: 52, innerHeight: 900, hang: null, tip: null, listLeft: 20, barMove: 0, listW: 160, grow: 0, win: 1400, vbar: 'never', bars: false };
    viewport = () => page.win;
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => page.scrollY });
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => page.innerHeight });
    (window as any).scrollBy = jest.fn((o: ScrollToOptions) => { page.scrollY += o.top || 0; });
    frames = new Map();
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { frames.set(++frameIds, cb); return frameIds; });
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => { frames.delete(id); });
    jest.spyOn(listFitBrowser, 'viewportWidth').mockImplementation(() => viewport());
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
    const rect = (top: number, h: number, w = 160, left = 0) => ({ top, bottom: top + h, height: h, left, right: left + w, width: w, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
    const partRect = (p: Part) => rect(p.top ?? page.banner, p.bottom - (p.top ?? page.banner), p.right - p.left, p.left);
    const listWidth = () => parseFloat(list.style.width) || page.listW + (list.style.overflowY === 'auto' ? page.grow : 0);
    // Reading Mode's bar is centred: without the page's vertical scrollbar it lies page.barMove further right.
    const listLeft = () => page.listLeft + (page.bars ? 0 : page.barMove) + (parseFloat(list.style.left) || 0);
    // The page's scrollbars, laid out as a browser does: starting from the state they were in, a horizontal one while
    // the list runs past the window, and with it a vertical one where the page needs it only then (vbar 'withH').
    viewport = () => {
      for (let i = 0; i < 3; i++) {
        const inner = page.win - (page.bars ? 15 : 0);
        const sideways = !page.hidden && listLeft() + listWidth() > inner + 0.01;
        const bars = page.vbar === 'always' || (page.vbar === 'withH' && sideways);
        if (bars === page.bars) {
          break;
        }
        page.bars = bars;
      }
      return page.win - (page.bars ? 15 : 0);
    };
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this === list) {
        // Not displayed (the bar is hidden below 768 pixels): a box of nothing at 0,0.
        viewport(); // reading a box lays the page out first, its scrollbars too
        return page.hidden ? rect(0, 0, 0) : rect(bottom() - height(), height(), listWidth(), listLeft());
      }
      if (this === nav) {
        return rect(page.bannerTop ?? 0, page.banner - (page.bannerTop ?? 0), 1400);
      }
      const box = page.boxes?.get(this);
      if (box) {
        return partRect(box);
      }
      if (this === toggle) {
        return rect(bottom() + 2, 21);
      }
      // A part of the banner drawn below it (as the 100/300 DPI switch is), and a tooltip of the banner hanging
      // below it (as the R button's does, measured 45 to 181 at 991 pixels).
      const h = this.classList.contains('hang') ? page.hang
        : this.classList.contains('label') ? page.label ?? null
        : this.classList.contains('tooltip') || this.classList.contains('tooltip-inner') ? page.tip : null;
      if (h) {
        return partRect(h);
      }
      return this.tagName === 'LI' ? rect(0, ENTRY) : rect(0, 0);
    });
    jest.spyOn(listFitBrowser, 'textRects').mockImplementation(node => {
      const t = page.texts?.[(node.textContent || '').trim()]
        ?? (node.parentElement?.classList.contains('label') ? page.labelText : null);
      return t ? [partRect({ ...t, top: t.top ?? t.bottom - 16 })] : [];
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
    // At once, whatever scroll-behavior the page sets: the list is measured again right after.
    expect((window.scrollBy as jest.Mock).mock.calls[0][0].behavior).toBe('instant');
    expect((window.scrollBy as jest.Mock).mock.calls[0][0].left).toBe(0);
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
    page.hang = { left: 1200, right: 1400, bottom: 73 }; // beside the list (20 to 180)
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

  it('counts a part of the banner down to where it is drawn: a label that draws only its text, to its text (the DPI switch)', async () => {
    const { fixture, list, open } = build();
    const label = fixture.nativeElement.querySelector('.label') as HTMLElement;
    page.listBottomAtTop = 330; // room 278 under the banner, list 272
    page.hang = { left: 100, right: 300, bottom: 56 }; // the switch's button, drawn to 56: room 274, the list fits
    page.label = { left: 110, right: 160, bottom: 63 }; // its label's box ends 7 px lower (room 267), drawing nothing there
    page.labelText = { left: 112, right: 158, bottom: 54 }; // its text is drawn inside the button
    const before = list.outerHTML;
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    frame();
    expect(list.outerHTML).toBe(before);
    // Its text drawn lower than the button counts (room 268 under it: the list no longer fits); the list that has to
    // scroll then stops below the label's box, which takes clicks there (room 267).
    page.labelText = { left: 112, right: 158, bottom: 62 };
    frame();
    expect(list.style.maxHeight).toBe('267px');
    await open('pointer', false);
    page.labelText = { left: 112, right: 158, bottom: 54 };
    // A list that does not fit under the switch as drawn stops below the label's box, not at the drawn switch: a click
    // there would go to the switch.
    page.listBottomAtTop = 300; // room 244 under the drawn switch, 237 under the label's box
    await open('pointer');
    expect(list.style.maxHeight).toBe('237px');
    await open('pointer', false);
    // A label that takes no clicks (pointer-events none) covers only what it draws.
    label.style.pointerEvents = 'none';
    await open('pointer');
    expect(list.style.maxHeight).toBe('244px');
    await open('pointer', false);
    label.style.pointerEvents = '';
    page.listBottomAtTop = 330;
    page.labelText = { left: 112, right: 158, bottom: 54 };
    // A label that draws its box itself (a background, a border) counts to the end of its box.
    label.style.backgroundColor = '#fff';
    await open('pointer');
    expect(list.style.maxHeight).toBe('267px');
    await open('pointer', false);
    label.style.backgroundColor = 'rgba(0, 0, 0, 0)';
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    await open('pointer', false);
    label.style.backgroundColor = '';
    label.style.borderBottom = '1px solid #ccc';
    await open('pointer');
    expect(list.style.maxHeight).toBe('267px');
  });

  it('after a keyboard opening under the DPI switch the page makes room for four entries below what takes clicks (R5)', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 600; page.scrollY = 520; // the list's bottom at 80
    page.hang = { left: 100, right: 300, bottom: 56 }; // the switch's button
    page.label = { left: 110, right: 160, bottom: 63 }; // its label's box (takes clicks), text drawn inside the button
    page.labelText = { left: 112, right: 158, bottom: 54 };
    await open('key');
    expect((window.scrollBy as jest.Mock).mock.calls[0][0].top).toBe(-99); // four entries 116 - room 17
    expect(list.style.maxHeight).toBe('116px');
  });

  it('a part of the banner cut off by a clip counts only down to the clip (overflow of a parent that holds it, clip)', async () => {
    const { fixture, list, open } = build();
    const wrap = fixture.nativeElement.querySelector('.wrap') as HTMLElement; // its box: 0 high at the window's top
    const hang = fixture.nativeElement.querySelector('.hang') as HTMLElement;
    const label = fixture.nativeElement.querySelector('.label') as HTMLElement;
    page.listBottomAtTop = 330; // room 278 under the banner, list 272
    page.hang = { left: 100, right: 300, bottom: 181 };
    wrap.style.overflow = 'hidden';
    const before = list.outerHTML;
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    await open('pointer', false);
    // Placed absolutely, the part is not held by a parent that is not positioned: it is drawn, and counts.
    hang.style.position = 'absolute';
    await open('pointer');
    expect(list.style.maxHeight).toBe('149px');
    await open('pointer', false);
    // The parent positioned holds it again.
    wrap.style.position = 'relative';
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    await open('pointer', false);
    page.hang = null;
    // Text cut off by its own overflow (a box ending at 53), and text clipped away as by .sr-only.
    page.label = { left: 110, right: 160, bottom: 53 };
    page.labelText = { left: 112, right: 158, bottom: 70 };
    label.style.overflow = 'hidden';
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    await open('pointer', false);
    label.style.overflow = '';
    label.style.position = 'absolute';
    label.style.clip = 'rect(0px, 0px, 0px, 0px)';
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    await open('pointer', false);
    label.style.clip = '';
    await open('pointer');
    expect(list.style.maxHeight).toBe('260px');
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
    await open('pointer', false);
    // Transparent through a parent inside the banner.
    (fixture.nativeElement.querySelector('.wrap') as HTMLElement).style.opacity = '0';
    await open('pointer');
    expect(list.outerHTML).toBe(before);
  });

  it('leaves a11y-ring-inset alone when the list already had it for another reason', async () => {
    const { list, open, written } = build();
    list.classList.add('a11y-ring-inset');
    page.listBottomAtTop = 200; // it scrolls
    page.listLeft = 900; page.win = 1024; // and is moved
    await open('pointer');
    expect(list.style.maxHeight).toBe('148px');
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    page.scrollY = -200; // fits again, only moved
    frame();
    page.win = 1400; // inside the window: nothing of ours left
    frame();
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    await open('pointer', false);
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
  });

  it('after a keyboard opening under a fading tooltip the page is scrolled only as far as the banner needs (R5)', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 600; page.scrollY = 520; // room 28 under the banner, four entries need 116
    page.tip = { left: 50, right: 120, bottom: 181 };
    await open('key');
    expect((window.scrollBy as jest.Mock).mock.calls[0][0].top).toBe(-88);
    expect(list.style.maxHeight).toBe('116px');
  });

  describe('the banner over the list, part by part (D23: down to what is drawn, and what takes clicks)', () => {
    // The list is 272 high and hangs from 330 (page.listBottomAtTop) unless a test says otherwise: under the banner's
    // own box (52) it has 278 and fits; it fits under anything drawn down to 58.5 at most. A list that does not fit
    // gets the room below what is drawn or takes clicks over it. The list lies from 20 to 180.
    /** Opens the list with the mouse, gives what it got ('unchanged', or its max-height), and closes it again. */
    const result = async (t: ReturnType<typeof build>) => {
      const before = t.list.outerHTML;
      await t.open('pointer');
      const got = t.list.outerHTML === before ? 'unchanged' : t.list.style.maxHeight || 'changed: ' + t.list.outerHTML;
      await t.open('pointer', false);
      return got;
    };
    const part = (t: ReturnType<typeof build>, selector: string) => t.fixture.nativeElement.querySelector(selector) as HTMLElement;

    it('a part that draws its box itself counts to the end of its box: a background image or a colour that shows, a shadow, a border on any side', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 330;
      page.label = { left: 110, right: 160, bottom: 63 }; // its box, taking clicks down to 63
      page.labelText = { left: 112, right: 158, bottom: 54 }; // its text, drawn above that
      expect(await result(t)).toBe('unchanged');
      const draws: Array<[string, (s: CSSStyleDeclaration) => void]> = [
        ['a background image', s => { s.backgroundImage = 'url(icon.png)'; }],
        ['a background colour half transparent', s => { s.backgroundColor = 'rgba(255, 255, 0, 0.5)'; }],
        ['a shadow', s => { s.boxShadow = '0 1px 2px #000'; }],
        ['a border on top', s => { s.borderTop = '1px solid #ccc'; }],
        ['a border on the right', s => { s.borderRight = '1px solid #ccc'; }],
        ['a border at the bottom', s => { s.borderBottom = '1px solid #ccc'; }],
        ['a border on the left', s => { s.borderLeft = '1px solid #ccc'; }],
        // (One device pixel at a device pixel ratio of 2.)
        ['a border thinner than a pixel', s => { s.borderBottom = '0.5px solid #ccc'; }]
      ];
      for (const [what, set] of draws) {
        label.removeAttribute('style');
        set(label.style);
        expect([what, await result(t)]).toEqual([what, '267px']);
      }
    });

    it('a part whose box draws nothing counts only its text: not a border of style hidden or none, transparent or 0 wide, nor a transparent background', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 330;
      page.label = { left: 110, right: 160, bottom: 63 };
      const drawsNothing: Array<[string, (s: CSSStyleDeclaration) => void]> = [
        // (A browser gives a border of style hidden a computed width of 0 as well; jsdom keeps the width written, so
        // here the style decides. jsdom keeps no border of style none at all.)
        ['a border of style hidden', s => { s.borderBottom = '1px hidden #ccc'; }],
        // (A border given no style is of style none, the initial value: a browser computes its width as 0; jsdom keeps
        // the width written and gives the style as empty.)
        ['a border with a width and a colour but no style', s => { s.borderBottomWidth = '1px'; s.borderBottomColor = '#ccc'; }],
        ['a transparent border', s => { s.borderBottom = '1px solid transparent'; }],
        ['a border 0 wide', s => { s.borderBottom = '0px solid #ccc'; }],
        ['a transparent background', s => { s.backgroundColor = 'transparent'; }],
        ['a background with an alpha of 0', s => { s.backgroundColor = 'rgba(0, 0, 255, 0)'; }]
      ];
      for (const [what, set] of drawsNothing) {
        label.removeAttribute('style');
        set(label.style);
        // Its text drawn inside the button: nothing of the part over the list is drawn below 52, the list fits.
        page.labelText = { left: 112, right: 158, bottom: 54 };
        expect([what, 'text to 54', await result(t)]).toEqual([what, 'text to 54', 'unchanged']);
        // Its text drawn down to 62 counts (room 268: the list does not fit); it stops below the box that takes clicks.
        page.labelText = { left: 112, right: 158, bottom: 62 };
        expect([what, 'text to 62', await result(t)]).toEqual([what, 'text to 62', '267px']);
      }
    });

    it('an image, an icon in SVG, a form field or another element that draws its own content counts to the end of its box; a component\'s element named like one does not', async () => {
      const t = build();
      const nav = part(t, 'nav');
      page.listBottomAtTop = 330;
      page.boxes = new Map();
      for (const tag of ['img', 'svg', 'canvas', 'video', 'iframe', 'embed', 'object', 'input', 'select', 'textarea']) {
        const el = tag === 'svg' ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : document.createElement(tag);
        // Without a background or border of its own (jsdom gives form fields a white background and a border).
        (el as HTMLElement).style.backgroundColor = 'transparent';
        (el as HTMLElement).style.borderWidth = '0px';
        nav.appendChild(el);
        page.boxes.set(el, { left: 110, right: 160, bottom: 63 });
        expect([tag, await result(t)]).toEqual([tag, '267px']);
        el.remove();
      }
      // The element of a component (drawing nothing itself) whose name holds the name of one, at its end or its start.
      for (const name of ['search-input', 'img-viewer']) {
        const host = document.createElement(name);
        nav.appendChild(host);
        page.boxes.set(host, { left: 110, right: 160, bottom: 63 });
        expect([name, await result(t)]).toEqual([name, 'unchanged']);
        host.remove();
      }
    });

    it('content of ::before or ::after (an icon font\'s glyph) is drawn: the part counts to the end of its box; content none or normal draws nothing', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 330;
      page.label = { left: 110, right: 160, bottom: 63 };
      page.labelText = { left: 112, right: 158, bottom: 54 };
      // jsdom computes no style for ::before and ::after: the directive's calls for them on this label are answered
      // here with the content a browser gives; every other call goes to jsdom. Restored at the end of the test.
      let content: Record<string, string> = {};
      const real = window.getComputedStyle;
      const spy = jest.spyOn(window, 'getComputedStyle').mockImplementation((el: Element, pseudo?: string | null) =>
        el === label && pseudo ? ({ content: content[pseudo] ?? 'none' } as unknown as CSSStyleDeclaration) : real(el, pseudo));
      const cases: Array<[Record<string, string>, string]> = [
        [{ '::before': '"\\e080"', '::after': 'none' }, '267px'],
        [{ '::before': 'none', '::after': '"x"' }, '267px'],
        [{ '::before': 'none', '::after': 'normal' }, 'unchanged'],
        [{ '::before': 'normal', '::after': 'none' }, 'unchanged']
      ];
      for (const [c, expected] of cases) {
        content = c;
        expect([c, await result(t)]).toEqual([c, expected]);
      }
      spy.mockRestore();
    });

    it('a part that draws only its text counts down to its text where it is drawn over the list and seen: not a transparent text, blank space, text beside the list or touching its side, nor a line of no height', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 330;
      page.label = { left: 0, right: 400, bottom: 63 }; // a box over the whole list, taking clicks down to 63
      const over = { left: 112, right: 158, bottom: 62 }; // its text over the list, drawn down to 62: room 268
      page.labelText = over;
      expect(await result(t)).toBe('267px');
      // Text in a colour that shows, also one whose last component is 0 (black, yellow) or half transparent.
      for (const colour of ['rgb(0, 0, 0)', 'rgb(255, 255, 0)', 'rgba(0, 0, 0, 0.5)']) {
        label.style.color = colour;
        expect([colour, getComputedStyle(label).color, await result(t)]).toEqual([colour, colour, '267px']);
      }
      const unseen: Array<[string, () => void]> = [
        ['text in a transparent colour', () => { label.style.color = 'transparent'; }],
        ['text in a colour with an alpha of 0', () => { label.style.color = 'rgba(0, 0, 0, 0)'; }],
        ['blank space only', () => { label.textContent = '   '; }],
        ['text beside the list', () => { page.labelText = { left: 200, right: 240, bottom: 62 }; }],
        ['text that ends where the list begins', () => { page.labelText = { left: 0, right: 20, bottom: 62 }; }],
        ['text that begins where the list ends', () => { page.labelText = { left: 180, right: 220, bottom: 62 }; }],
        ['a line of no height', () => { page.labelText = { left: 112, right: 158, top: 62, bottom: 62 }; }]
      ];
      for (const [what, set] of unseen) {
        label.removeAttribute('style');
        label.textContent = '100 DPI';
        page.labelText = over;
        set();
        expect([what, await result(t)]).toEqual([what, 'unchanged']);
      }
    });

    it('texts of a part drawn in another order than written (a column reversed) count down to the lowest; text drawn below the part\'s box counts down to the text, also for a list that has to scroll', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 330;
      page.label = { left: 110, right: 160, bottom: 63 };
      label.textContent = '';
      label.append(document.createTextNode('100'), document.createTextNode('DPI'));
      page.texts = { '100': { left: 112, right: 158, bottom: 62 }, DPI: { left: 112, right: 158, top: 40, bottom: 56 } };
      expect(await result(t)).toBe('267px');
      // The lowest text written last.
      label.prepend(label.lastChild!);
      expect(label.textContent).toBe('DPI100');
      expect(await result(t)).toBe('267px');
      // Its text drawn down to 70, below its box (63): a list that has to scroll stops below the text.
      page.texts = { '100': { left: 112, right: 158, bottom: 70 } };
      page.listBottomAtTop = 300;
      expect(await result(t)).toBe('230px');
    });

    it('text in an element of its own counts for that element, not for the part that holds it; clipped away (.sr-only in a label) it counts nowhere', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 330;
      page.label = { left: 110, right: 160, bottom: 56 }; // the label's box, drawing nothing, ends at 56: room 274
      label.textContent = '';
      const sr = document.createElement('span');
      sr.textContent = '100 DPI';
      label.appendChild(sr);
      // The span's box 1 pixel square (as .sr-only makes it), its text drawn down to 62 over the list (room 268).
      page.boxes = new Map([[sr, { left: 112, right: 113, top: 55, bottom: 56 }]]);
      page.texts = { '100 DPI': { left: 112, right: 158, bottom: 62 } };
      expect(await result(t)).toBe('268px');
      // Placed absolutely, it is still drawn.
      sr.style.position = 'absolute';
      expect(await result(t)).toBe('268px');
      // Clipped away as by .sr-only: nothing of it is drawn or takes clicks, and its text is not the label's text.
      sr.style.clip = 'rect(0px, 0px, 0px, 0px)';
      expect(await result(t)).toBe('unchanged');
    });

    it('text cut off by the part\'s own overflow counts down to the inside of its bottom border', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 333; // room 273 under 60, 270 under 63
      page.label = { left: 110, right: 160, bottom: 63 };
      page.labelText = { left: 112, right: 158, bottom: 70 };
      label.style.overflow = 'hidden';
      expect(await result(t)).toBe('270px');
      label.style.borderBottom = '3px solid transparent'; // its text cut off at 60
      expect(await result(t)).toBe('unchanged');
    });

    it('a clip of the part itself: what it leaves counts down to its end, also for clicks; a clip that leaves nothing over the list (empty, no height, beside the list or touching its side) leaves nothing, wherever the part lies', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 330;
      label.style.position = 'absolute';
      page.label = { left: 0, right: 300, top: 60, bottom: 90 };
      page.labelText = { left: 112, right: 158, bottom: 85 };
      expect(await result(t)).toBe('240px');
      const clips: Array<[string, string]> = [
        ['rect(0px, 300px, 5px, 0px)', '265px'], // a strip from 60 to 65
        ['rect(0px, 300px, 5.5px, 0px)', '264px'], // to 65.5: room 264.5, a whole pixel less
        ['rect(0px, 300px, 5.4px, 0px)', '264px'], // to 65.4: room 264.6 (the edge is not rounded to 65)
        ['rect(0px, 300px, 30px, 150px)', '240px'], // 150 to 300: over the list's end (150 to 180)
        ['rect(0px, 0px, 0px, 0px)', 'unchanged'],
        ['rect(10px, 300px, 10px, 0px)', 'unchanged'],
        ['rect(0px, 20px, 30px, 0px)', 'unchanged'], // 0 to 20: it ends where the list begins
        ['rect(0px, 300px, 30px, 180px)', 'unchanged'] // 180 to 300: it begins where the list ends
      ];
      for (const [clip, expected] of clips) {
        label.style.clip = clip;
        expect([clip, label.style.clip, await result(t)]).toEqual([clip, clip, expected]);
      }
    });

    it('the property clip cuts only a part placed absolutely or fixed', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 330;
      page.label = { left: 110, right: 160, bottom: 63 };
      page.labelText = { left: 112, right: 158, bottom: 62 };
      label.style.clip = 'rect(0px, 0px, 0px, 0px)';
      expect(await result(t)).toBe('267px'); // in the flow: not cut
      label.style.position = 'fixed';
      expect(await result(t)).toBe('unchanged');
      label.style.position = 'absolute';
      expect(await result(t)).toBe('unchanged');
    });

    it('the clip is read as the browser writes it: with commas or spaces between the edges, auto for an edge of the box itself', async () => {
      const t = build();
      const label = part(t, '.label');
      page.listBottomAtTop = 330;
      label.style.position = 'absolute';
      // jsdom keeps no clip with auto or without commas: the directive's call for this label's own style is answered
      // with jsdom's style and the clip given here; every other call goes to jsdom. Restored at the end of the test.
      let clip = '';
      const real = window.getComputedStyle;
      const spy = jest.spyOn(window, 'getComputedStyle').mockImplementation((el: Element, pseudo?: string | null) => {
        const cs = real(el, pseudo);
        if (el === label && !pseudo) {
          Object.defineProperty(cs, 'clip', { value: clip });
        }
        return cs;
      });
      page.label = { left: 0, right: 300, top: 60, bottom: 90 };
      page.labelText = { left: 112, right: 158, bottom: 85 };
      const cases: Array<[string, string]> = [
        ['rect(0px 300px 5px 0px)', '265px'],
        ['rect(0px, auto, 5px, auto)', '265px'],
        ['rect(auto, auto, auto, auto)', '240px']
      ];
      for (const [c, expected] of cases) {
        clip = c;
        expect([c, await result(t)]).toEqual([c, expected]);
      }
      // A part higher than it is wide: auto at the bottom is its own bottom edge.
      page.label = { left: 100, right: 110, top: 60, bottom: 90 };
      page.labelText = { left: 100, right: 110, bottom: 85 };
      clip = 'rect(0px, auto, auto, 0px)';
      expect(await result(t)).toBe('240px');
      spy.mockRestore();
    });

    it('a parent that clips cuts off a part over the list entirely where it lies beside the list (or touches its side), and down to its own edge where it lies over it', async () => {
      const t = build();
      const wrap = part(t, '.wrap');
      page.listBottomAtTop = 330;
      page.hang = { left: 100, right: 300, bottom: 181 };
      page.boxes = new Map();
      wrap.style.overflow = 'hidden';
      const boxes: Array<[Part, string]> = [
        [{ left: 1200, right: 1400, top: 0, bottom: 181 }, 'unchanged'],
        [{ left: 0, right: 20, top: 0, bottom: 181 }, 'unchanged'],
        [{ left: 180, right: 400, top: 0, bottom: 181 }, 'unchanged'],
        [{ left: 0, right: 400, top: 0, bottom: 100 }, '230px']
      ];
      for (const [box, expected] of boxes) {
        page.boxes.set(wrap, box);
        expect([box, await result(t)]).toEqual([box, expected]);
      }
    });

    it('a parent that clips (overflow hidden, auto, scroll or clip; hidden, auto or scroll also in one direction only: the browser makes the other auto) cuts a part off at the inside of its bottom border', async () => {
      const t = build();
      const wrap = part(t, '.wrap');
      const hang = part(t, '.hang');
      page.listBottomAtTop = 330;
      page.hang = { left: 100, right: 300, bottom: 181 };
      page.boxes = new Map([[wrap, { left: 0, right: 400, top: 0, bottom: 100 }]]);
      // The parent's own box draws nothing and takes no clicks; the part takes clicks.
      wrap.style.borderBottom = '10px solid transparent';
      wrap.style.pointerEvents = 'none';
      hang.style.pointerEvents = 'auto';
      const cases: Array<['overflow' | 'overflowX' | 'overflowY', string]> = [];
      for (const value of ['hidden', 'auto', 'scroll']) {
        for (const overflow of ['overflow', 'overflowX', 'overflowY'] as const) {
          cases.push([overflow, value]);
        }
      }
      // (clip in one direction leaves the other visible, as the browser does not make it auto: only clip in both
      // directions is a case here.)
      cases.push(['overflow', 'clip']);
      for (const [overflow, value] of cases) {
        wrap.style.overflow = '';
        wrap.style.overflowX = '';
        wrap.style.overflowY = '';
        wrap.style[overflow] = value;
        expect([overflow, value, getComputedStyle(wrap)[overflow], await result(t)]).toEqual([overflow, value, value, '240px']);
      }
    });

    it('a parent\'s property clip cuts a part it holds down to the clip; a clip that leaves nothing over the list (empty, no height, beside it) cuts it off entirely', async () => {
      const t = build();
      const wrap = part(t, '.wrap');
      const hang = part(t, '.hang');
      page.listBottomAtTop = 330;
      page.hang = { left: 100, right: 300, bottom: 181 };
      page.boxes = new Map([[wrap, { left: 0, right: 400, top: 60, bottom: 90 }]]);
      wrap.style.position = 'absolute';
      wrap.style.pointerEvents = 'none';
      hang.style.pointerEvents = 'auto';
      const clips: Array<[string, string]> = [
        ['rect(0px, 400px, 20px, 0px)', '250px'], // down to 80
        ['rect(0px, 0px, 0px, 0px)', 'unchanged'],
        ['rect(10px, 400px, 10px, 0px)', 'unchanged'],
        ['rect(0px, 20px, 30px, 0px)', 'unchanged']
      ];
      for (const [clip, expected] of clips) {
        wrap.style.clip = clip;
        expect([clip, wrap.style.clip, await result(t)]).toEqual([clip, clip, expected]);
      }
    });

    it('a part placed fixed is not cut off by a parent that clips, nor one placed absolutely by a parent written position:static; a transparent parent makes either transparent', async () => {
      const t = build();
      const wrap = part(t, '.wrap'); // its box: 0 high at the window's top
      const hang = part(t, '.hang');
      page.listBottomAtTop = 330;
      page.hang = { left: 100, right: 300, bottom: 181 };
      wrap.style.overflow = 'hidden';
      hang.style.position = 'fixed';
      expect(await result(t)).toBe('149px');
      hang.style.position = 'absolute';
      wrap.style.position = 'static';
      expect(await result(t)).toBe('149px');
      wrap.style.overflow = '';
      wrap.style.position = '';
      wrap.style.opacity = '0';
      expect(await result(t)).toBe('unchanged');
      hang.style.position = 'fixed';
      expect(await result(t)).toBe('unchanged');
    });

    it('past a parent that is positioned, a part is held by the parents that hold that parent; past one that is not, the walk goes on to the parents further out', async () => {
      const t = build();
      const wrap = part(t, '.wrap');
      const hang = part(t, '.hang');
      // A parent around the parent, clipping (its box 0 high at the window's top).
      const outer = document.createElement('span');
      wrap.parentElement!.insertBefore(outer, wrap);
      outer.appendChild(wrap);
      outer.style.overflow = 'hidden';
      page.listBottomAtTop = 330;
      page.hang = { left: 100, right: 300, bottom: 181 };
      // Placed absolutely in a parent placed relatively, which lies in the flow of the one that clips.
      hang.style.position = 'absolute';
      wrap.style.position = 'relative';
      expect(await result(t)).toBe('unchanged');
      // In the flow of a parent placed fixed, which the one that clips does not hold.
      hang.style.position = '';
      wrap.style.position = 'fixed';
      expect(await result(t)).toBe('149px');
      // Placed absolutely in a parent that is not positioned: the parent around it that clips holds it when that one
      // is positioned, and not when it is not.
      hang.style.position = 'absolute';
      wrap.style.position = 'static';
      outer.style.position = 'relative';
      expect(await result(t)).toBe('unchanged');
      outer.style.position = 'static';
      expect(await result(t)).toBe('149px');
      // Placed fixed: a parent further out at opacity 0 still makes it transparent.
      outer.style.overflow = '';
      outer.style.position = '';
      wrap.style.position = '';
      hang.style.position = 'fixed';
      expect(await result(t)).toBe('149px');
      outer.style.opacity = '0';
      expect(await result(t)).toBe('unchanged');
    });

    it('a part that clips its own content still draws its border: it counts down to the end of its box', async () => {
      const t = build();
      const hang = part(t, '.hang');
      page.listBottomAtTop = 330;
      page.hang = { left: 100, right: 300, bottom: 181 };
      hang.style.overflow = 'hidden';
      hang.style.borderBottom = '4px solid #ccc';
      expect(await result(t)).toBe('149px');
    });

    it('a banner that is not fixed to the top of the window (below 768 pixels) leaves the room up to the window\'s top', async () => {
      const t = build();
      page.listBottomAtTop = 200;
      expect(await result(t)).toBe('148px');
      for (const position of ['static', 'relative', 'absolute']) {
        part(t, 'nav').style.position = position;
        expect([position, await result(t)]).toEqual([position, '200px']);
      }
    });

    it('a banner of no height draws nothing: the room reaches up to the window\'s top, wherever its box lies', async () => {
      const t = build();
      page.bannerTop = 30;
      page.banner = 30;
      page.listBottomAtTop = 200;
      expect(await result(t)).toBe('200px');
      // Half a pixel high, it is there.
      page.bannerTop = 51.5;
      page.banner = 52;
      expect(await result(t)).toBe('148px');
    });

    it('a popover passing over the banner changes nothing, as a tooltip does; the same box not a popover counts', async () => {
      const t = build();
      const nav = part(t, 'nav');
      page.listBottomAtTop = 330;
      const pop = document.createElement('div');
      pop.style.backgroundColor = '#fff';
      const content = document.createElement('div');
      content.textContent = 'Reading Mode';
      pop.appendChild(content);
      nav.appendChild(pop);
      page.boxes = new Map([[pop, { left: 50, right: 120, bottom: 181 }], [content, { left: 60, right: 110, bottom: 170 }]]);
      expect(await result(t)).toBe('149px');
      // Bootstrap's popover, shown on hover or focus, and what is inside it.
      pop.className = 'popover bottom';
      content.className = 'popover-content';
      expect(await result(t)).toBe('unchanged');
    });

    it('a banner moved up out of the window (as a banner that hides on scrolling) leaves the room up to the window\'s top, not above it', async () => {
      const t = build();
      page.bannerTop = -60;
      page.banner = -8;
      page.listBottomAtTop = 200;
      expect(await result(t)).toBe('200px');
      page.listBottomAtTop = 270; // 278 below the banner's box, but 270 in the window
      expect(await result(t)).toBe('270px');
    });

    it('a part of no width or no height draws nothing, and a part that only touches the list\'s side is not over it', async () => {
      const t = build();
      page.listBottomAtTop = 330;
      const parts: Array<[Part, string]> = [
        [{ left: 100, right: 300, bottom: 181 }, '149px'],
        [{ left: 100, right: 100, bottom: 181 }, 'unchanged'],
        [{ left: 100, right: 300, top: 181, bottom: 181 }, 'unchanged'],
        [{ left: 180, right: 300, bottom: 181 }, 'unchanged'],
        [{ left: 0, right: 20, bottom: 181 }, 'unchanged']
      ];
      for (const [p, expected] of parts) {
        page.hang = p;
        expect([p, await result(t)]).toEqual([p, expected]);
      }
    });

    it('follows a part that takes clicks over the list reaching lower or less low while it is open, though nothing drawn moves (next frame)', async () => {
      const { list, open } = build();
      page.listBottomAtTop = 300;
      page.hang = { left: 100, right: 300, bottom: 56 };
      page.label = { left: 110, right: 160, bottom: 63 };
      page.labelText = { left: 112, right: 158, bottom: 54 };
      await open('pointer');
      expect(list.style.maxHeight).toBe('237px');
      page.label = { left: 110, right: 160, bottom: 66 };
      frame();
      expect(list.style.maxHeight).toBe('234px');
      page.label = { left: 110, right: 160, bottom: 63 };
      frame();
      expect(list.style.maxHeight).toBe('237px');
    });

    it('in a browser that gives no boxes for a text (no getClientRects on a range, as jsdom), a part\'s text counts nowhere', async () => {
      const t = build();
      (listFitBrowser.textRects as jest.Mock).mockRestore(); // the directive's own textRects
      expect('getClientRects' in Range.prototype).toBe(false);
      page.listBottomAtTop = 300;
      page.label = { left: 110, right: 160, bottom: 63 }; // its box takes clicks down to 63
      expect(await result(t)).toBe('237px');
    });

    it('where the browser gives the boxes of a text, the part counts down to them: to its lowest line, and only the text itself', async () => {
      const t = build();
      const label = part(t, '.label');
      (listFitBrowser.textRects as jest.Mock).mockRestore(); // the directive's own textRects
      page.listBottomAtTop = 330;
      page.label = { left: 110, right: 160, bottom: 56 };
      // jsdom lays nothing out and has no Range.getClientRects: here a range gives the lines of the text it holds (by
      // that text). The label's text is drawn from 46 to 62. Taken away at the end of the test.
      const line = (top: number, bottom: number) => ({ top, bottom, height: bottom - top, left: 112, right: 158, width: 46, x: 112, y: top, toJSON: () => ({}) }) as DOMRect;
      let lines: Record<string, DOMRect[]> = { '100 DPI': [line(46, 62)] };
      Object.defineProperty(Range.prototype, 'getClientRects', {
        configurable: true,
        value: function (this: Range) { return lines[this.toString()] ?? []; }
      });
      try {
        expect(await result(t)).toBe('268px');
        // A text of two lines, the lower one second.
        lines = { '100 DPI': [line(30, 46), line(46, 62)] };
        expect(await result(t)).toBe('268px');
        // The lower line given first (as for a text in two columns): every line counts, not only the last one given.
        lines = { '100 DPI': [line(46, 62), line(30, 46)] };
        expect(await result(t)).toBe('268px');
        // The label holds a text of its own and an element clipped away as by .sr-only (1 pixel square), whose text's
        // lines lie down to 90: the label's text is measured by itself, not with the rest of the label.
        const sr = document.createElement('span');
        sr.textContent = 'hidden';
        sr.style.position = 'absolute';
        sr.style.clip = 'rect(0px, 0px, 0px, 0px)';
        label.appendChild(sr);
        page.boxes = new Map([[sr, { left: 112, right: 113, top: 55, bottom: 56 }]]);
        lines = { '100 DPI': [line(46, 62)], hidden: [line(74, 90)], '100 DPIhidden': [line(46, 62), line(74, 90)] };
        expect(await result(t)).toBe('268px');
      } finally {
        delete (Range.prototype as unknown as { getClientRects?: unknown }).getClientRects;
      }
    });
  });

  // D24. The list runs from page.listLeft (its own place) for 160 pixels; the window is page.win wide.
  it('moves a list that fits but runs past the window exactly that far left, draws the ring inside, and sets nothing else (E1, E2)', async () => {
    const { list, open, written } = build();
    page.listBottomAtTop = 400; // room 348, list 272: it fits in height
    page.listLeft = 900; page.win = 1024; // 900 to 1060: 36 past the edge
    await open('pointer');
    expect(list.style.left).toBe('-36px');
    expect(list.getBoundingClientRect().right).toBe(1024);
    expect(list.style.maxHeight).toBe('');
    expect(list.style.overflowY).toBe('');
    expect(list.style.width).toBe('');
    // It ends at the edge: the ring's right side would not be drawn outside the entry.
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    expect(list.hasAttribute('tabindex')).toBe(false);
    expect(window.scrollBy).not.toHaveBeenCalled();
    await open('pointer', false);
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu');
    // Inside the window (it ends at 1060 of 1100), it is left alone (E2 with R1).
    page.win = 1100;
    const before = list.outerHTML;
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    await open('pointer', false);
    // Fractions: exactly as far as it runs past.
    page.listLeft = 899.28; page.win = 1009;
    await open('pointer');
    expect(list.style.left).toBe("-50.28125px"); // (Chrome writes -50.2812px)
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
  });

  it('a scrolling list that runs past the window grows to the left: its right border stays at the edge, its scrollbar on the right (E1, E3, E4)', async () => {
    const { list, open, written } = build();
    page.listBottomAtTop = 200; // room 148, list 272: it scrolls
    page.listLeft = 900; page.win = 1024; page.grow = 15; // Chrome makes it 175 wide once it scrolls
    await open('pointer');
    expect(list.style.maxHeight).toBe('148px');
    expect(list.style.left).toBe('-51px');
    const box = list.getBoundingClientRect();
    expect(box.width).toBe(175);
    expect(box.right).toBe(1024);
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    // The page scrolled until it fits again: it stops scrolling, is 160 wide again and only moved (at the edge: the
    // ring stays inside the entries).
    page.scrollY = -200;
    frame();
    expect(list.style.maxHeight).toBe('');
    expect(list.style.left).toBe('-36px');
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    await open('pointer', false);
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu');
  });

  it('follows the window made wider and narrower while it is open, and is back in its own place when there is room (E3)', async () => {
    const { list, open, written } = build();
    page.listBottomAtTop = 400;
    page.listLeft = 900; page.win = 1024;
    await open('pointer');
    expect(list.style.left).toBe('-36px');
    page.win = 1040;
    frame();
    expect(list.style.left).toBe('-20px');
    page.win = 1060; // not moved, but it ends at the edge: the ring inside, nothing in its style
    frame();
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    page.win = 1200;
    frame();
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu');
    page.win = 1000;
    frame();
    expect(list.style.left).toBe('-60px');
    // The bar moves with the window (the button further right): the list follows.
    page.listLeft = 950;
    frame();
    expect(list.style.left).toBe('-110px');
    expect(list.getBoundingClientRect().right).toBe(1000);
    // Narrower than 768 pixels while open: not displayed, nothing set.
    page.hidden = true;
    frame();
    expect(list.getAttribute('style')).toBe(written);
    page.hidden = false;
    frame();
    expect(list.style.left).toBe('-110px');
    await open('pointer', false);
    expect(list.getAttribute('style')).toBe(written);
  });

  it('a list that grows wider while open (entries changed) keeps its right border at the edge (E3)', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 400;
    page.listLeft = 900; page.win = 1024;
    await open('pointer');
    expect(list.style.left).toBe('-36px');
    // Longer entries arrive: the browser makes it 190 wide.
    page.listW = 190;
    frame();
    expect(list.style.left).toBe('-66px');
    expect(list.getBoundingClientRect().right).toBe(1024);
  });

  it('measures the room under the banner where the list is drawn: a part hanging over the moved list counts, one over the place it left does not (E5)', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 330; // room 278 under the banner, list 272: it fits under the banner's own box
    page.listLeft = 900; page.win = 1024; // moved to 864 to 1024
    page.hang = { left: 960, right: 1024, bottom: 80 }; // the DPI switch, over the moved list: room 250
    await open('pointer');
    expect(list.style.left).toBe('-36px');
    expect(list.style.maxHeight).toBe('250px');
    await open('pointer', false);
    // A part hanging only over the place the list left (1040 to 1060), not over the moved list.
    page.hang = { left: 1030, right: 1100, bottom: 80 };
    await open('pointer');
    expect(list.style.left).toBe('-36px');
    expect(list.style.maxHeight).toBe('');
    await open('pointer', false);
    // A part beside the list's own place that the moved list reaches under.
    page.hang = { left: 870, right: 895, bottom: 80 };
    await open('pointer');
    expect(list.style.maxHeight).toBe('250px');
  });

  it('a window narrower than the list: its left border is not moved past the window\'s left edge (E6)', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 400;
    page.listLeft = 20; page.win = 150; // 20 to 180 in a window 150 wide
    await open('pointer');
    expect(list.style.left).toBe('-20px');
    expect(list.getBoundingClientRect().left).toBe(0);
    // Its left border at the window's left edge (and its right past the right edge): the ring inside.
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    await open('pointer', false);
    page.listLeft = 0;
    const style = list.getAttribute('style');
    await open('pointer');
    // Not moved: only the class.
    expect(list.getAttribute('style')).toBe(style);
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
  });

  it('measures again once the page\'s scrollbars have gone: the list ends exactly at the edge (E7)', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 400;
    // A page a few pixels shorter than the window: while the open list runs past the window it scrolls sideways, its
    // horizontal scrollbar takes 15 pixels of height and brings a vertical scrollbar (the window 1009 wide); once the
    // list is inside, both are gone and the window is 1024 wide.
    page.listLeft = 900; page.win = 1024; page.vbar = 'withH';
    await open('pointer');
    expect(list.style.left).toBe('-36px');
    expect(page.bars).toBe(false);
    expect(list.getBoundingClientRect().right).toBe(1024);
    await open('pointer', false);
    // The bar is centred: once the vertical scrollbar has gone, the list's own place is 7.5 px further right too
    // (measured on /copy/songsie.b at 1024 wide). Counted from the place it had with the scrollbar, the list would
    // end 7.5 px past the window, the scrollbars would come back, and it would end 15 px past the window's edge.
    page.barMove = 7.5; page.listLeft = 900 - 7.5; page.bars = false;
    await open('pointer');
    expect(page.bars).toBe(false);
    expect(list.getBoundingClientRect().right).toBe(1024);
    expect(list.style.left).toBe('-36px');
    frame();
    frame();
    expect(list.style.left).toBe('-36px');
    expect(page.bars).toBe(false);
    await open('pointer', false);
    // A page that always has its vertical scrollbar: the window is 1009 wide, the list's own place 892.5 to 1052.5.
    page.vbar = 'always'; page.bars = true;
    await open('pointer');
    expect(list.style.left).toBe('-43.5px');
    expect(list.getBoundingClientRect().right).toBe(1009);
  });

  it('after a keyboard opening the room for four entries is measured where the list is drawn (E5 with R5)', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 600; page.scrollY = 500; // room 48 under the banner, four entries need 116
    page.listLeft = 900; page.win = 1024;
    page.hang = { left: 1030, right: 1100, bottom: 80 }; // over the place the list leaves only
    await open('key');
    expect((window.scrollBy as jest.Mock).mock.calls[0][0].top).toBe(-68);
    expect(list.style.left).toBe('-36px');
    expect(list.style.maxHeight).toBe('116px');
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
    page.hang = { left: 185, right: 300, bottom: 73 }; // beside the list (20 to 180), under it at 175 wide
    await open('pointer');
    expect(list.style.width).toBe('175px');
    expect(list.style.maxHeight).toBe('127px');
    frame();
    expect(list.style.maxHeight).toBe('127px');
  });

  // D24, the focus ring at the window's edge: the ring (css/a11y.css section 1) reaches 4 px outside an entry.
  /**
   * Every write of the list's style attribute (also one that writes the same value). The records are counted as the
   * observer is given them (after an await they are no longer in takeRecords()), and those still waiting are added.
   */
  const styleWrites = (list: HTMLElement) => {
    let seen = 0;
    const watch = new MutationObserver(records => { seen += records.length; });
    watch.observe(list, { attributes: true, attributeFilter: ['style'] });
    return () => seen + watch.takeRecords().length;
  };

  it('the count of style writes sees writes made before an await', async () => {
    const { list } = build();
    const writes = styleWrites(list);
    list.style.left = '1px';
    await Promise.resolve();
    await Promise.resolve();
    list.setAttribute('style', list.getAttribute('style') || '');
    expect(writes()).toBe(2);
  });

  it('a moved list that fits gets the class in the same pass as the move, and loses both on closing (style byte for byte)', async () => {
    const { list, open, written } = build();
    page.listBottomAtTop = 400; // it fits in height
    page.listLeft = 900; page.win = 1024; // moved 36 px, ends at 1024
    expect(frames.size).toBe(0);
    await open('pointer');
    // Before any frame is drawn: moved and the ring inside.
    expect(list.getAttribute('style')).toBe(written + ' left: -36px;');
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    await open('pointer', false);
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu');
    expect(list.hasAttribute('tabindex')).toBe(false);
  });

  it('a list not moved that ends within the ring\'s reach of the edge gets only the class; its style attribute is never written', async () => {
    const { list, open, written } = build();
    page.listBottomAtTop = 400;
    page.listLeft = 861; page.win = 1024; // 861 to 1021: 3 px inside the edge
    const writes = styleWrites(list);
    await open('pointer');
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    expect(list.getAttribute('style')).toBe(written);
    frame();
    // Ends exactly at the edge, not moved: the same.
    page.listLeft = 864;
    frame();
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    // The window made wider: inside by 9 px, the class goes in that frame.
    page.win = 1030;
    frame();
    expect(list.className).toBe('dropdown-menu');
    page.win = 1024;
    frame();
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    await open('pointer', false);
    expect(list.className).toBe('dropdown-menu');
    expect(list.getAttribute('style')).toBe(written);
    expect(writes()).toBe(0);
  });

  it('a list inside the window by the ring\'s reach or more gets nothing (R1, E2)', async () => {
    const { list, open } = build();
    page.listBottomAtTop = 400;
    page.listLeft = 860; page.win = 1024; // 860 to 1020: 4 px inside
    const before = list.outerHTML;
    const writes = styleWrites(list);
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    frame();
    await open('pointer', false);
    page.listLeft = 4; // 4 px from the left edge
    await open('pointer');
    expect(list.outerHTML).toBe(before);
    expect(writes()).toBe(0);
  });

  it('the class goes and comes with the move while the window is resized (same frame)', async () => {
    const { list, open, written } = build();
    page.listBottomAtTop = 400;
    page.listLeft = 900; page.win = 1024;
    await open('pointer');
    expect(list.style.left).toBe('-36px');
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    page.win = 1400;
    frame();
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu');
    page.win = 1024;
    frame();
    expect(list.style.left).toBe('-36px');
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    page.win = 1062; // not moved, 2 px inside: the move goes, the class stays
    frame();
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
  });

  it('a scrolling list keeps the class, also far inside the window, and loses it on closing', async () => {
    const { list, open, written } = build();
    page.listBottomAtTop = 200; // it scrolls
    page.listLeft = 400; page.win = 1400; // far inside
    await open('pointer');
    expect(list.style.maxHeight).toBe('148px');
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    page.win = 562; // not moved, 2 px inside, still scrolling
    frame();
    expect(list.style.left).toBe('');
    expect(list.className).toBe('dropdown-menu a11y-ring-inset');
    await open('pointer', false);
    expect(list.getAttribute('style')).toBe(written);
    expect(list.className).toBe('dropdown-menu');
  });
});
