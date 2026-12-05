import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface ComparisonObject {
  object_id: string;
  [key: string]: any;
}

export interface ComparisonState {
  main: any;
  comparisonType: string;
  comparisonObjects: any[];
}

/**
 * The objects chosen for the Compare view (AngularJS CompareObjectsFactory).
 *
 * On a copy page the tabs "Objects from the Same Matrix", "... Production
 * Sequence", "... with a Similar Design" and "... with Matching Text" let the
 * visitor tick objects; "Compare Selected Objects" then shows them side by
 * side with the object the page is on.
 *
 * - main: the object the others are compared with ({} when there is none).
 * - comparisonType: the tab the selection was made in ('matrix', 'sequence',
 *   'motif', 'textmatch'), or '' when nothing is selected. A selection belongs
 *   to one tab: ticking an object in another tab starts a new selection.
 * - comparisonObjects: the selection, the main object first once it is set.
 *
 * The fields are plain properties, read directly by templates as they were in
 * AngularJS. Change them through the methods.
 */
@Injectable({
  providedIn: 'root'
})
export class CompareObjectsService {
  main: any = {};
  comparisonType = '';
  comparisonObjects: any[] = [];

  private stateSubject = new BehaviorSubject<ComparisonState>(this.snapshot());

  /** The three fields above, sent again after every change made through a method. */
  state$ = this.stateSubject.asObservable();

  setMainObject(obj: any): void {
    this.main = obj;
    if (!this.isComparisonObject(obj)) {
      this.comparisonObjects.unshift(obj);
    }
    this.announce();
  }

  /** The main object, {} when none has been set. */
  getMainObject(): any {
    return this.main;
  }

  resetComparisonObjects(): void {
    this.main = {};
    this.clearComparisonObjects();
  }

  isMain(obj: any): boolean {
    return obj.object_id == this.main.object_id;
  }

  addComparisonObject(obj: any): void {
    if (!this.isComparisonObject(obj)) {
      this.comparisonObjects.push(obj);
      this.announce();
    }
  }

  /** Replaces the selection with copies of these objects (and the main object, first). */
  selectAll(objects: any[]): void {
    this.comparisonObjects = objects == null ? [] : JSON.parse(JSON.stringify(objects));
    if (this.main.object_id !== undefined) {
      this.comparisonObjects.unshift(this.main);
    }
    this.announce();
  }

  removeComparisonObject(obj: any): void {
    for (let i = this.comparisonObjects.length; i--;) {
      if (this.comparisonObjects[i].object_id == obj.object_id) {
        this.comparisonObjects.splice(i, 1);
        break;
      }
    }
    this.announce();
  }

  /** Empties the selection; the main object, if there is one, stays. */
  clearComparisonObjects(): void {
    this.comparisonObjects = [];
    this.comparisonType = '';
    if (this.main.object_id !== undefined) {
      this.comparisonObjects.unshift(this.main);
    }
    this.announce();
  }

  /**
   * Whether the object is selected. With a type, only when the selection was
   * made in that tab.
   */
  isComparisonObject(obj: any, type?: string): boolean {
    if (type !== undefined) {
      if (type != this.comparisonType) {
        return false;
      }
    }
    for (let i = this.comparisonObjects.length; i--;) {
      if (this.comparisonObjects[i].object_id == obj.object_id) {
        return true;
      }
    }
    return false;
  }

  /** Called before selecting in a tab: a selection made in another tab is dropped. */
  checkCompareType(type: string): void {
    if (this.comparisonType != type && this.comparisonType != '') {
      this.clearComparisonObjects();
    }
    this.comparisonType = type;
    this.announce();
  }

  hasObjects(): boolean {
    if (this.comparisonObjects !== undefined) {
      return this.comparisonObjects.length > 0;
    }
    return false;
  }

  private snapshot(): ComparisonState {
    return {
      main: this.main,
      comparisonType: this.comparisonType,
      comparisonObjects: this.comparisonObjects
    };
  }

  private announce(): void {
    this.stateSubject.next(this.snapshot());
  }
}
