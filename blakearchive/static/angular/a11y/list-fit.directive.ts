import { Directive, ElementRef, Input, NgZone, OnDestroy, OnInit } from '@angular/core';
import { lastInputWasPointer } from './input-modality';
import { ListFitMeasure, listFitHeight, listFitWidth, listRoomScroll } from './list-fit';

/**
 * D23: a drop-down list that opens UPWARD from its button (Reading Mode's "Compare with": ul.dropdown-menu with
 * bottom:100%) scrolls inside itself when it is taller than the room between its button and the banner fixed to
 * the top of the window (including a part of the banner that hangs below it over the list, such as the 100/300
 * DPI switch; not a tooltip passing over it, nor a part at opacity 0). Before, its top entries lay above the top
 * of the page or under the banner, where nobody could see or click them and keyboard focus went out of sight.
 *
 *   <ul class="dropdown-menu" [a11yListFit]="true"> ... </ul>
 *
 * (Bound as a property, so that no attribute of its own is written into the page.)
 *
 * - While the list is closed, and while it is open and fits, nothing is set: no style, attribute or class.
 * - While it is open and does not fit (measured when it opens, then once a frame while it stays open: the page
 *   scrolled, the window resized, the bar moved, the entries changed): a max-height of the room there is (never less than four entries; with
 *   less room it reaches under the banner as before), overflow-y auto (and overflow-x hidden), class
 *   a11y-ring-inset (the focus ring is drawn inside the entries, as the scrolling box would clip the outer one),
 *   in Firefox tabindex="-1" (Firefox makes any box that scrolls a Tab stop of its own, also one with links in it;
 *   in Firefox such a box takes focus from a click anyway, so nothing changes for the mouse there), and, where a
 *   scrollbar that is always shown would cut off text, a width that much wider; where the list reaches past the
 *   window's right edge (its scrollbar would lie outside the window), class a11y-list-scrollbar-left (the
 *   scrollbar is drawn on its left side, and the extra width for it goes to the left). The bottom edge, border,
 *   shadow, gap to the button and the entries are left as they are; it opens showing its first entries.
 * - After a keyboard opening only (D18: not after a real mouse, touch or pen press), when there is less room than
 *   four entries, the page is first scrolled up just far enough to make it, as far as the button stays in the window.
 * - When the list closes or fits again, the style attribute is given back exactly as it was, the classes and the
 *   tabindex are taken away; when it closes the frame watch stops (only the watch of the parent's class stays,
 *   which is how an opening is seen).
 * No key handling: with focus on an entry the browser's own keys scroll the list.
 */
@Directive({
  selector: '[a11yListFit]',
  standalone: true
})
export class ListFitDirective implements OnInit, OnDestroy {
  /** Off with false. */
  @Input() a11yListFit: boolean | '' = true;

  /** The banner fixed to the top of the window. */
  @Input() a11yListFitBanner = 'nav.navbar-fixed-top';

  private classWatch: MutationObserver | null = null;
  private listening = false;
  private frame: number | null = null;
  private lastKey = '';
  private applied = false;
  private savedStyle: string | null = null;
  private addedClass = false;
  private addedTabindex = false;
  private addedScrollbarLeft = false;

  constructor(private element: ElementRef<HTMLElement>, private zone: NgZone) {}

  private get list(): HTMLElement {
    return this.element.nativeElement;
  }

  ngOnInit(): void {
    const host = this.list.parentElement;
    if (!host || typeof MutationObserver === 'undefined') {
      return;
    }
    this.zone.runOutsideAngular(() => {
      // Bootstrap shows the list while its parent has the class "open". The callback runs before the page is
      // drawn again, so an opened list is never drawn without its limit.
      this.classWatch = new MutationObserver(() => this.sync());
      this.classWatch.observe(host, { attributes: true, attributeFilter: ['class'] });
    });
    this.sync();
  }

  private isOpen(): boolean {
    return this.a11yListFit !== false && !!this.list.parentElement?.classList.contains('open');
  }

  /** Opened: measure (scrolling the page first after a keyboard opening) and start listening; closed: undo all. */
  private sync(): void {
    if (this.isOpen()) {
      if (!this.listening) {
        this.fit(!lastInputWasPointer());
        this.listen();
      }
    } else {
      this.stop();
    }
  }

