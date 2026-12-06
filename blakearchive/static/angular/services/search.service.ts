import { Injectable, Optional } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ApplicationStateService } from './application-state.service';
import { BlakeDataService } from './blake-data.service';
import { LightboxService } from './lightbox.service';
import { AnnouncerService } from '../a11y/announcer.service';

/**
 * The search page's state and actions (AngularJS SearchService). There is one
 * instance for the whole application: the banner's search box, the search
 * page, its three filter drop-downs and every part of the result rows read and
 * write the fields below directly, as the AngularJS templates did.
 *
 * Results. Each of objectResults, copyResults and workResults maps a kind of
 * match to a list of works, one entry per work:
 *
 *   [work, count, [[copy, count, [[object, count], ...]], ...]]
 *
 * The API gives the copies and objects as ids. A work's first copy (copy rows)
 * or the first object of its first copy (object rows) is fetched at once for
 * the thumbnail; the rest are fetched when the work is chosen (populateTree),
 * and the ids are replaced in place by the records. Work rows are [work, 1].
 *
 * Selection. selectedWork is the position of the chosen work in its row (-1
 * when none), selectedCopy and selectedObject the positions inside it, and
 * type the row ('text', 'copy-info', ...) whose preview box is open.
 *
 * Events: 'searchCtrl::newSearch' when new results are in, and
 * 'searchCtrl::changeResult' ({ type, objectIndex }) when another work is
 * chosen; the row's slide box and the preview's panes listen for them.
 */
@Injectable({
  providedIn: 'root'
})
export class SearchService {
  selectedWork = -1;
  selectedCopy = 0;
  selectedObject = 0;
  searching = false;
  /** Counts the searches started, so that only the answer to the last one is announced. */
  private searchCount = 0;
  queryString: any = '';
  searchingFromFilter = false;
  persistingQueryString: any = '';
  highlight: any;
  type: string | undefined;

  objectResults: any = {};
  copyResults: any = {};
  workResults: any = {};

  types = ['searchIlluminatedBooks', 'searchCommercialBookIllustrations', 'searchSeparatePrints', 'searchDrawingsPaintings', 'searchManuscripts', 'searchRelatedMaterials'];

  searchConfig: any = {
    useCompDate: true,
    usePrintDate: false,
    searchAllFields: true,
    searchTitle: false,
    searchText: false,
    searchNotes: false,
    searchImageDescriptions: false,
    searchImageKeywords: false,
    searchWorkInformation: false,
    searchCopyInformation: false,
    searchAllTypes: true,
    searchIlluminatedBooks: false,
    searchCommercialBookIllustrations: false,
    searchSeparatePrints: false,
    searchDrawingsPaintings: false,
    searchManuscripts: false,
    searchRelatedMaterials: false,
    minDate: 1772,
    maxDate: 1827
  };

  searchFields = ['searchTitle', 'searchText', 'searchNotes', 'searchImageDescriptions', 'searchImageKeywords', 'searchWorkInformation', 'searchCopyInformation'];

  searchTypes = ['searchIlluminatedBooks', 'searchCommercialBookIllustrations', 'searchSeparatePrints', 'searchDrawingsPaintings', 'searchManuscripts', 'searchRelatedMaterials'];

  stopWords = ['a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', "aren't", 'as', 'at',
    'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by',
    "can't", 'cannot', 'could', "couldn't", 'did', "didn't", 'do', 'does', "doesn't", 'doing', "don't", 'down', 'during',
    'each', 'few', 'for', 'from', 'further', 'had', "hadn't", 'has', "hasn't", 'have', "haven't", 'having',
    'he', "he'd", "he'll", "he's", 'her', 'here', "here's", 'hers', 'herself', 'him', 'himself', 'his', 'how', "how's",
    'i', "i'd", "i'll", "i'm", "i've", 'if', 'in', 'into', 'is', "isn't", 'it', "it's", 'its', 'itself', "let's",
    'me', 'more', 'most', "mustn't", 'my', 'myself', 'no', 'nor', 'not', 'of', 'off', 'on', 'once', 'only', 'or', 'other',
    'ought', 'our', 'ours   ', 'ourselves', 'out', 'over', 'own', 'same', "shan't", 'she', "she'd", "she'll", "she's",
    'should', "shouldn't", 'so', 'some', 'such', 'than', 'that', "that's", 'the', 'their', 'theirs', 'them', 'themselves',
    'then', 'there', "there's", 'these', 'they', "they'd", "they'll", "they're", "they've", 'this', 'those', 'through',
    'to', 'too', 'under', 'until', 'up', 'very', 'was', "wasn't", 'we', "we'd", "we'll", "we're", "we've", 'were',
    "weren't", 'what', "what's", 'when', "when's", 'where', "where's", 'which', 'while', 'who', "who's", 'whom', 'why',
    "why's", 'with', "won't", 'would', "wouldn't", 'you', "you'd", "you'll", "you're", "you've", 'your', 'yours',
    'yourself', 'yourselves'];

