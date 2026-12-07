import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, ReplaySubject, combineLatest, defer, of, throwError } from 'rxjs';
import { map, catchError, tap, switchMap } from 'rxjs/operators';
import { BlakeObjectService } from './blake-object.service';
import { BlakeCopyService } from './blake-copy.service';
import { BlakeWorkService } from './blake-work.service';
import { BlakeFragmentPairService } from './blake-fragment-pair.service';
import { BlakeExhibitService } from './blake-exhibit.service';
import { BlakeExhibitImageService } from './blake-exhibit-image.service';
import { BlakeExhibitCaptionService } from './blake-exhibit-caption.service';
import { BlakePreviewService } from './blake-preview.service';
import { BlakePreviewImageService } from './blake-preview-image.service';
import { ApplicationStateService } from './application-state.service';
import { apiId, apiIdList } from './api-id';

export interface SearchConfig {
  searchTitle?: boolean;
  workTitleOffset?: number;
  searchWorkInformation?: boolean;
  workInformationOffset?: number;
  searchImageKeywords?: boolean;
  searchText?: boolean;
  searchImageDescription?: boolean;
  searchIlluminatedBooks?: boolean;
  searchCommercialBookIllustrations?: boolean;
  searchSeparatePrints?: boolean;
  searchDrawingsPaintings?: boolean;
  searchManuscripts?: boolean;
  searchRelatedMaterials?: boolean;
  minDate?: number;
  maxDate?: number;
  [key: string]: any;
}

export interface BlakeDataState {
  featured: any;
  work: any;
  workCopies: any[];
  copy: any;
  copyObjects: any[];
  object: any;
  fragment_pairs: any[];
  exhibit: any;
  preview: any;
}

export interface TextuallyReferencedMaterial {
  objects: any[];
  copies: any[];
  works: any[];
}

@Injectable({
  providedIn: 'root'
})
export class BlakeDataService {
  private readonly directoryPrefix: string = '';
  
  public blakeData: BlakeDataState = {
    featured: {},
    work: {},
    workCopies: [],
    copy: {},
    copyObjects: [],
    object: {},
    fragment_pairs: [],
    exhibit: {},
    preview: {}
  };

  constructor(
    private http: HttpClient,
    private blakeObjectService: BlakeObjectService,
    private blakeCopyService: BlakeCopyService,
    private blakeWorkService: BlakeWorkService,
    private blakeFragmentPairService: BlakeFragmentPairService,
    private blakeExhibitService: BlakeExhibitService,
    private blakeExhibitImageService: BlakeExhibitImageService,
    private blakeExhibitCaptionService: BlakeExhibitCaptionService,
    private blakePreviewService: BlakePreviewService,
    private blakePreviewImageService: BlakePreviewImageService,
    private router: Router,
    private appState: ApplicationStateService
  ) {
    // Get directory prefix from global or assume empty
    this.directoryPrefix = (window as any).directoryPrefix || '';
  }

  // Every id below goes into its address through apiId() (or apiIdList()):
  // many come from the page's address, and a link must not be able to point
  // a request at another file of the site (see api-id.ts).

  // Query methods
  queryObjects(config: SearchConfig): Observable<any> {
    const url = `${this.directoryPrefix}/api/query_objects`;
    
    return this.http.post(url, config).pipe(
      catchError(error => {
        console.error('XHR Failed for queryObjects', error);
        throw error;
      })
    );
  }

  queryCopies(config: SearchConfig): Observable<any> {
    const url = `${this.directoryPrefix}/api/query_copies`;
    
    return this.http.post(url, config).pipe(
      catchError(error => {
        console.error('XHR Failed for queryCopies', error);
        throw error;
      })
    );
  }

  queryWorks(config: SearchConfig): Observable<any> {
    const url = `${this.directoryPrefix}/api/query_works`;
    
    return this.http.post(url, config).pipe(
      catchError(error => {
        console.error('XHR Failed for queryWorks', error);
        throw error;
      })
    );
  }

