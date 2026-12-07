import { Directive, ElementRef, Input, NgZone, OnDestroy, OnInit } from '@angular/core';
import { lastInputWasPointer } from './input-modality';
import { ListFitMeasure, listFitHeight, listFitWidth, listRingCut, listRoomScroll, listShiftLeft } from './list-fit';

/** What fit() sets: how far further left, the height (null: none), and whether the ring is drawn inside the entries. */
interface Plan {
  shift: number;
  height: number | null;
  inset: boolean;
}

/**
 * D23: a drop-down list that opens UPWARD from its button (Reading Mode's "Compare with": ul.dropdown-menu with
 * bottom:100%) scrolls inside itself when it is taller than the room between its button and the banner fixed to
 * the top of the window (including a part of the banner that hangs below it over the list, such as the 100/300
 * DPI switch, down to where it is drawn; a list that does not fit stops below what takes clicks there, the switch's
 * labels reaching 7 pixels lower; not a tooltip passing over it, nor a part at opacity 0). Before, its top entries
 * lay above the top of the page or under the banner, where nobody could see or click them and keyboard focus went out
 * of sight.
 * D24: where the open list would run past the window's right edge (entries cut off, the page scrolling sideways, a
 * scrolling list's scrollbar outside the window), it is drawn that much further left, so that its right border is at
 * the edge. Measured on the old site in Chrome (scrollbars always shown, 15 pixels; the window 900 high; the list
 * opened by a click): up to 904 pixels wide Reading Mode's bar wraps and the list lies well inside the window; from
 * 905 pixels it runs past the right edge, /copy/songsie.b's from 905 to 1151 pixels wide (by 123.28 pixels at 905,
 * 63.78 at 1024, 0.28 at 1151), /copy/america.e's from 905 to 1020 (by 57.88 down to 0.38), /copy/bb134.3's from 905
 * to 924 (by 9.78 down to 0.28).
 *
 *   <ul class="dropdown-menu" [a11yListFit]="true"> ... </ul>
 *
 * (Bound as a property, so that no attribute of its own is written into the page.)
 *
 * - While the list is closed, and while it is open, fits and lies inside the window by at least the focus ring's
 *   reach (RING_REACH, 4 pixels), nothing is set: no style, attribute or class.
 * - Measured when it opens (before it is drawn), then once a frame while it stays open (the page scrolled, the
 *   window resized, the page's scrollbar come or gone, the bar moved, the entries changed):
 *   - where it runs past the window's right edge (the window without the page's own scrollbar), an inline left that
 *     much further left (listShiftLeft: as far as it runs past, rounded up to 1/64 pixel; never past the window's
 *     left edge). Its width, entries, top and bottom edge, border, shadow and gap to the button stay as they are;
 *   - where it is drawn less than the ring's reach inside the window's right edge (every moved list: it ends at the
 *     edge; a list that is not moved but ends just inside it, on the old site songsie.b's at 1152 to 1159 pixels
 *     wide and america.e's at 1021 to 1028) or left edge (a window narrower than the list):
 *     class a11y-ring-inset (listRingCut), so that the focus ring of an entry is drawn inside it and all four sides
 *     show; outside, its side at the edge would lie under the page's scrollbar or outside the window. That class
 *     alone changes nothing a mouse, touch or pen user sees (css/a11y.css section 1: :focus-visible only); a list
 *     that only needs the class keeps its style attribute untouched;
 *   - where it does not fit in height under what the banner draws over it (the room measured where it is finally
 *     drawn: a part of the banner hanging over the moved list counts, one hanging only over the place it left does
 *     not): a max-height of the room below what the banner draws or takes clicks with over it (bannerEdges: drawn,
 *     cover; never less than four entries; with less room it reaches under the banner as before), overflow-y auto
 *     (and overflow-x hidden), class a11y-ring-inset (the focus ring is drawn inside the entries, as the scrolling box
 *     would clip the outer one), in Firefox tabindex="-1" (Firefox makes any box that scrolls a Tab stop of its own,
 *     also one with links in it; in Firefox such a box takes focus from a click anyway, so nothing changes for the
 *     mouse there), and, where a scrollbar that is always shown would cut off text, a width that much wider. It
 *     opens showing its first entries; its scrollbar is on its right side. When it starts to scroll and its
 *     scrollbar takes room, it grows to the left where it is at the edge.
 *   The two depend on each other (a wider list reaches further left, under more of the banner; a list that no longer
 *   runs past the window takes the page's horizontal scrollbar away, which can take the vertical one with it and
 *   change the window's width): measured, set, measured again, at most PASSES times, until it holds.
 * - After a keyboard opening only (D18: not after a real mouse, touch or pen press), when there is less room than
 *   four entries below what the banner draws or takes clicks with over the list (cover), the page is first scrolled
 *   up just far enough to make it, as far as the button stays in the window.
 * - The class, the move and the height are planned and set in the same pass, before the list is drawn.
 * - When the list closes, or fits and lies inside the window by the ring's reach again, the style attribute is given
 *   back exactly as it was (a list that had only the class: not touched at all), the class and the tabindex that it
 *   added are taken away (a class the list had before stays); when it closes the frame watch stops (only the watch
 *   of the parent's class stays, which is how an opening is seen).
 * No key handling, no focus moved, nothing announced: with focus on an entry the browser's own keys scroll the list.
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
  /** Whether apply() wrote the style attribute (a move or a height); a class alone leaves it untouched. */
  private styleSet = false;
  private addedClass = false;
  private addedTabindex = false;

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
   * While the list is open: once a frame (before it is drawn), its edges, the banner's two bottom edges over it
   * (drawn and cover, see bannerEdges), the window's height, its width without the page's scrollbar and the list's
   * content size are read; when any of them changed, the list is fitted again. That covers the page scrolled, the
   * window resized, the page's scrollbar come or gone, the copies arriving, and the bar moving because the page above
   * it is laid out again some frames after a resize (measured: the 'resize' event comes before that).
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
    const edges = this.bannerEdges(box);
    return [box.bottom, box.left, box.right, edges.drawn, edges.cover, window.innerHeight, listFitBrowser.viewportWidth(),
      list.scrollHeight, list.scrollWidth].join('|');
  }

  /**
   * The parts of the banner whose box reaches below the banner's own box, not counting tooltips and popovers passing
   * over it (PASSING); how far each is drawn or takes clicks over the list is read in bannerEdges. Looked for each
   * time the list is measured (measure()), so that the frame watch reads only these: the banner holds some 1,200
   * elements, most of them the hidden works menu. A part whose box ends at the banner's bottom edge or above it is
   * not among them, also where its text is drawn below its box.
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

  /** The banner's bottom edges over the list (see bannerEdges below). */
  private bannerEdges(over: { left: number; right: number }): BannerEdges {
    return bannerEdges(fixedBanner(this.a11yListFitBanner), this.hanging, over.left, over.right);
  }

  /**
   * The cover edge: the one a limited list stops at (plan() reads it from bannerEdges itself), and the one the
   * keyboard page scroll makes room under (R5).
   */
  private bannerBottom(over: { left: number; right: number }): number {
    return this.bannerEdges(over).cover;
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
    if (this.styleSet) {
      this.styleSet = false;
      if (this.savedStyle === null) {
        list.removeAttribute('style');
      } else {
        list.setAttribute('style', this.savedStyle);
      }
    }
    if (this.addedClass) {
      list.classList.remove('a11y-ring-inset');
      this.addedClass = false;
    }
    if (this.addedTabindex) {
      list.removeAttribute('tabindex');
      this.addedTabindex = false;
    }
  }

  /**
   * The list as it lies by itself (nothing of ours set on it). Its bannerBottom is not read: plan() and the keyboard
   * page scroll measure the banner again over the place the list is drawn at.
   */
  private measure(): ListFitMeasure & { width: number; left: number; cssLeft: number } {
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
      width: box.width,
      left: box.left,
      cssLeft: px(cs.left)
    };
  }

  /**
   * Where the list goes and how high it is (D24, then D23), from where it lies by itself in the page as it is laid
   * out now (its own left edge, its bottom edge, its width now): how far it is drawn further left, and the height it
   * gets (null: it fits), with the room measured under the banner over the place it is drawn at (E5: the DPI switch
   * counts where it hangs over the moved list, not where it hangs over the place the list left).
   */
  private plan(m: ListFitMeasure, at: { left: number; bottom: number; width: number }): Plan {
    const viewportWidth = listFitBrowser.viewportWidth();
    const shift = listShiftLeft({ left: at.left, right: at.left + at.width, viewportWidth });
    const left = at.left - shift;
    // Whether it fits is measured under the banner as it is DRAWN (R1: a list that nothing drawn covers is left as it
    // is, as on the old site); a list that does not fit stops at the edge of what takes clicks there (the DPI switch's
    // labels reach 7 pixels below the switch as drawn), so that every entry of a limited list can be clicked.
    const edges = this.bannerEdges({ left, right: left + at.width });
    const fits = listFitHeight({ ...m, listBottom: at.bottom, bannerBottom: edges.drawn }) === null;
    const height = fits ? null : listFitHeight({ ...m, listBottom: at.bottom, bannerBottom: edges.cover });
    // The ring inside the entries: where the list scrolls (the scrolling box clips the outer ring), and where the
    // list is drawn so near the window's edge that the outer ring's side there would not be drawn.
    const inset = height !== null || listRingCut({ left, right: left + at.width, viewportWidth });
    return { shift, height, inset };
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
      const shift = listShiftLeft({ left: m.left, right: m.left + m.width, viewportWidth: listFitBrowser.viewportWidth() });
      const up = listRoomScroll({
        ...m,
        bannerBottom: this.bannerBottom({ left: m.left - shift, right: m.left - shift + m.width }),
        buttonBottom: toggle ? toggle.getBoundingClientRect().bottom : m.listBottom,
        viewportHeight: window.innerHeight,
        scrollY: window.scrollY
      });
      if (up > 0) {
        window.scrollBy({ top: -up, left: 0, behavior: 'instant' as ScrollBehavior });
        m = this.measure();
      }
    }
    // Measured, set, measured again: what is set changes what is measured (a list that scrolls is wider by its
    // scrollbar; a list moved left reaches under other parts of the banner; a list that no longer runs past the
    // window takes away the page's horizontal scrollbar, and with it perhaps the vertical one, which changes the
    // window's width AND the list's own place: Reading Mode's bar is centred in the page, so it moves by half the
    // scrollbar). So each pass starts from where the list lies by itself in the page as it is laid out after the pass
    // before: its left edge now plus the shift set. Between clear() and apply() nothing reads the layout, so the
    // browser never lays the page out again with the list back in its own place (and the page's scrollbars that
    // brings) after the first pass.
    let planned = this.plan(m, { left: m.left, bottom: m.listBottom, width: m.width });
    for (let pass = 0; pass < PASSES; pass++) {
      if (planned.shift === 0 && planned.height === null && !planned.inset) {
        // R1, E2: it fits and lies inside the window by at least the ring's reach.
        this.clear();
        return;
      }
      this.clear();
      this.apply(m, planned);
      const box = list.getBoundingClientRect();
      const again = this.plan(m, { left: box.left + planned.shift, bottom: box.bottom, width: box.width });
      if (Math.abs(again.shift - planned.shift) < 1 / 128 && again.height === planned.height
        && again.inset === planned.inset) {
        break;
      }
      planned = again;
    }
    list.scrollTop = atEnd ? list.scrollHeight - list.clientHeight : scrollTop;
  }

  /**
   * Sets the ring inside the entries (a class), the move (an inline left) and the height (with what goes with it) on
   * the list, after clear(). The style attribute is touched only when a move or a height is set.
   */
  private apply(m: ListFitMeasure & { width: number; cssLeft: number }, { shift, height, inset }: Plan): void {
    const list = this.list;
    this.applied = true;
    if (inset && !list.classList.contains('a11y-ring-inset')) {
      list.classList.add('a11y-ring-inset');
      this.addedClass = true;
    }
    if (shift === 0 && height === null) {
      return;
    }
    this.savedStyle = list.getAttribute('style');
    this.styleSet = true;
    if (shift > 0) {
      list.style.left = m.cssLeft - shift + 'px';
    }
    if (height === null) {
      return;
    }
    list.style.maxHeight = height + 'px';
    list.style.overflowY = 'auto';
    list.style.overflowX = 'hidden';
    if (listFitBrowser.scrollerIsTabStop() && !list.hasAttribute('tabindex')) {
      list.setAttribute('tabindex', '-1');
      this.addedTabindex = true;
    }
    const cs = getComputedStyle(list);
    const scrollbarWidth = list.offsetWidth - list.clientWidth - (parseFloat(cs.borderLeftWidth) || 0)
      - (parseFloat(cs.borderRightWidth) || 0);
    const width = listFitWidth({
      naturalWidth: m.width,
      scrollbarWidth,
      contentWidth: list.scrollWidth,
      innerWidth: list.clientWidth
    });
    if (width !== null) {
      list.style.width = width + 'px';
    }
  }

  ngOnDestroy(): void {
    this.classWatch?.disconnect();
    this.classWatch = null;
    this.stop();
  }
}