  /**
   * While the list is open: once a frame (before it is drawn), its bottom edge, the banner's bottom edge, the
   * window's height and the list's content size are read; when any of them changed, the list is fitted again.
   * That covers the page scrolled, the window resized, the copies arriving, and the bar moving because the page
   * above it is laid out again some frames after a resize (measured: the 'resize' event comes before that).
   */
  private listen(): void {
    this.listening = true;
    this.lastKey = this.key();
    this.zone.runOutsideAngular(() => {
      const tick = () => {
        this.frame = requestAnimationFrame(tick);
        const key = this.key();
        if (key !== this.lastKey) {
          this.fit(false);
          this.lastKey = this.key();
        }
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  private key(): string {
    const list = this.list;
    const box = list.getBoundingClientRect();
    return [box.bottom, box.left, box.right, this.bannerBottom(box), window.innerHeight, list.scrollHeight,
      list.scrollWidth].join('|');
  }

  /**
   * The parts of the banner drawn below its own box (looked for when the list is fitted, so that the frame watch
   * reads only these: the banner holds some 1,200 elements, most of them the hidden works menu).
   */
  private hanging: Element[] = [];

  private findHanging(): void {
    const banner = fixedBanner(this.a11yListFitBanner);
    const edge = banner ? banner.getBoundingClientRect().bottom : 0;
    this.hanging = banner
      ? Array.from(banner.querySelectorAll('*')).filter(part => part.getBoundingClientRect().bottom > edge
        && !part.closest(PASSING))
      : [];
  }

  private bannerBottom(over: { left: number; right: number }): number {
    return bannerBottom(fixedBanner(this.a11yListFitBanner), this.hanging, over.left, over.right);
  }

  private stop(): void {
    if (this.listening) {
      this.listening = false;
      if (this.frame !== null) {
        cancelAnimationFrame(this.frame);
        this.frame = null;
      }
    }
    this.hanging = [];
    this.clear();
  }

  /** Takes away everything this directive set. */
  private clear(): void {
    if (!this.applied) {
      return;
    }
    const list = this.list;
    this.applied = false;
    if (this.savedStyle === null) {
      list.removeAttribute('style');
    } else {
      list.setAttribute('style', this.savedStyle);
    }
    if (this.addedClass) {
      list.classList.remove('a11y-ring-inset');
      this.addedClass = false;
    }
    if (this.addedTabindex) {
      list.removeAttribute('tabindex');
      this.addedTabindex = false;
    }
    if (this.addedScrollbarLeft) {
      list.classList.remove(SCROLLBAR_LEFT);
      this.addedScrollbarLeft = false;
    }
  }

  private measure(): ListFitMeasure & { width: number } {
    const list = this.list;
    const box = list.getBoundingClientRect();
    const cs = getComputedStyle(list);
    const px = (v: string) => parseFloat(v) || 0;
    const frame = px(cs.paddingTop) + px(cs.paddingBottom) + px(cs.borderTopWidth) + px(cs.borderBottomWidth);
    const entries = Array.from(list.children).filter(c => c.tagName === 'LI').slice(0, 4);
    const minHeight = frame + entries.reduce((sum, li) => sum + li.getBoundingClientRect().height, 0);
    this.findHanging();
    return {
      listBottom: box.bottom,
      bannerBottom: this.bannerBottom(box),
      naturalHeight: box.height,
      minHeight,
      width: box.width
    };
  }

  /** Measures the list without anything of ours on it and sets what is needed (see above). */
  private fit(keyboardOpening: boolean): void {
    if (!this.isOpen()) {
      return;
    }
    const list = this.list;
    const scrollTop = this.applied ? list.scrollTop : 0;
    // A list scrolled to its end stays at its end when its room changes. The wheel at its last entry scrolls the
    // page on (the browser's scroll chaining): the list's bottom edge moves up with its button, and with the same
    // scrollTop its last entries would drop out of view again at each step of the page.
    const atEnd = this.applied && scrollTop > 0 && scrollTop + list.clientHeight >= list.scrollHeight - 1;
    this.clear();
    let m = this.measure();
    if (m.width === 0 && m.naturalHeight === 0) {
      // Not displayed (the window made narrower than 768 pixels while it is open: Reading Mode's bar is hidden-xs,
      // and the list with it): nothing is set. The frame watch goes on and fits it again when it is shown.
      return;
    }
    if (keyboardOpening) {
      const toggle = list.parentElement?.querySelector('[dropdown-toggle]') ?? list.parentElement;
      const up = listRoomScroll({
        ...m,
        buttonBottom: toggle ? toggle.getBoundingClientRect().bottom : m.listBottom,
        viewportHeight: window.innerHeight,
        scrollY: window.scrollY
      });
      if (up > 0) {
        window.scrollBy({ top: -up, left: 0, behavior: 'instant' as ScrollBehavior });
        m = this.measure();
      }
    }
    const height = listFitHeight(m);
    if (height === null) {
      return;
    }
    this.savedStyle = list.getAttribute('style');
    this.applied = true;
    list.style.maxHeight = height + 'px';
    list.style.overflowY = 'auto';
    list.style.overflowX = 'hidden';
    if (!list.classList.contains('a11y-ring-inset')) {
      list.classList.add('a11y-ring-inset');
      this.addedClass = true;
    }
    if (listFitBrowser.scrollerIsTabStop() &&!list.hasAttribute('tabindex')) {
      list.setAttribute('tabindex', '-1');
      this.addedTabindex = true;
    }
    const cs = getComputedStyle(list);
    const borderRight = parseFloat(cs.borderRightWidth) || 0;
    const scrollbarWidth = list.offsetWidth - list.clientWidth - (parseFloat(cs.borderLeftWidth) || 0) - borderRight;
    const width = listFitWidth({
      naturalWidth: m.width,
      scrollbarWidth,
      contentWidth: list.scrollWidth,
      innerWidth: list.clientWidth
    });
    if (width !== null) {
      list.style.width = width + 'px';
    }
    // A list that reaches past the window's right edge (songsie.b at 991 to 1024 pixels wide, as before D23) would
    // have its scrollbar, classic or overlay, outside the window, where it cannot be used: it goes to the list's left
    // side then (css/a11y.css section 8). The room the scrollbar takes (the browser itself makes a list sized by its
    // content that much wider, Chrome measured: 274 to 289 pixels; or the width above) is then added on the left, so
    // that the entries stay exactly where they were and their text runs no further past the window than before.
    let box = list.getBoundingClientRect();
    if (box.left >= 0 && box.right - borderRight > listFitBrowser.viewportWidth() + 0.5) {
      list.classList.add(SCROLLBAR_LEFT);
      this.addedScrollbarLeft = true;
      const grown = box.width - m.width;
      if (grown > 0.5) {
        list.style.left = (parseFloat(cs.left) || 0) - grown + 'px';
        box = list.getBoundingClientRect();
      }
    }
    if (box.width > m.width + 0.5) {
      // Wider, it may now reach under a part of the banner that hangs below it.
      const under = this.bannerBottom(box);
      const wider = under > m.bannerBottom ? listFitHeight({ ...m, bannerBottom: under }) : null;
      if (wider !== null) {
        list.style.maxHeight = wider + 'px';
      }
    }
    list.scrollTop = atEnd ? list.scrollHeight - list.clientHeight : scrollTop;
  }

  ngOnDestroy(): void {
    this.classWatch?.disconnect();
    this.classWatch = null;
    this.stop();
  }
}

/**
 * The bottom edge of the banner fixed to the top of the window above the list (between left and right), 0 when it
 * is not shown or not fixed. Parts of the banner drawn below its own box count too where they are over the list:
 * the 100/300 DPI switch hangs under the banner's right end (measured at 1024 pixels: 21 pixels, over the list's
 * first entry), and the banner is drawn over the list.
 */
function bannerBottom(banner: Element | null, parts: Element[], left: number, right: number): number {
  if (!banner) {
    return 0;
  }
  const box = banner.getBoundingClientRect();
  if (box.height <= 0) {
    return 0;
  }
  let bottom = box.bottom;
  for (const part of parts) {
    const r = part.getBoundingClientRect();
    if (r.bottom > bottom && r.width > 0 && r.height > 0 && r.left < right && r.right > left && drawn(part, banner)) {
      bottom = r.bottom;
    }
  }
  return Math.max(0, bottom);
}

/**
 * What passes over the banner without being part of it: a tooltip (Bootstrap's, shown on hover and, D3, on keyboard
 * focus) or a popover, also while it fades in or out. Measured: the tooltip of the banner's R button hangs 130
 * pixels below the banner and stays in the page at opacity 0 for some 400 ms after the pointer or focus left; counted
 * as banner, it cut a list that fits (a change a mouse user sees) and made the page scroll too far (R5).
 */
const PASSING = '.tooltip, .popover';

/** Not hidden (visibility) and not transparent (opacity 0, on the part or on one of its parents in the banner). */
function drawn(part: Element, banner: Element): boolean {
  if (getComputedStyle(part).visibility === 'hidden') {
    return false;
  }
  for (let e: Element | null = part; e && e !== banner; e = e.parentElement) {
    if (parseFloat(getComputedStyle(e).opacity) === 0) {
      return false;
    }
  }
  return true;
}

/** The banner, when it is fixed to the top of the window (below 768 pixels it is not). */
function fixedBanner(selector: string): Element | null {
  const banner = document.querySelector(selector);
  return banner && getComputedStyle(banner).position === 'fixed' ? banner : null;
}

/**
 * True in Firefox (Gecko), which makes every box that scrolls a Tab stop, also one that holds links
 * (bugzilla.mozilla.org bug 1069739). Chrome makes a scrolling box a Tab stop only when nothing in it can take
 * focus, Safari never: there tabindex="-1" would only add a "focusable" state and let a click focus the list.
 */
export function scrollerIsTabStop(userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : ''): boolean {
  return /\bGecko\/\d/.test(userAgent);
}

/** The class that puts the list's scrollbar on its left side (css/a11y.css section 8). */
const SCROLLBAR_LEFT = 'a11y-list-scrollbar-left';

/** What the directive asks of the browser (replaceable in unit tests). */
export const listFitBrowser = {
  scrollerIsTabStop: () => scrollerIsTabStop(),
  /** The width of the window without the page's own scrollbar. */
  viewportWidth: () => document.documentElement.clientWidth || window.innerWidth
};