  // Object methods
  getObject(descId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/object/${apiId(descId)}`;
    
    return this.http.get(url).pipe(
      map(response => this.createBlakeObject(response)),
      catchError(error => {
        console.error('XHR Failed for getObject', error);
        throw error;
      })
    );
  }

  getObjects(descIds: string[]): Observable<any> {
    const url = `${this.directoryPrefix}/api/object/`;
    const params = new HttpParams().set('desc_ids', apiIdList(descIds));
    
    return this.http.get(url, { params }).pipe(
      map((response: any) => this.createBlakeObject(response.results)),
      catchError(error => {
        console.error('XHR Failed for getObjects: multi', error);
        throw error;
      })
    );
  }

  getFragmentPair(descId1: string, descId2: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/object/${apiId(descId1)}/${apiId(descId2)}/fragment_pair`;
    
    return this.http.get(url).pipe(
      map(response => this.createBlakeFragmentPair(response)),
      catchError(error => {
        console.error('XHR Failed for getFragmentPair', error);
        throw error;
      })
    );
  }

  getObjectsWithSameMotif(descId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/object/${apiId(descId)}/objects_with_same_motif`;
    
    return this.http.get(url).pipe(
      map((response: any) => this.createBlakeObject(response.results)),
      catchError(error => {
        console.error('XHR Failed for getObjectsWithSameMotif', error);
        throw error;
      })
    );
  }

  getObjectsFromSameMatrix(descId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/object/${apiId(descId)}/objects_from_same_matrix`;
    
    return this.http.get(url).pipe(
      map((response: any) => this.createBlakeObject(response.results)),
      catchError(error => {
        console.error('XHR Failed for getObjectsFromSameMatrix', error);
        throw error;
      })
    );
  }

  getSameMatrixObjectFromOtherCopy(descId: string, badId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/object/${apiId(descId)}/${apiId(badId)}`;
    
    return this.http.get(url).pipe(
      map(response => this.createBlakeObject(response)),
      catchError(error => {
        console.error('XHR Failed for getSameMatrixObjectFromOtherCopy', error);
        throw error;
      })
    );
  }

  getObjectsFromSameProductionSequence(descId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/object/${apiId(descId)}/objects_from_same_production_sequence`;
    
    return this.http.get(url).pipe(
      map((response: any) => this.createBlakeObject(response.results)),
      catchError(error => {
        console.error('XHR Failed for getObjectsFromSameProductionSequence', error);
        throw error;
      })
    );
  }

  getObjectsWithTextMatches(descId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/object/${apiId(descId)}/objects_with_text_matches`;
    
    return this.http.get(url).pipe(
      map((response: any) => this.createBlakeObject(response.results)),
      catchError(error => {
        console.error('XHR Failed for getObjectsWithTextMatches', error);
        throw error;
      })
    );
  }

  getSupplementalObjects(descId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/object/${apiId(descId)}/supplemental_objects`;
    
    return this.http.get(url).pipe(
      map((response: any) => this.createBlakeObject(response.results)),
      catchError(error => {
        console.error('XHR Failed for getSupplementalObjects', error);
        throw error;
      })
    );
  }

  getTextuallyReferencedMaterial(descId: string): Observable<TextuallyReferencedMaterial> {
    const url = `${this.directoryPrefix}/api/object/${apiId(descId)}/textually_referenced_materials`;
    
    return this.http.get(url).pipe(
      map((response: any) => ({
        objects: response.objects?.length ? this.createBlakeObject(response.objects) : [],
        copies: response.copies?.length ? this.createBlakeObject(response.copies) : [],
        works: response.works?.length ? this.createBlakeObject(response.works) : []
      })),
      catchError(error => {
        console.error('XHR Failed for getTextuallyReferencedMaterial', error);
        throw error;
      })
    );
  }

  // Copy methods
  getCopy(copyId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/copy/${apiId(copyId)}`;
    
    return this.http.get(url).pipe(
      map(response => this.createBlakeCopy(response)),
      catchError(error => {
        console.error('XHR Failed for getCopy', error);
        throw error;
      })
    );
  }

  getCopies(copyIds: string[]): Observable<any> {
    const url = `${this.directoryPrefix}/api/copy/`;
    const params = new HttpParams().set('bad_ids', apiIdList(copyIds));
    
    return this.http.get(url, { params }).pipe(
      map((response: any) => this.createBlakeCopy(response.results)),
      catchError(error => {
        console.error('XHR Failed for getCopies: multi', error);
        throw error;
      })
    );
  }

  getObjectsForCopy(copyId: string): Observable<any> {
    // A copy whose objects cannot be read is a copy with no objects, not a failure.
    return this.getObjectsForCopyOrFail(copyId).pipe(catchError(() => of([])));
  }

  /**
   * The same request, for a caller that must tell a failed request from a copy with no objects (Reading
   * Mode's "Compare with" says which happened): the failure is logged as above and then passed on.
   */
  getObjectsForCopyOrFail(copyId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/copy/${apiId(copyId)}/objects`;

    return this.http.get(url).pipe(
      map((response: any) => this.createBlakeObject(response.results)),
      catchError(error => {
        console.error('XHR Failed for getObjectsForCopy', error);
        console.error('Requesting:', url);
        return throwError(() => error);
      })
    );
  }