/**
 * Two bottom edges of the banner over the list: drawn, down to where something is drawn over it (whether the list
 * fits is measured under this edge); cover, down to where something is drawn OR takes a mouse click there (a list
 * that does not fit stops at this edge). They differ under the 100/300 DPI switch, whose labels' boxes reach 7 pixels
 * below the switch as it is drawn and take the clicks there (a click on an entry in that band went to the switch).
 */
interface BannerEdges {
  drawn: number;
  cover: number;
}

/**
 * The bottom edges of the banner fixed to the top of the window above the list (between left and right), 0 when it
 * is not shown (no height) or not fixed, and never above the window's top. Parts of the banner below its own box
 * count too where they are over the list: the 100/300 DPI switch hangs under the banner's right end (measured at
 * 17 widths from 768 to 1400 pixels; at 1024 the switch is drawn from 55 to 76). Of the widths measured, it hangs
 * over the place the list is drawn at on /copy/songsie.b from 905 to 1400 pixels wide, on /copy/bb134.3 from 905 to
 * 1216 (not from 1232 up), on /copy/america.e from 905 to 1300 (not at 1400); the banner is drawn over the list
 * there. A part counts for drawn down to where it is drawn, not down to the end of a box that draws nothing there;
 * for cover also down to the end of its box where that takes clicks (partEdges). The banner's own overflow, clip and
 * opacity are not looked at.
 */
