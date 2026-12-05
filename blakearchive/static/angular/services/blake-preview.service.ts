import { Injectable } from '@angular/core';
import { GenericService, GenericFactory } from './generic.service';
import { copy } from './blake-exhibit.service';

/**
 * A work in preview as /api/preview/<id> would return it (AngularJS
 * BlakePreview): the record is copied and its `source`, stored as JSON text in
 * `preview.source`, is parsed into `source`.
 *
 * The preview page itself does not use this: a work in preview is an ordinary
 * work with one copy, and the page loads it through the work and copy API.
 */
@Injectable({
  providedIn: 'root'
})
export class BlakePreviewService {
  private factory: GenericFactory<any>;

  constructor(genericService: GenericService) {
    this.factory = genericService.createFactory<any>(config => this.createPreview(config));
  }

  /** One preview from one record, or a list from a list. */
  create(config: any): any {
    return this.factory.create(config);
  }

  private createPreview(config: any): any {
    const preview = copy(config);
    const source = config.preview.source;
    // angular.fromJson parsed text and passed anything else through.
    preview.source = typeof source === 'string' ? JSON.parse(source) : source;
    return preview;
  }
}