  // Work methods
  getWork(workId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/work/${apiId(workId)}`;
    
    return this.http.get(url).pipe(
      map(response => this.createBlakeWork(response)),
      catchError(error => {
        console.error('XHR Failed for getWork', error);
        throw error;
      })
    );
  }

  getWorks(): Observable<any> {
    const url = `${this.directoryPrefix}/api/work/`;
    
    return this.http.get(url).pipe(
      map((response: any) => this.createBlakeWorks(response.results)),
      catchError(error => {
        console.error('XHR Failed for getWorks: multi', error);
        throw error;
      })
    );
  }

  getCopiesForWork(workId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/work/${apiId(workId)}/copies`;
    
    return this.http.get(url).pipe(
      map((response: any) => this.createBlakeCopy(response.results)),
      catchError(error => {
        console.error('XHR Failed for getCopies: multi', error);
        throw error;
      })
    );
  }

  getFeaturedWorks(): Observable<any> {
    const url = `${this.directoryPrefix}/api/featured_work/`;
    
    return this.http.get(url).pipe(
      map((response: any) => response.results),
      catchError(error => {
        console.error('XHR Failed for getWorks: multi', error);
        throw error;
      })
    );
  }

  // Exhibit methods
  /**
   * All exhibitions, as plain records ({ exhibit_id, title, composition_date_string, ... }).
   * The work menu lists these under "Archive Exhibitions".
   */
  getExhibits(): Observable<any[]> {
    const url = `${this.directoryPrefix}/api/exhibits/`;

    return this.http.get(url).pipe(
      map((response: any) => response.results),
      catchError(error => {
        console.error('XHR Failed for getExhibits: multi', error);
        throw error;
      })
    );
  }

  getExhibit(exhibitId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/exhibit/${apiId(exhibitId)}`;
    
    return this.http.get(url).pipe(
      map(response => this.createBlakeExhibit(response)),
      catchError(error => {
        console.error('XHR Failed for getObjects: multi', error);
        throw error;
      })
    );
  }

  getImagesForExhibit(exhibitId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/exhibit-images/${apiId(exhibitId)}`;
    
    return this.http.get(url).pipe(
      map((response: any) => this.createBlakeExhibitImage(response.results)),
      catchError(error => {
        console.error('XHR Failed for getImagesForExhibit: multi', exhibitId, error);
        throw error;
      })
    );
  }

  getCaptionsForImage(exhibitId: string, imageId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/exhibit-captions/${apiId(exhibitId)}/${apiId(imageId)}`;
    
    return this.http.get(url).pipe(
      map(response => this.createBlakeExhibitCaption(response)),
      catchError(error => {
        console.error('XHR Failed for getCaptionsForImage: multi', error);
        throw error;
      })
    );
  }

  // Preview methods
  getPreview(previewId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/preview/${apiId(previewId)}`;
    
    return this.http.get(url).pipe(
      map(response => this.createBlakePreview(response)),
      catchError(error => {
        console.error('XHR Failed for getObjects: multi', error);
        throw error;
      })
    );
  }

  getImagesForPreview(previewId: string): Observable<any> {
    const url = `${this.directoryPrefix}/api/preview-images/${apiId(previewId)}`;
    
    return this.http.get(url).pipe(
      map((response: any) => this.createBlakePreviewImage(response.results)),
      catchError(error => {
        console.error('XHR Failed for getImagesForPreview: multi', previewId, error);
        throw error;
      })
    );
  }

