import { Injectable } from '@angular/core';
import { GenericService, GenericFactory } from './generic.service';
import { copy } from './blake-exhibit.service';

/**
 * An image of a work in preview as /api/preview-images/<id> would list them
 * (AngularJS BlakePreviewImage). The record is copied as it is. Only the
 * AngularJS preview page's disabled code asked for these.
 */
@Injectable({
  providedIn: 'root'
})
export class BlakePreviewImageService {
  private factory: GenericFactory<any>;

  constructor(genericService: GenericService) {
    this.factory = genericService.createFactory<any>(config => copy(config));
  }

  /** One image from one record, or a list from a list. */
  create(config: any): any {
    return this.factory.create(config);
  }
}
