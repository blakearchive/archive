import { Injectable } from '@angular/core';
import { GenericService, GenericFactory } from './generic.service';
import { copy } from './blake-exhibit.service';

/**
 * An image of an exhibition's gallery as /api/exhibit-images/<id> lists them
 * (AngularJS BlakeExhibitImage): { exhibit_id, image_id, dbi, title }. `dbi`
 * names the file under /images/exhibits/<exhibit_id>/ ('' when the gallery
 * item has no picture); `title` is HTML. The record is copied as it is.
 */
@Injectable({
  providedIn: 'root'
})
export class BlakeExhibitImageService {
  private factory: GenericFactory<any>;

  constructor(genericService: GenericService) {
    this.factory = genericService.createFactory<any>(config => copy(config));
  }

  /** One image from one record, or a list from a list. */
  create(config: any): any {
    return this.factory.create(config);
  }
}
