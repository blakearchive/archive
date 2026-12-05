import { Injectable } from '@angular/core';
import { ApplicationStateService } from './application-state.service';
import { BlakeDataService } from './blake-data.service';

/**
 * The title and caption of the selected object as text, for the lightbox and
 * the search results (AngularJS worktitleService). The banner shows the same
 * title through the work-title component.
 */
@Injectable({
  providedIn: 'root'
})
export class WorkTitleService {
  constructor(
    private bds: BlakeDataService,
    private appState: ApplicationStateService
  ) {}

  getFullTitle(): string {
    return this.getWorkTitle() + ' ' + this.getCopyPhrase() + ' ' + this.getCompOrPrintDateString();
  }

  getWorkTitle(): string {
    const state = this.appState.getCurrentState();
    const work = this.bds.work || {};
    const copy = this.bds.copy || {};
    const object = this.bds.object || {};

    if (state.showWorkTitle == 'work') {
      return work.title;
    }

    /*COPY PAGES*/
    //For letters
    if (work.bad_id == 'letters' && object.object_group) {
      const part = String(object.object_group).match(/(to.*)/);
      if (part) {
        return part[1].charAt(0).toUpperCase() + part[1].slice(1);
      }
    }
    //For Virtual Groups
    if (work.virtual) {
      return work.title;
    }
    //For rest
    let title = '';
    if (copy.header && state.doneSettingCopy) {
      title = copy.header.filedesc?.titlestmt?.title?.['@reg'] || '';
    }
    const filedUnderThe = title.match(/(.*), The/);
    if (filedUnderThe) {
      title = 'The ' + filedUnderThe[1];
    }
    return title.trim();
  }

  getCompOrPrintDateString(): string {
    if (this.bds.work?.probable == 'printing') {
      return '(Printed ' + this.bds.copy?.print_date_string + ')';
    }
    return '(Composed ' + this.bds.work?.composition_date_string + ')';
  }

  getCopyPhrase(): string {
    if (this.bds.work?.virtual) {
      return '';
    }
    return this.bds.copy?.archive_copy_id == null ? '' : 'Copy ' + this.bds.copy.archive_copy_id;
  }

  /** The caption under the selected object in Gallery Mode. */
  getCaptionFromGallery(): string {
    return this.getCaptionFromReading(this.bds.object || {});
  }

  /** The caption under one object of the copy in Reading Mode. */
  getCaptionFromReading(obj: any): string {
    const work = this.bds.work || {};
    let caption = '';

    if (work.virtual) {
      caption += obj.title + ', Object ' + this.bds.object?.object_number;
      if (this.bds.copy?.bad_id != 'letters') {
        caption += ', ' + obj.source?.objdescid?.compdate?.['#text'] + ', ' + obj.source?.repository?.institution?.['#text'];
      }
    } else {
      if (!obj.title) {
        caption += obj.full_object_id;
      } else if (work.medium != 'exhibit') {
        caption += obj.title + ', ' + obj.full_object_id;
      } else {
        caption += obj.title;
      }
      if (work.medium != 'exhibit') {
        caption += ', ' + obj.physical_description?.objsize?.['#text'];
      }
    }

    return caption;
  }
}
