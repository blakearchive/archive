import { BannerData, bannerText, ovpTitle } from '../services/banner-title';
import { objectLabel } from '../services/object-viewer.service';

/**
 * The words of the window title of each page (WCAG 2.4.2, decision D21):
 *
 *   "<what this page is> | The William Blake Archive"
 *   "The William Blake Archive" on the home page.
 *
 * The words are those the page shows for itself (its banner title, its
 * heading), the most specific part first, parts joined with " - ". They come
 * from the same functions as the banner (services/banner-title.ts). The
 * object of a copy page or a "show me" window is named when the address names
 * it (?descId=...), as the address bar does.
 *
 * pageWords() also says whether the words are final: while the page's data is
 * still loading they are the kind of page ("Work", "Copy", ...), known from
 * the address alone. The data counts as the page's own only when it is that of
 * the address (the work, copy or exhibition with the id in the address): what
 * the page before left behind is never used.
 */

export const SITE_NAME = 'The William Blake Archive';

/** What the words are worked out from. */
export interface PageTitleInput {
  /** The address in the application: path, query, maybe #name (Router url). */
  url: string;
  /** The application state (ApplicationStateService.getCurrentState()). */
  state: any;
  /** BlakeDataService.blakeData: work, copy, copyObjects, object, exhibit. */
  data: any;
}

export interface PageWords {
  /** The kind of page: home, search, work, copy, static, exhibit, preview, showme, lightbox, cropper. */
  kind: string;
  /** The words before " | The William Blake Archive" ('' on the home page). */
  words: string;
  /** False while they are the provisional words of a page whose data has not arrived. */
  final: boolean;
}

/** The kinds of "show me" window (/new-window/<what>/...), as the banner names them (DIPLOMATIC TRANSCRIPTION, ...). */
export const SHOWME_KINDS: { [what: string]: string } = {
  text: 'Diplomatic Transcription',
  desc: 'Illustration Description',
  note: "Editors' Notes",
  enlargement: 'Enlargement',
  truesize: 'True Size'
};

/** The words while a page's data loads. */
export const PROVISIONAL: { [kind: string]: string } = {
  work: 'Work',
  copy: 'Copy',
  static: 'Page',
  exhibit: 'Archive Exhibition',
  preview: 'Work in Preview',
  showme: 'New Window'
};

/** The full window title for these words (pageWords' words: plain text already, not made plain twice). */
export function fullTitle(words: string): string {
  const clean = (words || '').trim();
  return clean ? clean + ' | ' + SITE_NAME : SITE_NAME;
}

/**
 * Plain text for a title: no HTML tags or character references, no line
 * breaks, single spaces, no empty "()" left by a missing date, no separator
 * left at either end.
 */
export function plainText(value: any): string {
  if (value === null || value === undefined) {
    return '';
  }
  let text = String(value);
  if (/[<&]/.test(text)) {
    text = text.replace(/<[^>]*>/g, ' ');
    text = decodeEntities(text);
  }
  return text
    .replace(/\s+/g, ' ')
    .replace(/\(\s*(Composed|Printed)?\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s:,|-]+|[\s:,|-]+$/g, '')
    .trim();
}

function decodeEntities(text: string): string {
  if (typeof DOMParser !== 'undefined') {
    // A document made by DOMParser runs no script and loads nothing.
    const doc = new DOMParser().parseFromString('<!doctype html><body>' + text.replace(/</g, '&lt;'), 'text/html');
    return doc.body.textContent || '';
  }
  return text.replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

/** Joins the parts that have words, most specific first. */
function join(...parts: Array<string | null | undefined>): string {
  return parts.map(plainText).filter(part => part).join(' - ');
}

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch (error) {
    return segment;
  }
}

/** The route of an address: its kind, the segments after the first, and the query. */
export function parseAddress(url: string): { kind: string; args: string[]; query: URLSearchParams; path: string } {
  const noHash = (url || '/').split('#')[0];
  const at = noHash.indexOf('?');
  const rawPath = at < 0 ? noHash : noHash.slice(0, at);
  const query = new URLSearchParams(at < 0 ? '' : noHash.slice(at + 1));
  const segments = rawPath.split('/').filter(segment => segment).map(decode);
  const path = '/' + segments.join('/');
  const [first, ...args] = segments;
  const kinds: { [segment: string]: [string, number] } = {
    search: ['search', 0],
    work: ['work', 1],
    copy: ['copy', 1],
    lightbox: ['lightbox', 0],
    staticpage: ['static', 1],
    exhibit: ['exhibit', 1],
    preview: ['preview', 1],
    'new-window': ['showme', 2],
    cropper: ['cropper', 1]
  };
  const known = first === undefined ? null : kinds[first];
  if (!known || args.length < known[1]) {
    // The router sends any other address to the home page.
    return { kind: 'home', args: [], query, path };
  }
  return { kind: known[0], args, query, path };
}

/**
 * Whether an object is one of the copy with this id: its own copy, or the
 * virtual group (Letters, Receipts, ...) it is shown in. An object that names
 * neither counts as the copy's.
 */
function belongsTo(object: any, copyId: string): boolean {
  const own = [object.copy_bad_id, object.virtualwork_id].filter(id => id);
  return own.length === 0 || own.includes(copyId);
}

