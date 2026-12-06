/**
 * The words of the banner title (AngularJS <work-title>), as plain functions,
 * so that the banner (WorkTitleComponent) and the window title
 * (a11y/page-title.ts) take them from one place and cannot drift apart.
 *
 * WorkTitleComponent renders the parts with links around some of them;
 * bannerText() gives the text that template shows, part for part, and its
 * test (banner-title.spec.ts) renders the component and compares.
 */

/** What the banner title reads from the application state. */
export interface BannerState {
  showWorkTitle: string;
  staticPageTitle?: string;
  doneSettingCopy?: boolean;
  doneSettingExhibit?: boolean;
  view?: { mode?: string };
}

/** The selected work, copy, object and exhibition (BlakeDataService.blakeData); {} for none. */
export interface BannerData {
  work: any;
  copy: any;
  object: any;
  exhibit: any;
}

/** The fixed notice on the home page. */
export const HOME_NOTICE = 'LATEST PUBLICATION (11/24/26): SEPARATE PLATES';

/**
 * The title part of the banner (WorkTitleComponent.getTitle()). `kept` is the
 * title worked out last: until a copy has loaded the banner keeps showing it
 * (as AngularJS did). Returns the title and the value to keep.
 */
export function bannerTitle(state: BannerState, d: BannerData, kept: string): { title: string; kept: string } {
  const showWorkTitle = state.showWorkTitle;
  const work = d.work || {};
  const copy = d.copy || {};
  const object = d.object || {};

  if (showWorkTitle === 'home' || showWorkTitle === 'work') {
    return { title: work.title || '', kept };
  }

  if (showWorkTitle === 'exhibit' && state.doneSettingExhibit) {
    return { title: (d.exhibit || {}).exhibit?.title || '', kept };
  }

  // Copy pages.
  // Letters are titled by their correspondent: "... from William Hayley" -> "From William Hayley".
  if (work.bad_id === 'letters' && object.object_group) {
    const group: string = object.object_group;
    const part = group.match(/\s(from.*)/) || group.match(/\s(to.*)/);
    return { title: part ? part[1].charAt(0).toUpperCase() + part[1].slice(1) : group, kept };
  }

  if ((work.bad_id === 'shakespearewc' || work.bad_id === 'bb49') && object.object_group) {
    return { title: object.object_group, kept: object.object_group };
  }

  // Virtual groups
  if (work.virtual) {
    return { title: work.title || '', kept };
  }

  // Until the copy has loaded, the title worked out last is shown.
  let title = kept;
  if (copy.header && state.doneSettingCopy) {
    title = copy.header.filedesc?.titlestmt?.title?.['@reg'] || '';
  }
  const filedUnderThe = title.match(/(.*), The/);
  if (filedUnderThe) {
    title = 'The ' + filedUnderThe[1];
  }
  return { title: title.trim(), kept: title };
}

/** "Printed c. 1789" or "Composed 1789" (WorkTitleComponent.getCompOrPrintDateString()). */
export function bannerDate(d: BannerData): string {
  const work = d.work || {};
  const copy = d.copy || {};
  if (work.probable === 'printing') {
    return 'Printed ' + (copy.print_date_string || '');
  }
  return 'Composed ' + (work.composition_date_string || '');
}

/** "Copy B", "#3" for receipts, the set's id, or '' (WorkTitleComponent.getCopyPhrase()). */
export function bannerCopyPhrase(d: BannerData): string {
  const work = d.work || {};
  const copy = d.copy || {};
  if (work.virtual) {
    return '';
  }
  if (copy.archive_set_id != null) {
    return copy.archive_set_id;
  }
  if (copy.archive_copy_id == null) {
    return '';
  }
  // Receipts (bb134) are numbered rather than lettered.
  return work.bad_id === 'bb134' ? '#' + copy.archive_copy_id : 'Copy ' + copy.archive_copy_id;
}

/** Angular's interpolation: null and undefined show as nothing. */
function shown(value: any): string {
  return value === null || value === undefined ? '' : String(value);
}

/**
 * The text the banner title shows (the .worktitle spans of WorkTitleComponent's
 * template, in the template's order and under the template's conditions),
 * runs of white space as one space. '' when the banner shows no title (the
 * search page: showWorkTitle '').
 */
export function bannerText(state: BannerState, d: BannerData, kept = ''): string {
  const s = state.showWorkTitle;
  if (!s) {
    return '';
  }
  const work = d.work || {};
  const copy = d.copy || {};
  const exhibit = (d.exhibit || {}).exhibit;
  const title = bannerTitle(state, d, kept).title;
  const mode = state.view?.mode;
  const parts: string[] = [];

  if (s === 'static') {
    parts.push(shown(state.staticPageTitle));
  }
  if (s === 'work') {
    parts.push(title + ' (Composed ' + shown(work.composition_date_string) + ')');
  }
  if (s === 'exhibit') {
    // The same words with and without the link of the "fakeblakesshort" exhibition.
    parts.push('Archive Exhibition: ' + title + (exhibit?.composition_date_string ? ' (' + exhibit.composition_date_string + ')' : ''));
  }
  if (s === 'home') {
    parts.push(HOME_NOTICE);
  }
  if (s !== 'home' && s !== 'exhibit' && s !== 'work' && s !== 'static' && mode !== 'compare') {
    const phrase = bannerCopyPhrase(d);
    if (copy.bad_id === 'letters') {
      parts.push('Letters (Composed ' + shown(work.composition_date_string) + '): ' + title);
    }
    if (copy.bad_id === 'shakespearewc') {
      parts.push('Illustrations to Shakespeare (Composed ' + shown(work.composition_date_string) + '): ' + title);
    }
    if (copy.bad_id !== 'letters' && copy.bad_id !== 'shakespearewc' && work.medium !== 'exhibit' && work.bad_id !== 'bb134') {
      parts.push(title + ' ' + phrase + ' (' + bannerDate(d) + ')');
    }
    if (copy.bad_id !== 'letters' && copy.bad_id !== 'shakespearewc' && work.medium !== 'exhibit' && work.bad_id === 'bb134') {
      parts.push('Receipts: ' + phrase + '--' + title);
    }
    if (copy.bad_id !== 'letters' && copy.bad_id !== 'shakespearewc' && work.medium === 'exhibit') {
      parts.push(title);
    }
  }
  if (mode === 'compare' && s !== 'static' && s !== 'exhibit' && s !== 'work') {
    parts.push(title + ' ' + bannerCopyPhrase(d) + ' (' + bannerDate(d) + ') (Selected)');
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * The heading of a "show me" window (ShowmeComponent.getOvpTitle()): the group
 * of a letter, the title of a virtual group, or the work and copy ("The Book
 * of Thel Copy B"); undefined until the copy is there.
 */
export function ovpTitle(d: { work: any; copy: any; object: any }): string | undefined {
  const copy = d.copy;
  if (copy === undefined || copy === null) {
    return undefined;
  }

  if (d.work?.virtual == true) {
    if (copy.bad_id == 'letters' || copy.bad_id == 'shakespearewc') {
      return d.object?.object_group;
    }
    return d.work.title;
  }

  let copyPhrase = copy.archive_copy_id == null ? '' : ' Copy ' + copy.archive_copy_id;

  if (copy.header) {
    let title: string = copy.header.filedesc.titlestmt.title['@reg'];
    if (title.match(/.*, The/)) {
      title = 'The ' + title.match(/(.*), The/)![1];
    }
    copyPhrase = title + copyPhrase;
  }

  return copyPhrase;
}