  // The selected work, copy, object and so on, readable as the AngularJS service
  // exposed them (bds.work, bds.copyObjects, ...). They are the fields of blakeData.
  get featured(): any { return this.blakeData.featured; }
  set featured(value: any) { this.blakeData.featured = value; }
  get work(): any { return this.blakeData.work; }
  set work(value: any) { this.blakeData.work = value; }
  get workCopies(): any[] { return this.blakeData.workCopies; }
  set workCopies(value: any[]) { this.blakeData.workCopies = value; }
  get copy(): any { return this.blakeData.copy; }
  set copy(value: any) { this.blakeData.copy = value; }
  get copyObjects(): any[] { return this.blakeData.copyObjects; }
  set copyObjects(value: any[]) { this.blakeData.copyObjects = value; }
  get object(): any { return this.blakeData.object; }
  set object(value: any) { this.blakeData.object = value; }
  get fragment_pairs(): any[] { return this.blakeData.fragment_pairs; }
  set fragment_pairs(value: any[]) { this.blakeData.fragment_pairs = value; }
  get exhibit(): any { return this.blakeData.exhibit; }
  set exhibit(value: any) { this.blakeData.exhibit = value; }
  get preview(): any { return this.blakeData.preview; }
  set preview(value: any) { this.blakeData.preview = value; }

  // State management methods
  //
  // Each of these starts its work as soon as it is called and returns the
  // outcome, like the promises the AngularJS service returned: a caller may
  // subscribe to know when it is done, or call it and move on
  // (bds.changeObject(obj)). When two calls of one kind overlap, only the latest
  // sets the selection, so a slow answer cannot replace a newer choice.

  private workRequest = 0;
  private copyRequest = 0;
  private objectRequest = 0;
  private exhibitRequest = 0;
  private previewRequest = 0;

  /** The copy changeCopy() has loaded and is about to put in the address bar. */
  private copyLoadedByChangeCopy: string | null = null;

  private start<T>(work: Observable<T>): Observable<T> {
    const outcome = new ReplaySubject<T>(1);
    work.subscribe(outcome);
    return outcome.asObservable();
  }

  setSelectedWork(workId: string): Observable<void> {
    const request = ++this.workRequest;

    // A request that fails gives undefined, as in AngularJS, and that is what
    // becomes the selected work: the work shown before does not stay.
    return this.start(combineLatest([
      this.getWork(workId).pipe(catchError(() => of(undefined))),
      this.getCopiesForWork(workId).pipe(catchError(() => of(undefined)))
    ]).pipe(
      switchMap(([work, copies]) => {
        if (request !== this.workRequest) {
          return of(void 0);
        }

        this.blakeData.work = work;
        this.blakeData.workCopies = copies;

        if (!work) {
          return throwError(() => new Error('Work not found: ' + workId));
        }

        return this.setRelatedWorkObjectLinks().pipe(
          switchMap(() => {
            if (work.virtual !== true || request !== this.workRequest) {
              return of(void 0);
            }

            // A virtual work (a group such as the letters) has one "copy" holding
            // all its objects; those objects are what the work page lists.
            // Without that copy the AngularJS service failed (workCopies[0].bad_id).
            if (!copies || !copies[0]) {
              return throwError(() => new Error('No copy for virtual work: ' + workId));
            }

            return this.getObjectsForCopy(copies[0].bad_id).pipe(
              tap(data => {
                if (request !== this.workRequest) {
                  return;
                }

                if (work.bad_id === 'letters' || work.bad_id === 'shakespearewc') {
                  // One entry for each group of objects (each letter).
                  const objectGroup: any = {};
                  const objectArray: any[] = [];

                  data.forEach((obj: any) => {
                    if (objectGroup[obj.object_group] === undefined) {
                      objectGroup[obj.object_group] = obj;
                    }
                  });

                  Object.keys(objectGroup).forEach(key => objectArray.push(objectGroup[key]));

                  this.blakeData.workCopies = objectArray;
                } else {
                  this.blakeData.workCopies = this.numberVirtualWorkObjects(data);
                }
              }),
              map(() => void 0)
            );
          })
        );
      }),
      map(() => void 0)
    ));
  }