/**
 * The object of the copy with this id, from the copy's list (or the selected
 * object, if it is one of this copy's). stale: the selected object has this
 * id but is another copy's, left by the page before (a work in preview whose
 * object id was still in the address): its words are not this page's.
 */
function objectOf(data: any, descId: string | null, copyId: string): { object: any; stale: boolean } {
  if (!descId) {
    return { object: null, stale: false };
  }
  const objects: any[] = Array.isArray(data.copyObjects) ? data.copyObjects : [];
  const found = objects.find(o => o && o.desc_id === descId);
  if (found) {
    return { object: found, stale: false };
  }
  if (data.object && data.object.desc_id === descId) {
    return belongsTo(data.object, copyId) ? { object: data.object, stale: false } : { object: null, stale: true };
  }
  return { object: null, stale: false };
}

function bannerData(data: any, object?: any): BannerData {
  return { work: data.work || {}, copy: data.copy || {}, object: object || {}, exhibit: data.exhibit || {} };
}

/** The words of the window title for this address, state and data. */
export function pageWords(input: PageTitleInput): PageWords {
  const result = wordsFor(input);
  // Never the home page's title for another page (data without a title).
  if (result.kind !== 'home' && !plainText(result.words)) {
    return { ...result, words: PROVISIONAL[result.kind] || 'Page' };
  }
  return { ...result, words: plainText(result.words) };
}

function wordsFor(input: PageTitleInput): PageWords {
  const { kind, args, query } = parseAddress(input.url);
  const state = input.state || {};
  const data = input.data || {};
  const provisional = (): PageWords => ({ kind, words: PROVISIONAL[kind] || '', final: false });

  switch (kind) {
    case 'home':
      return { kind, words: '', final: true };

    case 'search': {
      // The words searched for, as in the address (the page shows them with stop words removed), as
      // typed: markup and character references in them are words too ("<b>x</b>" is not a search for x),
      // as the page's heading shows them. Escaped here, since pageWords makes the words plain text.
      const searched = (query.get('search') || '').replace(/\s+/g, ' ').trim();
      const typed = searched.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      return { kind, words: searched ? 'Search results for "' + typed + '"' : 'Search results', final: true };
    }

    case 'lightbox':
      // The banner of the lightbox window: "Lightbox".
      return { kind, words: 'Lightbox', final: true };

    case 'cropper':
      // The banner of the cropper window: "Lightbox: Crop".
      return { kind, words: join('Crop', 'Lightbox'), final: true };

    case 'work':
    case 'preview': {
      if (!data.work || data.work.bad_id !== args[0]) {
        return provisional();
      }
      const banner = bannerText({ showWorkTitle: 'work', view: { mode: 'object' } }, bannerData(data));
      return { kind, words: kind === 'preview' ? join(banner, 'Work in Preview') : join(banner), final: true };
    }

    case 'copy': {
      const copy = data.copy;
      if (!copy || copy.bad_id !== args[0] || !data.work) {
        return provisional();
      }
      const descId = query.get('descId');
      const { object, stale } = objectOf(data, descId, copy.bad_id);
      // The title of the copy as the banner shows it outside Compare (no "(Selected)").
      const banner = bannerText({ showWorkTitle: 'copy', doneSettingCopy: true, view: { mode: 'object' } }, bannerData(data, object));
      // Without ?descId= the page puts its first object in the address as soon as it is shown.
      const objectsKnown = Array.isArray(data.copyObjects);
      return { kind, words: join(object ? objectLabel(object) : '', banner), final: !!descId && !stale && (!!object || objectsKnown) };
    }

    case 'showme': {
      const what = SHOWME_KINDS[args[0]] || PROVISIONAL['showme'];
      const copy = data.copy;
      if (!copy || copy.bad_id !== args[1]) {
        return { kind, words: what, final: false };
      }
      const descId = query.get('descId');
      const { object, stale } = objectOf(data, descId, copy.bad_id);
      const heading = ovpTitle({ work: data.work, copy, object: object || (stale ? null : data.object) });
      const objectsKnown = Array.isArray(data.copyObjects);
      return { kind, words: join(object ? objectLabel(object) : '', what, heading), final: !!descId && !stale && (!!object || objectsKnown) };
    }

    case 'static': {
      // StaticpageComponent says which page and sub-page it shows (state.staticPageShown).
      const shown = state.staticPageShown;
      const p = query.get('p');
      if (!shown || shown.page !== args[0] || (shown.p || null) !== (p || null)) {
        return provisional();
      }
      if (!shown.title) {
        // A page that is not in the list: the page stays empty.
        return { kind, words: 'Page not found', final: true };
      }
      const sub = shown.subTitle && plainText(shown.subTitle) !== plainText(shown.title) ? shown.subTitle : '';
      return { kind, words: join(sub, shown.title), final: true };
    }

    case 'exhibit': {
      const exhibit = data.exhibit?.exhibit;
      if (!exhibit || exhibit.exhibit_id !== args[0]) {
        return provisional();
      }
      // The banner reads "Archive Exhibition: <title> (<date>)"; the title comes first here.
      const banner = bannerText({ showWorkTitle: 'exhibit', doneSettingExhibit: true, view: { mode: 'object' } }, bannerData(data));
      const name = banner.replace(/^Archive Exhibition:\s*/, '');
      return { kind, words: join(name, 'Archive Exhibition'), final: true };
    }
  }
  return provisional();
}
