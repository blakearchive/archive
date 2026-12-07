/**
 * The arithmetic of D23 (the "Compare with" list of Reading Mode that opens upward): places measured in the
 * window go in, "no change" or a height comes out. No layout is read here (list-fit.directive.ts measures), so
 * it is tested without a browser.
 *
 * All values are CSS pixels in window coordinates (y grows downward).
 */

/** What the directive measures with the list open and nothing of its own set on it. */
export interface ListFitMeasure {
  /** The bottom edge of the list. It stays where it is: the list hangs from bottom:100% above its button. */
  listBottom: number;
  /** The bottom edge of the banner fixed to the top of the window (0 when there is none). */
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