  private readonly directoryPrefix: string = (window as any).directoryPrefix || '';

  constructor(
    private bds: BlakeDataService,
    private appState: ApplicationStateService,
    private lightbox: LightboxService,
    private router: Router,
    @Optional() private announcer?: AnnouncerService
  ) {
    this.resetResults();
  }

  /**
   * What a screen reader is told when a search has come back (WCAG 4.1.3): the rows of results the page shows now
   * (the "Type" filter decides which), each with its number of works, or that there are none.
   */
  resultsMessage(): string {
    const c = this.searchConfig, all = c.searchAllFields;
    const o = this.objectResults || {}, cp = this.copyResults || {}, w = this.workResults || {};
    const rows: Array<[string, any, boolean]> = [
      ['Title', o['title'], c.searchTitle],
      ['Transcription', o['text'], c.searchText],
      ['Illustration Description', o['description'], c.searchImageDescriptions],
      ['Image Tag', o['tag'], c.searchImageKeywords],
      ["Editors' Note", o['notes'], c.searchNotes],
      ['Copy/Set/Receipt/Work-in-Preview Information', cp['copy-info'], c.searchCopyInformation],
      ['Object-in-Virtual-Group Information', o['source'], c.searchCopyInformation],
      ['Work Information', w['info'], c.searchWorkInformation]
    ];
    const shown = rows.filter(([, list, on]) => (on || all) && list && list.length > 0)
      .map(([label, list]) => label + ' ' + list.length);
    return shown.length ? 'Search results: ' + shown.join(', ') : 'No results';
  }

