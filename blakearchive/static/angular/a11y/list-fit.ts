/**
 * The arithmetic of D23 and D24 (the "Compare with" list of Reading Mode that opens upward): places measured in the
 * window go in, "no change", a height, a move to the left or "the focus ring would be cut at the window's edge"
 * comes out. No layout is read here (list-fit.directive.ts measures), so it is tested without a browser.
 *
 * All values are CSS pixels in window coordinates (y grows downward).
 */

/** What the directive measures with the list open and nothing of its own set on it. */
export interface ListFitMeasure {
  /** The bottom edge of the list. It stays where it is: the list hangs from bottom:100% above its button. */
  listBottom: number;
  /**
   * The bottom edge of the banner fixed to the top of the window over the list, with the parts of it that hang below
   * it there (the directive gives the edge down to what is drawn, or down to what takes clicks: bannerEdges in
   * list-fit.directive.ts); 0 when there is none.
   */
  bannerBottom: number;
  /** The list's full height (border box) when nothing limits it. */
  naturalHeight: number;
  /** The height of its first four entries with its padding and border (the full height when it has fewer). */
  minHeight: number;
}

/** Half a pixel of slack: boxes have fractional edges, and a list that fits to within that fits. */
const SLACK = 0.5;

/** The room between the banner's bottom edge and the list's bottom edge. */
export function listRoom(m: Pick<ListFitMeasure, 'listBottom' | 'bannerBottom'>): number {
  return m.listBottom - m.bannerBottom;
}

/**
 * null when the open list fits between the banner and its button (then nothing at all is changed); otherwise
 * the height to give it (it then scrolls inside itself): the room there is, but never less than four entries
 * (with less room than that it reaches under the banner, as the whole list did before).
 */
export function listFitHeight(m: ListFitMeasure): number | null {
  const room = listRoom(m);
  if (m.naturalHeight <= room + SLACK) {
    return null;
  }
  const least = Math.min(m.minHeight, m.naturalHeight);
  return Math.max(Math.floor(room), Math.ceil(least));
}

/** What decides whether the page is scrolled to make room after a keyboard opening (R5). */
export interface ListRoomScroll extends ListFitMeasure {
  /** The bottom edge of the button the list belongs to: it must stay in the window. */
  buttonBottom: number;
  /** The height of the window. */
  viewportHeight: number;
  /** How far the page is scrolled down now (it can be scrolled back up by at most this much). */
  scrollY: number;
}

/**
 * How many pixels to scroll the page UP (toward its top) so that the room above the button holds four entries:
 * 0 when there is room enough, or none can be made. Scrolling the page up moves the button and its list down;
 * it is done only as far as the page can go and as far as the button stays completely in the window, and never
 * further than needed.
 */
export function listRoomScroll(m: ListRoomScroll): number {
  const need = Math.ceil(Math.min(m.minHeight, m.naturalHeight) - listRoom(m) - SLACK);
  if (need <= 0) {
    return 0;
  }
  const can = Math.floor(Math.min(m.scrollY, m.viewportHeight - m.buttonBottom));
  return Math.max(0, Math.min(need, can));
}

/** What decides how far the list is drawn further left (D24). */
export interface ListShift {
  /** The list's left border edge where it lies by itself (nothing of ours set on it). */
  left: number;
  /** Its right border edge there, with the width it has now (wider once it scrolls and its scrollbar takes room). */
  right: number;
  /** The width of the window without the page's own vertical scrollbar (document.documentElement.clientWidth). */
  viewportWidth: number;
}

/** The browser's layout unit: Chrome and Safari place boxes in 1/64 px steps (Firefox in 1/60 px steps). */
const LAYOUT_UNIT = 1 / 64;

/** Less than a layout unit: a list that ends within that of the edge ends at the edge. */
const EDGE_SLACK = 0.01;

/**
 * How many pixels further left to draw the list (D24) so that its right border is not past the window's right edge:
 * 0 when it lies inside the window (or runs past by 0.01 px at most); otherwise as far as it runs past, rounded up to
 * 1/64 px, Chrome's and Safari's layout unit (an inline left of a fraction is placed in those steps; rounded down, the
 * list would still end that fraction past the edge and make the page scroll sideways), but never so far that its left
 * border would go past the window's left edge (a window narrower than the list: then it reaches past the right edge as
 * before), and never to the right.
 */
export function listShiftLeft(s: ListShift): number {
  const past = s.right - s.viewportWidth;
  if (past <= EDGE_SLACK) {
    return 0;
  }
  const steps = Math.ceil(past / LAYOUT_UNIT - 1e-6);
  return Math.max(0, Math.min(steps * LAYOUT_UNIT, s.left));
}

/**
 * How far the site's focus ring reaches outside a focused element: css/a11y.css section 1 draws it as an outline of
 * 2px at an offset of 2px (keep the two in step).
 */
export const RING_REACH = 4;

/** Where the list is drawn, and the window (D24, the focus ring at the window's edge). */
export interface ListRing {
  /** The list's left border edge where it is drawn (after the move). */
  left: number;
  /** Its right border edge there. */
  right: number;
  /** The width of the window without the page's own vertical scrollbar (document.documentElement.clientWidth). */
  viewportWidth: number;
}

/**
 * Whether the focus ring of an entry would be cut off at the window's edge: true when the list's right border lies
 * less than RING_REACH inside the window's right edge (a moved list ends at the edge; a list that is not moved may end
 * just inside it), or its left border less than RING_REACH inside the window's left edge (a window narrower than the
 * list). The ring's outer part there would lie under the page's scrollbar or outside the window and not be drawn;
 * the directive then draws it inside the entries (class a11y-ring-inset, css/a11y.css section 1).
 */
export function listRingCut(r: ListRing): boolean {
  return r.viewportWidth - r.right < RING_REACH || r.left < RING_REACH;
}

/**
 * The width to give the list once it scrolls, or null to leave its width alone. A scrollbar that is always
 * shown (Windows; macOS set to "always") takes room from the entries; when the browser did not widen the list
 * by itself (the text no longer fits: contentWidth > innerWidth), it is made wider by the scrollbar's width, so
 * that no entry's text is cut off or lies under the scrollbar.
 */
export function listFitWidth(w: { naturalWidth: number; scrollbarWidth: number; contentWidth: number; innerWidth: number }): number | null {
  if (w.scrollbarWidth <= 0 || w.contentWidth <= w.innerWidth + SLACK) {
    return null;
  }
  return Math.ceil(w.naturalWidth + w.scrollbarWidth);
}