function bannerEdges(banner: Element | null, parts: Element[], left: number, right: number): BannerEdges {
  if (!banner) {
    return { drawn: 0, cover: 0 };
  }
  const box = banner.getBoundingClientRect();
  if (box.height <= 0) {
    return { drawn: 0, cover: 0 };
  }
  let drawn = box.bottom;
  let cover = box.bottom;
  for (const part of parts) {
    const r = part.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.left < right && r.right > left) {
      const e = partEdges(part, banner, r, left, right);
      drawn = Math.max(drawn, e.drawn);
      cover = Math.max(cover, e.cover);
    }
  }
  return { drawn: Math.max(0, drawn), cover: Math.max(0, cover) };
}

/**
 * How far down a part of the banner is drawn over the list (between left and right), and how far down it covers the
 * list for a mouse (drawn, or its box where it takes clicks): -Infinity when it does neither there. Its box counts as
 * drawn when it draws something itself (a background, a border, a shadow, an image, or content of ::before/::after,
 * such as an icon; any content other than none or normal counts, also a blank one that draws nothing, such as the " "
 * of Bootstrap's clearfix), and then only its box counts, not its text drawn below it; otherwise only its own text
 * counts, down to where the text is drawn. The labels of the 100/300 DPI switch are such boxes: inline-block, 21
 * pixels high, set 7 pixels lower than their button by its padding, so that they end 7 pixels below the switch as it
 * is drawn (measured at 1,400 pixels: the switch 52 to 73, the labels' boxes 59 to 80, their text 54 to 70). Counted
 * as drawn to the end of the box, they cut a list that nothing covers; but a click in those 7 pixels goes to the
 * switch. A part that is hidden (visibility) or transparent (opacity 0, on it or on one of its parents in the banner)
 * does neither. A part cut off by a clip (overflow other than visible, in either direction, on a parent that holds
 * it, or the property clip on it or on such a parent, as Bootstrap's .sr-only uses it) counts only down to the clip's
 * bottom edge, and not at all where the clip (the clipping parent's box, or the rectangle the property clip leaves)
 * lies beside the list or only touches its side, or where the property clip leaves no height. The clip is compared
 * with the list, not with the part: a part over the list that lies outside its clipping parent's box, where that box
 * is over the list too, still counts, at most down to the inside of the parent's bottom border.
 */