  /**
   * Related works that are single objects are stored by the object's id; turn
   * each into a link to that object in its copy. A link whose object is not in
   * the database is left as it is, and a failure here never holds up the work.
   */
  setRelatedWorkObjectLinks(): Observable<void> {
    const work = this.blakeData.work;
    const relatedWorkObjects = (work?.related_works || []).filter((obj: any) =>
      obj.type === 'object' && obj.link
    );

    if (relatedWorkObjects.length === 0) {
      return of(void 0);
    }

    // The link is the object's id, or already "copy/xxx?descId=yyy".
    const extractDescId = (link: string): string =>
      link.indexOf('descId=') !== -1 ? link.split('descId=')[1] : link;

    const objectIds = relatedWorkObjects.map((obj: any) => extractDescId(obj.link));

    return this.getObjects(objectIds).pipe(
      tap(data => {
        work.related_works.forEach((obj: any) => {
          if (obj.type === 'object' && obj.link) {
            const descId = extractDescId(obj.link);
            const matchingObject = (data || []).filter((o: any) => o.desc_id === descId);
            if (matchingObject.length > 0) {
              // An object of a virtual group is shown in its group, not in its copy.
              const copyId = matchingObject[0].virtualwork_id || matchingObject[0].copy_bad_id;
              if (copyId) {
                obj.link = `/copy/${copyId}?descId=${descId}`;
              }
            }
          }
        });
      }),
      map(() => void 0),
      catchError(() => of(void 0))
    );
  }

  setWorkNoCopies(workId: string): Observable<void> {
    const request = ++this.workRequest;

    // As in AngularJS, a work that cannot be loaded is selected as undefined.
    return this.start(this.getWork(workId).pipe(
      catchError(() => of(undefined)),
      tap(data => {
        if (request === this.workRequest) {
          this.blakeData.work = data;
        }
      }),
      map(() => void 0)
    ));
  }

  /**
   * Loads the copy, its objects and its work, then starts selecting the object
   * (descId, or the copy's first object). As in AngularJS, it is done as soon
   * as the copy is in place, without waiting for the object: the copy page
   * marks the copy as loaded (doneSettingCopy) before the object arrives, so
   * the object's 'viewSubMenu::readingMode' announcement finds it loaded.
   */
  setSelectedCopy(copyId: string, descId?: string | null): Observable<void> {
    return this.start(this.selectCopy(copyId, descId, true, false).pipe(map(() => void 0)));
  }

  /**
   * The work of setSelectedCopy and changeCopy. With waitForObject it ends once
   * the object is chosen and gives true when an object was selected; without,
   * it ends as soon as the copy is in place.
   */
  private selectCopy(copyId: string, descId: string | null | undefined, updateUrl: boolean,
                     waitForObject: boolean): Observable<boolean> {
    const request = ++this.copyRequest;
    const workBadMatch = copyId.indexOf('.');
    const workId = workBadMatch > 0 ? copyId.substring(0, workBadMatch) : copyId;

    // The requests go out in the AngularJS order: the copy, its objects, then the
    // work and its copies (setSelectedWork starts when it is subscribed to).
    return combineLatest([
      this.getCopy(copyId).pipe(catchError(() => of(null))),
      this.getObjectsForCopy(copyId),
      defer(() => this.setSelectedWork(workId))
    ]).pipe(
      switchMap(([copy, copyObjects]) => {
        if (request !== this.copyRequest) {
          return of(false);
        }

        // Bad or mismatched copyId (e.g. a virtual work's object id used instead
        // of its group id) yields no copy. The copy page then goes to the home page.
        if (!copy) {
          return throwError(() => new Error('Copy not found: ' + copyId));
        }

        this.blakeData.copy = copy;
        this.blakeData.copyObjects = copyObjects;

        // Programmatically order objects if "copy" is a virtual group, then
        // replace the number in the full object id.
        if (this.blakeData.work.virtual === true &&
            this.blakeData.work.bad_id !== 'letters' &&
            this.blakeData.work.bad_id !== 'shakespearewc') {
          this.blakeData.copyObjects = this.numberVirtualWorkObjects(this.blakeData.copyObjects);
        }

        // Set the selected object
        // An object id that is not in the database leaves the copy without a
        // selected object; it is not a reason to leave the copy.
        const selectedObject$ = descId
          ? this.getObject(descId).pipe(catchError(() => of(null)))
          : of(this.blakeData.copyObjects?.[0]);

        const selection = selectedObject$.pipe(
          switchMap(object =>
            request === this.copyRequest && object
              ? this.selectObject(object, updateUrl).pipe(map(() => true))
              : of(false)
          )
        );

        if (waitForObject) {
          // An object that cannot be shown does not keep the copy from changing
          // (AngularJS changed copy without waiting for the object).
          return selection.pipe(catchError(() => of(false)));
        }
        this.start(selection);
        return of(false);
      })
    );
  }