  /**
   * Whether the answer to a search is said: only the answer to the last search
   * started, and only while the search page is still shown. A slow answer
   * that comes after the visitor has searched again, or has left for another
   * page, is not announced over what they are reading now.
   */
  private shouldAnnounceAnswer(count: number): boolean {
    if (count !== this.searchCount) {
      return false;
    }
    const url = this.router?.url;
    return typeof url !== 'string' || /^\/search(\/|\?|#|$)/.test(url);
  }

  /** The rows shown changed without a search (the "Type" filter): say what is shown now. */
  announceResults(): void {
    if (!this.searching) {
      this.announcer?.announce(this.resultsMessage());
    }
  }

  resetResults(): void {
    this.objectResults = [];
    this.copyResults = [];
    this.workResults = [];
  }

  resetFilters(): void {
    this.searchConfig = {
      useCompDate: true,
      usePrintDate: false,
      searchAllFields: true,
      searchTitle: false,
      searchText: false,
      searchNotes: false,
      searchImageDescriptions: false,
      searchImageKeywords: false,
      searchWorks: false,
      searchCopies: false,
      searchAllTypes: true,
      searchIlluminatedBooks: false,
      searchCommercialBookIllustrations: false,
      searchCopyInformation: false,
      searchSeparatePrints: false,
      searchDrawingsPaintings: false,
      searchManuscripts: false,
      searchRelatedMaterials: false,
      minDate: 1772,
      maxDate: 1827
    };
  }

  /**
   * Runs the search in searchConfig and replaces the results.
   *
   * A search from the address (the banner's box) starts with every filter
   * reset. A search started by a filter (searchingFromFilter) searches again
   * for the words of the last search from the address, so that the box can be
   * emptied and the filters still changed; what was in the box is what the page
   * reports as the search string.
   *
   * The AngularJS version reset the medium filters through allTypes(), which
   * itself starts a search, so every search was sent twice; here the filters
   * are reset without that second round of requests.
   */
  search(): Promise<void> {
    delete this.type;
    if (!this.searchingFromFilter) {
      this.queryString = this.searchConfig.searchString;
      this.persistingQueryString = this.queryString;
      this.searchConfig.searchAllTypes = true;
      this.searchConfig.searchAllFields = true;
      this.searchConfig.minDate = 1772;
      this.searchConfig.maxDate = 1827;
      this.searchConfig.useCompDate = true;
      this.searchConfig.usePrintDate = false;
      this.allFields();
      this.searchTypes.forEach(type => this.searchConfig[type] = false);
      // allTypes() then searched again as from a filter: the search string
      // became the persisting one, which it already is.
    } else {
      this.queryString = this.searchConfig.searchString;
      this.searchConfig.searchString = this.persistingQueryString;
    }
    this.highlight = this.searchConfig.searchString;
    this.resetResults();
    this.searching = true;
    this.announcer?.announce('Searching');
    const count = ++this.searchCount;

    return new Promise<void>(resolve => {
      // A request that fails counts as no results, as in AngularJS, whose
      // BlakeDataService logged the failure and resolved with nothing (the
      // server fails, for instance, when only stop words were searched for).
      const orNothing = (request: Observable<any>) => request.pipe(catchError(() => of(undefined)));
      forkJoin([
        orNothing(this.bds.queryObjects(this.searchConfig)),
        orNothing(this.bds.queryCopies(this.searchConfig)),
        orNothing(this.bds.queryWorks(this.searchConfig))
      ]).subscribe({
        next: results => {
          // The record fetched for a thumbnail goes into the results it was
          // asked for. (AngularJS wrote it into whatever results were current
          // by then, which failed when another search had come in between.)
          this.objectResults = results[0];
          for (const type in this.objectResults) {
            const works = this.objectResults[type];
            works.forEach((work: any) => {
              this.bds.getObject(work[2][0][2][0][0]).subscribe(object => {
                work[2][0][2][0][0] = object;
              });
            });
          }
          this.copyResults = results[1];
          for (const type in this.copyResults) {
            const works = this.copyResults[type];
            works.forEach((work: any) => {
              this.bds.getCopy(work[2][0][0]).subscribe(copy => {
                work[2][0][0] = copy;
              });
            });
          }
          this.workResults = results[2];
          for (const type in this.workResults) {
            const arrayedResults: any[] = [];
            this.workResults[type].results.forEach((work: any) => {
              arrayedResults.push([work, 1]);
            });
            this.workResults[type] = arrayedResults;
          }
          this.appState.emitEvent('searchCtrl::newSearch');
          this.searchingFromFilter = false;
          this.searching = false;
          if (this.shouldAnnounceAnswer(count)) {
            this.announcer?.announce(this.resultsMessage());
          }
          resolve();
        }
      });
    });
  }

  hasObjectResults(): boolean {
    const r = this.objectResults;
    return !!(r && (
      r['title'] && r['title'].length != 0 ||
      r['tag'] && r['tag'].length != 0 ||
      r['notes'] && r['notes'].length != 0 ||
      r['text'] && r['text'].length != 0 ||
      r['text'] && r['description'].length != 0 ||
      r['source'] && r['source'].length != 0));
  }

  hasCopyResults(): boolean {
    return !!(this.copyResults && this.copyResults['copy-info'] && this.copyResults['copy-info'].length != 0);
  }

  hasWorkResults(): boolean {
    return !!(this.workResults && this.workResults['info'] && this.workResults['info'].length != 0);
  }

  hasResults(): boolean {
    return this.hasObjectResults() || this.hasCopyResults() || this.hasWorkResults();
  }

  /** The banner's search box: open the search page for what is in the box. */
  loadSearchPage(): void {
    if (this.searchConfig.searchString != null) {
      this.router.navigateByUrl(this.directoryPrefix + '/search?search=' + encodeURIComponent(this.searchConfig.searchString));
    }
  }

  /** Takes the stop words out of the search string, unless it has a phrase in double quotes. */
  removeStopWords(): void {
    if (!this.searchConfig.searchString.match(/\".*\"/g)) {
      for (let x = 0; x < this.stopWords.length; x++) {
        const re1 = new RegExp('\\s' + this.stopWords[x] + '\\s', 'g');
        const re2 = new RegExp('^' + this.stopWords[x] + '\\s', 'g');
        const re3 = new RegExp('\\s' + this.stopWords[x] + '$', 'g');
        const re4 = new RegExp('^' + this.stopWords[x] + '$', 'g');
        this.searchConfig.searchString = this.searchConfig.searchString.replace(re1, ' ');
        this.searchConfig.searchString = this.searchConfig.searchString.replace(re2, '');
        this.searchConfig.searchString = this.searchConfig.searchString.replace(re3, '');
        this.searchConfig.searchString = this.searchConfig.searchString.replace(re4, '');
      }
      this.searchConfig.searchString = this.searchConfig.searchString.replace(/\s\s*/g, ' ');
    }
  }

  /** A medium box was ticked or unticked: "Any" when none is left, then search again. */
  changeType(): void {
    let check = 0;
    this.searchTypes.forEach(type => {
      if (this.searchConfig[type]) {
        check++;
      }
    });
    this.searchConfig.searchAllTypes = check <= 0;
    this.searchingFromFilter = true;
    this.search();
  }

  /** The medium "Any" box: ticking it clears the others; either way, search again. */
  allTypes(): void {
    if (this.searchConfig.searchAllTypes) {
      this.searchTypes.forEach(type => this.searchConfig[type] = false);
    }
    this.searchingFromFilter = true;
    this.search();
  }

  /** A field box was ticked or unticked: "Any" when none is left. Only the rows shown change. */
  changeField(): void {
    let check = 0;
    this.searchFields.forEach(field => {
      if (this.searchConfig[field]) {
        check++;
      }
    });
    this.searchConfig.searchAllFields = check <= 0;
  }

  /** The field "Any" box: ticking it clears the others. */
  allFields(): void {
    if (this.searchConfig.searchAllFields) {
      this.searchFields.forEach(field => this.searchConfig[field] = false);
    }
  }

  /**
   * Fetches the copies and objects of the work at this position in a row and
   * puts them in place of their ids; the copies are then sorted by print date.
   */
  populateTree(resultTree: any[], index: number): void {
    const copyBads: any[] = [];
    const copyBadMap: any = {};
    const objectIds: any[] = [];
    const objectIdMap: any = {};

    if (Array.isArray(resultTree[index][2])) {
      resultTree[index][2].forEach((copyResults: any, copyKey: number) => {
        if (typeof copyResults[0] === 'string') {
          copyBads.push(copyResults[0]);
          // A map from bad_id to its results entry, to put the copy in place.
          copyBadMap[copyResults[0]] = copyResults;

          if (Array.isArray(resultTree[index][2][copyKey][2])) {
            resultTree[index][2][copyKey][2].forEach((objResults: any) => {
              objectIds.push(objResults[0]);
              objectIdMap[objResults[0]] = objResults;
            });
          }
        }
      });
    }

    if (copyBads.length > 0) {
      this.bds.getCopies(copyBads).subscribe((results: any[]) => {
        results.forEach(result => {
          copyBadMap[result.bad_id][0] = result;
        });
        if (Array.isArray(resultTree[index][2])) {
          resultTree[index][2].sort((a: any, b: any) => {
            if (a[0].print_date > b[0].print_date) {
              return 1;
            }
            if (a[0].print_date < b[0].print_date) {
              return -1;
            }
            return 0;
          });
        }
      });
    }
    // The first object may already be a record (it was fetched for the
    // thumbnail): only ids are asked for.
    const idsToFetch = objectIds.filter(id => typeof id === 'string');
    if (idsToFetch.length > 0) {
      this.bds.getObjects(idsToFetch).subscribe((results: any[]) => {
        results.forEach(result => {
          if (objectIdMap[result.desc_id]) {
            objectIdMap[result.desc_id][0] = result;
          }
        });
      });
    }
  }

  /** A copy or object of the open work was chosen in the preview box. */
  showHighlight(tree: string, objectIndex: number, virtualCopyIndex?: number): void {
    this.selectedObject = objectIndex;
    if (tree == 'copy') {
      this.selectedCopy = objectIndex;
    }
    if (virtualCopyIndex) {
      this.selectedCopy = virtualCopyIndex;
    }
  }

  /** The caption under a work in a row: title, date, and how many objects in how many copies matched. */
  getHandprintDescription(tree: string, results: any[], workIndex: number, label: string): string {
    switch (tree) {
      case 'work':
        return `<strong>${results[workIndex][0].title} (Composed ${results[workIndex][0].composition_date_string})</strong>`;
      default: {
        let string = `<strong>${results[workIndex][0].title} (Composed ${results[workIndex][0].composition_date_string})</strong><br>`;
        let endstring = '';

        if (label == 'Copy/Set/Receipt/Work-in-Preview Information') {
          if (results[workIndex][2].length > 1 && !results[workIndex][0].virtual) {
            string += '(' + results[workIndex][2].length + ' Copies/Sets' + ')';
          }
          if (results[workIndex][2].length == 1 && !results[workIndex][0].virtual) {
            string += '(' + results[workIndex][2].length + ' Copy/Set/Receipt/Work-in-Preview' + ')';
          }
          return string;
        }

        if (results[workIndex][1] > 1) {
          string += '(' + results[workIndex][1] + ' Objects';
          endstring = ')';
        }
        if (results[workIndex][1] == 1) {
          string += '(' + results[workIndex][1] + ' Object';
          endstring = ')';
        }
        if (results[workIndex][2].length > 1 && !results[workIndex][0].virtual) {
          string += ' across ' + results[workIndex][2].length + ' Copies/Sets';
        }
        if (results[workIndex][2].length == 1 && !results[workIndex][0].virtual) {
          string += ' across ' + results[workIndex][2].length + ' Copy/Set/Receipt/Work in Preview';
        }

        string += endstring;

        return string;
      }
    }
  }

  /** Address of the selected object's (or copy's) page, without the leading slash; a work in preview has a preview page. */
  getPreviewHref(tree: string, resultTree: any[]): string | undefined {
    try {
      switch (tree) {
        case 'object': {
          const work = resultTree[this.selectedWork][0];
          const copyBad = work.virtual || (work.image == 'preview') ? work.bad_id : resultTree[this.selectedWork][2][this.selectedCopy][0].bad_id;
          const descId = resultTree[this.selectedWork][2][this.selectedCopy][2][this.selectedObject][0].desc_id;
          if (work.image != 'preview') {
            return 'copy/' + copyBad + '?descId=' + descId;
          } else {
            return 'preview/' + copyBad + '?descId=' + descId;
          }
        }
        case 'copy': {
          const work2 = resultTree[this.selectedWork][0];
          if (work2.image != 'preview') {
            return 'copy/' + resultTree[this.selectedWork][2][this.selectedCopy][0].bad_id;
          } else {
            return 'preview/' + work2.bad_id;
          }
        }
      }
    } catch (e) {}
    return undefined;
  }

  /** Image name (without size) of the selected object or copy. */
  getPreviewImage(tree: string, resultTree: any[]): string | undefined {
    try {
      switch (tree) {
        case 'object':
          return resultTree[this.selectedWork][2][this.selectedCopy][2][this.selectedObject][0].dbi;
        case 'copy':
          return resultTree[this.selectedWork][2][this.selectedCopy][0].image;
      }
    } catch (e) {}
    return undefined;
  }

  /** Puts the selected object in the lightbox, with a title and caption as the copy page gives them. */
  addToLightBox(tree: string, resultTree: any[]): void {
    const item: any = {};
    const obj = resultTree[this.selectedWork][2][this.selectedCopy][2][this.selectedObject][0];
    item.url = '/images/' + obj.dbi + '.300.jpg';

    if (obj.copy_print_date) {
      // "virutalwork_title" is misspelt in the AngularJS source, so this branch never ran.
      if (obj.virutalwork_title) {
        item.title = obj.virtualwork_title + ' (Printed ' + obj.copy_print_date + ')';
      } else {
        item.title = obj.copy_title + ' (Printed ' + obj.copy_print_date + ')';
      }
    } else {
      if (obj.virtualwork_title) {
        item.title = obj.virtualwork_title + ' (Composed ' + obj.copy_composition_date + ')';
      } else {
        item.title = obj.copy_title + ' (Composed ' + obj.copy_composition_date + ')';
      }
    }
    item.caption = '';
    if (obj.virtualwork_title) {
      item.caption += obj.title + ', Object ' + obj.object_number;
      if (obj.copy_bad_id != 'letters' && obj.copy_bad_id != 'shakespearewc') {
        item.caption += ', ' + obj.source.objdescid.compdate['#text'] + ', ' + obj.source.repository.institution['#text'];
      }
    } else {
      if (!obj.title) {
        item.caption += obj.full_object_id;
      } else {
        item.caption += obj.title + ', ' + obj.full_object_id;
      }
      item.caption += ', ' + obj.physical_description.objsize['#text'];
    }

    // The banner's counter follows the stored list.
    this.lightbox.addToCart(item);
    this.lightbox.listCartItems().subscribe(data => this.appState.setCartItems(data));
    // The page shows nothing but the banner's counter changing; a screen reader is told (WCAG 4.1.3).
    this.announcer?.announce('Added to Lightbox');
  }

  /** File name of the thumbnail of the work at this position in a row. */
  getWorkImage(tree: string, resultTree: any[], workIndex: number): string | undefined {
    try {
      switch (tree) {
        case 'object':
          if (resultTree[workIndex][2][0][2][0][0] !== undefined) {
            // Until the object has been fetched its entry is only an id, and
            // AngularJS asked for "undefined.100.jpg"; no image is shown instead.
            if (typeof resultTree[workIndex][2][0][2][0][0] === 'string') {
              return undefined;
            }
            return resultTree[workIndex][2][0][2][0][0].dbi + '.100.jpg';
          }
          // Without an object, the AngularJS switch went on to the copy's image.
          return this.getCopyImage(resultTree, workIndex);
        case 'copy':
          return this.getCopyImage(resultTree, workIndex);
        case 'work':
          return resultTree[workIndex][0].image;
      }
    } catch (e) {}
    return undefined;
  }

  private getCopyImage(resultTree: any[], workIndex: number): string | undefined {
    if (resultTree[workIndex][0].virtual == true) {
      return resultTree[workIndex][0].image;
    } else {
      // Not fetched yet, or a copy without an image: AngularJS asked for
      // "undefined.100.jpg" or "null.100.jpg"; no image is shown instead.
      if (typeof resultTree[workIndex][2][0][0] === 'string' || resultTree[workIndex][2][0][0].image == null) {
        return undefined;
      }
      return resultTree[workIndex][2][0][0].image + '.100.jpg';
    }
  }

  /** Name of the selected object or copy under its image in the preview box. */
  getPreviewLabel(tree: string, resultTree: any[]): string | undefined {
    try {
      switch (tree) {
        case 'object':
          return resultTree[this.selectedWork][2][this.selectedCopy][2][this.selectedObject][0].full_object_id;
        case 'copy':
          if (resultTree[this.selectedWork][2][this.selectedCopy][0].archive_set_id != null) {
            return resultTree[this.selectedWork][2][this.selectedCopy][0].archive_set_id;
          } else if (resultTree[this.selectedWork][0].bad_id != 'bb134') {
            return 'Copy ' + resultTree[this.selectedWork][2][this.selectedCopy][0].archive_copy_id;
          } else if (resultTree[this.selectedWork][0].bad_id == 'bb134') {
            return 'Receipt ' + resultTree[this.selectedWork][2][this.selectedCopy][0].archive_copy_id;
          }
      }
    } catch (e) {}
    return undefined;
  }

  /** A work was chosen in a row: open its preview box. */
  showCopies(type: string, results: any[], workIndex: number): void {
    this.selectedCopy = 0;
    this.selectedObject = 0;
    this.populateTree(results, workIndex);
    this.selectedWork = workIndex;
    this.type = type;
    this.appState.emitEvent('searchCtrl::changeResult', { type: type, objectIndex: this.selectedWork });
  }

  /** Another copy was chosen in the preview's copy drop-down. */
  showObjects(copyIndex: number): void {
    this.selectedCopy = copyIndex;
  }

  getPreviewTitle(tree: string, resultTree: any[]): string | undefined {
    try {
      if (tree == 'object') {
        return resultTree[this.selectedWork][2][this.selectedCopy][2][this.selectedObject][0].title;
      }
    } catch (e) {}
    return undefined;
  }

  nextResult(type: string, resultTree: any[]): void {
    if (this.selectedWork + 1 < resultTree.length) {
      this.selectedWork += 1;
      this.selectedCopy = 0;
      this.selectedObject = 0;
      this.populateTree(resultTree, this.selectedWork);
      this.appState.emitEvent('searchCtrl::changeResult', { type: type, objectIndex: this.selectedWork });
    }
  }

  previousResult(type: string, resultTree: any[]): void {
    if (this.selectedWork > 0) {
      this.selectedWork -= 1;
      this.selectedCopy = 0;
      this.selectedObject = 0;
      this.populateTree(resultTree, this.selectedWork);
      this.appState.emitEvent('searchCtrl::changeResult', { type: type, objectIndex: this.selectedWork });
    }
  }

  closeCopies(): void {
    this.selectedWork = -1;
  }
}