function partEdges(part: Element, banner: Element, box: DOMRect, left: number, right: number): BannerEdges {
  const none = { drawn: -Infinity, cover: -Infinity };
  const cs = getComputedStyle(part);
  if (cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) {
    return none;
  }
  let limit = Infinity;
  const own = clipRect(cs, () => box);
  if (own) {
    if (own.bottom <= own.top || own.right <= left || own.left >= right) {
      return none;
    }
    limit = own.bottom;
  }
  // Which parents clip the part: every one while it lies in the flow; past a box placed absolutely only those that are
  // positioned (its containing block and theirs); past one placed fixed none.
  let flow = cs.position;
  for (let e: Element | null = part.parentElement; e && e !== banner; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (parseFloat(s.opacity) === 0) {
      return none;
    }
    if (flow === 'fixed' || (flow === 'absolute' && (!s.position || s.position === 'static'))) {
      continue;
    }
    let r: DOMRect | null = null;
    const boxOf = () => (r = r ?? e!.getBoundingClientRect());
    if (clips(s)) {
      const b = boxOf();
      if (b.right <= left || b.left >= right) {
        return none;
      }
      limit = Math.min(limit, b.bottom - (parseFloat(s.borderBottomWidth) || 0));
    }
    const c = clipRect(s, boxOf);
    if (c) {
      if (c.bottom <= c.top || c.right <= left || c.left >= right) {
        return none;
      }
      limit = Math.min(limit, c.bottom);
    }
    flow = s.position;
  }
  const drawn = Math.min(drawnBottom(part, cs, box, left, right), limit);
  // Its box takes clicks unless pointer-events is none (then only what it draws covers the list).
  const cover = cs.pointerEvents === 'none' ? drawn : Math.max(drawn, Math.min(box.bottom, limit));
  return { drawn, cover };
}

