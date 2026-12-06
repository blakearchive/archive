import { Injectable } from '@angular/core';
import { ApplicationStateService } from './application-state.service';
import { BlakeDataService } from './blake-data.service';
import { StaticModalService } from './static-modal.service';

/**
 * The words that name an object for screen readers (alt text, button names):
 * its title and its object number, "THE BOOK of THEL, Object 2 (Bentley 2)".
 * Some titles end with a comma of their own ("THEL's Motto,"): it is left out.
 * Without a title the number alone; without both, "".
 */
export function objectLabel(object: any): string {
  // Runs of spaces and line breaks (some ids are written over several lines) count as one space.
  const title = String(object?.title ?? '').replace(/\s+/g, ' ').replace(/[\s,]+$/, '').trim();
  const id = String(object?.full_object_id ?? '').replace(/\s+/g, ' ').trim();
  return [title, id].filter(part => part).join(', ');
}

/**
 * What the object viewer on a copy page needs besides the data itself
 * (AngularJS ObjectViewerService): the objects before and after the selected
 * one, the use-restriction notice, and the switch to the supplemental views.
 */
@Injectable({
  providedIn: 'root'
})
export class ObjectViewerService {
  constructor(
    public bds: BlakeDataService,
    private appState: ApplicationStateService,
    private modal: StaticModalService
  ) {}

  /** The source description: the object's own in a virtual group, otherwise the copy's. */
  getSource(): any {
    if (this.bds.copy) {
      if (this.bds.copy.virtual) {
        return this.bds.object?.source;
      } else {
        return this.bds.copy.source;
      }
    }
  }

  /** Shows the copy's use restriction (the copyright sign under the image). */
  userestrictOpen(copy: any, object?: any): void {
    let header = null;
    if (copy?.header?.userestrict) {
      header = copy.header.userestrict['#text'];
    } else {
      // The copyright sign under the supplemental views passes no object. In a
      // virtual group, whose copy has no notice, AngularJS failed here and no
      // dialog appeared; one saying "undefined" would be no better.
      if (!object?.header?.userestrict) {
        return;
      }
      header = object.header.userestrict['#text'];
    }

    const template =
      `<div class="modal-header">
                <button type="button" class="close" ng-click="close()" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
                <h4 class="modal-title">Use Restriction</h4>
            </div>
            <div class="modal-body">
                <div>${header}</div>
            </div>`;

    this.modal.openHtml(template, 'lg');
  }

  getOvpTitle(): string | undefined {
    if (this.bds.copy !== undefined) {
      let copyPhrase = this.bds.copy.archive_copy_id == null ? '' : ', Copy ' + this.bds.copy.archive_copy_id;

      if (this.bds.copy.header) {
        copyPhrase = this.bds.copy.header.filedesc.titlestmt.title['@reg'] + copyPhrase;
      }

      return copyPhrase;
    }
  }

  /**
   * The objects Previous and Next step through: the whole copy, except in the
   * letters and the Shakespeare water colours, where they stay within the
   * group (one letter) the selected object belongs to.
   */
  private objectList(): any[] {
    const copyObjects = this.bds.copyObjects;

    if (this.bds.work?.bad_id == 'letters' || this.bds.work?.bad_id == 'shakespearewc') {
      return (copyObjects || []).filter(obj => obj.object_group == this.bds.object?.object_group);
    }

    return copyObjects;
  }

  /**
   * The neighbour of the selected object, `step` places along. A supplemental
   * view counts as the object it belongs to. False at either end of the list,
   * undefined when the selected object is not in it.
   */
  private neighbour(step: number): any {
    const list = this.objectList();
    const object = this.bds.object;

    if (!list || !object) {
      return undefined;
    }

    const obj_desc_id = object.supplemental ? object.supplemental : object.desc_id;

    for (let i = list.length; i--;) {
      if (list[i].desc_id == obj_desc_id) {
        return list[i + step] ? list[i + step] : false;
      }
    }

    return undefined;
  }

  getPreviousObject(): any {
    return this.neighbour(-1);
  }

  getNextObject(): any {
    return this.neighbour(1);
  }

  toggleSupplemental(): void {
    this.appState.updateState({ supplemental: !this.appState.getCurrentState().supplemental });
  }

  changeObject(object: any): void {
    this.bds.changeObject(object);
  }
}