  numberVirtualWorkObjects(objects: any[]): any[] {
    let inc = 1;
    objects.forEach((obj: any) => {
      if (!obj.supplemental) {
        obj.full_object_id = `Object ${inc} ${obj.full_object_id.replace(/object [\d]+/gi, '')}`;
        inc++;
      }
    });
    return objects;
  }

  setSelectedObject(descId: string): Observable<void> {
    return this.start(this.getObject(descId).pipe(
      switchMap(obj => this.selectObject(obj, true))
    ));
  }

  /**
   * Loads what the copy page shows alongside an object: the objects printed
   * from the same matrix, from the same production sequence, with the same
   * motif, its supplemental views, the materials its text refers to and the
   * objects with matching text. Kept on the object, so it is fetched once.
   */
  setFromSameX(object: any): Observable<void> {
    if (object.matrix !== undefined) {
      return of(void 0);
    }

    object.matrix = {};
    object.sequence = {};
    object.motif = {};
    object.supplemental_objects = {};
    object.textmatch = {};

    const descIdForSuppQuery = object.supplemental ? object.supplemental : object.desc_id;
    // A failed request gives undefined, as the AngularJS getters did.
    const orNothing = (source: Observable<any>): Observable<any> => source.pipe(catchError(() => of(undefined)));
    // AngularJS passed each list through BlakeObject.create(), which fails on
    // undefined: a list that could not be loaded stops there, the lists after it
    // keep {} and the object is not selected.
    const list = (value: any, name: string): any => {
      if (value == null) {
        throw new Error('Could not load ' + name + ' for ' + object.desc_id);
      }
      return value;
    };

    return combineLatest([
      orNothing(this.getObjectsFromSameMatrix(object.desc_id)),
      orNothing(this.getObjectsFromSameProductionSequence(object.desc_id)),
      orNothing(this.getObjectsWithSameMotif(object.desc_id)),
      orNothing(this.getSupplementalObjects(descIdForSuppQuery)),
      orNothing(this.getTextuallyReferencedMaterial(object.desc_id)),
      orNothing(this.getObjectsWithTextMatches(object.desc_id))
    ]).pipe(
      tap(([matrix, sequence, motif, supplementalObjects, textRef, textMatch]) => {
        object.matrix = list(matrix, 'matrix');
        object.sequence = list(sequence, 'sequence');
        object.motif = list(motif, 'motif');
        object.text_ref = textRef;
        object.supplemental_objects = list(supplementalObjects, 'supplemental_objects');
        object.textmatch = list(textMatch, 'textmatch');
      }),
      map(() => void 0)
    );
  }

  /**
   * Makes this the selected object. On a copy page the address bar follows
   * (?descId=...), and 'change::selectedObject' is announced to whoever listens.
   */
  changeObject(object: any): Observable<void> {
    return this.start(this.selectObject(object, true));
  }

  private selectObject(object: any, updateUrl: boolean): Observable<void> {
    const request = ++this.objectRequest;

    return this.setFromSameX(object).pipe(
      tap(() => {
        if (request !== this.objectRequest) {
          return;
        }

        this.blakeData.object = object;

        if (!object.supplemental) {
          if (updateUrl) {
            this.setUrlDescId(object.desc_id);
          }
          const target = '#' + object.desc_id.replace(/\./g, '-');
          this.appState.emitEvent('viewSubMenu::readingMode', { target });
        }

        this.appState.emitEvent('change::selectedObject');
      }),
      map(() => void 0)
    );
  }