/** How far down a part draws over the list itself: its box, or else its own text (see partEdges). */
function drawnBottom(part: Element, cs: CSSStyleDeclaration, box: DOMRect, left: number, right: number): number {
  let bottom = -Infinity;
  if (paintsItself(part, cs)) {
    bottom = box.bottom;
  } else if (!cs.color || !invisibleColor(cs.color)) {
    for (const node of Array.from(part.childNodes)) {
      if (node.nodeType !== 3 || !(node.textContent || '').trim()) {
        continue;
      }
      for (const r of listFitBrowser.textRects(node as Text)) {
        if (r.height > 0 && r.left < right && r.right > left) {
          bottom = Math.max(bottom, r.bottom);
        }
      }
    }
    if (clips(cs)) {
      // Its own overflow clips its text (not its box).
      bottom = Math.min(bottom, box.bottom - (parseFloat(cs.borderBottomWidth) || 0));
    }
  }
  return bottom;
}

/**
 * Whether a box clips what it holds (overflow other than visible in either direction; read as a clip at its bottom
 * too, which it is not where only overflow-x is clip and overflow-y is visible).
 */
function clips(s: CSSStyleDeclaration): boolean {
  const visible = (v: string) => !v || v === 'visible';
  return !visible(s.overflowX) || !visible(s.overflowY) || !visible(s.overflow);
}

/**
 * The rectangle the property clip leaves of a box placed absolutely or fixed (in the window), null where it clips
 * nothing.
 */
function clipRect(s: CSSStyleDeclaration, box: () => DOMRect): { top: number; right: number; bottom: number; left: number } | null {
  if (!s.clip || s.clip === 'auto' || (s.position !== 'absolute' && s.position !== 'fixed')) {
    return null;
  }
  const m = /^rect\((.*)\)$/.exec(s.clip.trim());
  const v = m ? m[1].split(/[\s,]+/).filter(Boolean) : [];
  if (v.length !== 4) {
    return null;
  }
  const b = box();
  const at = (value: string, auto: number) => (value === 'auto' ? auto : parseFloat(value) || 0);
  return { top: b.top + at(v[0], 0), right: b.left + at(v[1], b.width), bottom: b.top + at(v[2], b.height), left: b.left + at(v[3], 0) };
}

/** Elements that draw their content themselves, whatever their style. */
const REPLACED = /^(img|svg|canvas|video|iframe|embed|object|input|select|textarea)$/i;

/** Whether an element draws something over its own box (not counting its text). */
function paintsItself(part: Element, cs: CSSStyleDeclaration): boolean {
  if (REPLACED.test(part.localName || part.tagName)) {
    return true;
  }
  if (!invisibleColor(cs.backgroundColor) || (cs.backgroundImage && cs.backgroundImage !== 'none')) {
    return true;
  }
  if (cs.boxShadow && cs.boxShadow !== 'none') {
    return true;
  }
  for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
    const style = cs.getPropertyValue('border-' + side.toLowerCase() + '-style');
    const width = parseFloat(cs.getPropertyValue('border-' + side.toLowerCase() + '-width')) || 0;
    if (width > 0 && style && style !== 'none' && style !== 'hidden'
      && !invisibleColor(cs.getPropertyValue('border-' + side.toLowerCase() + '-color'))) {
      return true;
    }
  }
  for (const pseudo of ['::before', '::after']) {
    const content = getComputedStyle(part, pseudo).content;
    if (content && content !== 'none' && content !== 'normal') {
      return true;
    }
  }
  return false;
}

/**
 * A colour that draws nothing: none given, the keyword transparent, or rgb()/rgba() with an alpha of 0 (the form in
 * which a browser gives a computed sRGB colour; a colour given in another form, such as oklch(), counts as drawn).
 */
function invisibleColor(c: string): boolean {
  if (!c || c === 'transparent') {
    return true;
  }
  const m = /^rgba?\((.*)\)$/.exec(c.trim());
  const parts = m ? m[1].split(/[\s,/]+/).filter(Boolean) : [];
  return parts.length === 4 && parseFloat(parts[3]) === 0;
}

/**
 * What passes over the banner without being part of it: a tooltip (Bootstrap's, shown on hover and, D3, on keyboard
 * focus) or a popover, also while it fades in or out. Measured: the tooltip of the banner's R button hangs 130
 * pixels below the banner and stays in the page at opacity 0 for some 400 ms after the pointer or focus left; counted
 * as banner, it cut a list that fits (a change a mouse user sees) and made the page scroll too far (R5).
 */
const PASSING = '.tooltip, .popover';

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

/**
 * How often fit() measures and sets at most. Each pass after the first reads what the one before set: the list's
 * width once it scrolls, and the window's width once the page's horizontal (and with it perhaps its vertical)
 * scrollbar has gone.
 */
const PASSES = 4;

/** What the directive asks of the browser (replaceable in unit tests). */
export const listFitBrowser = {
  scrollerIsTabStop: () => scrollerIsTabStop(),
  /** The width of the window without the page's own vertical scrollbar (document.documentElement.clientWidth). */
  viewportWidth: () => document.documentElement.clientWidth || window.innerWidth,
  /** Where a text is drawn: one box per line (empty where the browser gives none). */
  textRects: (node: Text): DOMRect[] => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return typeof range.getClientRects === 'function' ? Array.from(range.getClientRects()) : [];
  }
};