  /** Puts the object's id in the address bar of a copy page, a "show me" window or a work in preview. */
  private setUrlDescId(descId: string): void {
    const tree = this.router.parseUrl(this.router.url);
    const path = this.router.url.split(/[?#]/)[0];

    if (!path.startsWith('/copy/') && !path.startsWith('/new-window/') && !path.startsWith('/preview/')) {
      return;
    }

    const current = tree.queryParams['descId'];
    if (current === descId) {
      return;
    }

    this.router.navigate([], {
      queryParams: { descId },
      queryParamsHandling: 'merge',
      // The first object of a copy opened without one completes the address
      // rather than adding a step to the browser's history.
      replaceUrl: !current
    });
  }

  /**
   * Moves the copy page to another copy (and object) without leaving the view
   * the visitor is in: reading view and Compare use this.
   */
  changeCopy(copyId: string, descId?: string): Observable<void> {
    this.blakeData.fragment_pairs = [];

    // The address is changed once the object is chosen, so it names that object.
    // AngularJS put descId in the address with the copy, and the object then
    // replaced it with its own id unless it was a supplemental view.
    return this.start(this.selectCopy(copyId, descId, false, true).pipe(
      tap(chosen => {
        const selected = this.blakeData.object;
        const queryParams: any = {};
        if (descId) {
          queryParams.descId = descId;
        } else if (chosen && selected?.desc_id && !selected.supplemental) {
          queryParams.descId = selected.desc_id;
        }

        this.copyLoadedByChangeCopy = copyId;
        // samePage: the page is not a new one and keeps its place
        // (AngularJS $location.path(path, false)); read by app.component.ts.
        this.router.navigate(['/copy', copyId], { queryParams, state: { samePage: true } });
      }),
      map(() => void 0)
    ));
  }

  /**
   * True, once, when the copy the address bar now names was put there by
   * changeCopy(): it is already loaded, so the copy page keeps its view.
   */
  takeCopyLoadedByChangeCopy(copyId: string): boolean {
    const loaded = this.copyLoadedByChangeCopy === copyId;
    this.copyLoadedByChangeCopy = null;
    return loaded;
  }

  setSelectedExhibit(exhibitId: string): Observable<void> {
    const request = ++this.exhibitRequest;

    // As in AngularJS, an exhibition that cannot be loaded is selected as
    // undefined, and the selection is still done.
    return this.start(this.getExhibit(exhibitId).pipe(
      catchError(() => of(undefined)),
      tap(exhibit => {
        if (request === this.exhibitRequest) {
          this.blakeData.exhibit = exhibit;
        }
      }),
      map(() => void 0)
    ));
  }

  setSelectedPreview(previewId: string): Observable<void> {
    const request = ++this.previewRequest;

    // As setSelectedExhibit: a failed request selects undefined.
    return this.start(this.getPreview(previewId).pipe(
      catchError(() => of(undefined)),
      tap(preview => {
        if (request === this.previewRequest) {
          this.blakeData.preview = preview;
        }
      }),
      map(() => void 0)
    ));
  }

  // Factory methods for creating Blake models. These delegate to the dedicated
  // model services, which apply the transformations (JSON field parsing,
  // alternative-spelling extraction, etc.) the AngularJS factories used to do.
  // Null/undefined is passed through so empty API responses don't throw.
  private createBlakeObject(data: any): any {
    return data == null ? data : this.blakeObjectService.create(data);
  }

  private createBlakeCopy(data: any): any {
    return data == null ? data : this.blakeCopyService.create(data);
  }

  private createBlakeWork(data: any): any {
    return data == null ? data : this.blakeWorkService.create(data);
  }

  /**
   * Builds every work in a list. A work the model rejects (a medium it does
   * not know) is left out rather than failing the whole list: the works menu
   * is built from this, and the AngularJS menu skipped such a work too.
   */
  private createBlakeWorks(rows: any[]): any[] {
    const works: any[] = [];
    for (const row of rows || []) {
      try {
        works.push(this.blakeWorkService.create(row));
      } catch (error) {
        console.warn('Leaving out a work that could not be read:', row && row.bad_id, error);
      }
    }
    return works;
  }

  private createBlakeFragmentPair(data: any): any {
    return data == null ? data : this.blakeFragmentPairService.create(data);
  }

  private createBlakeExhibit(data: any): any {
    return data == null ? data : this.blakeExhibitService.create(data);
  }

  private createBlakeExhibitImage(data: any): any {
    return data == null ? data : this.blakeExhibitImageService.create(data);
  }

  private createBlakeExhibitCaption(data: any): any {
    return data == null ? data : this.blakeExhibitCaptionService.create(data);
  }

  private createBlakePreview(data: any): any {
    return data == null ? data : this.blakePreviewService.create(data);
  }

  private createBlakePreviewImage(data: any): any {
    return data == null ? data : this.blakePreviewImageService.create(data);
  }
}
