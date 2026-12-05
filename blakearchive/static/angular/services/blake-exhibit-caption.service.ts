import { Injectable } from '@angular/core';
import { GenericService, GenericFactory } from './generic.service';
import { copy } from './blake-exhibit.service';

/**
 * The captions of one image of an exhibition (AngularJS BlakeExhibitCaption).
 * /api/exhibit-captions/<id>/<image_id> answers { results: [{ caption, title,
 * exhibit_id, image_id }, ...] } and that whole answer is copied as it is: the
 * exhibition page goes through its values, as the AngularJS template did with
 * ng-repeat over the object.
 */
@Injectable({
  providedIn: 'root'
})
export class BlakeExhibitCaptionService {
  private factory: GenericFactory<any>;

  constructor(genericService: GenericService) {
    this.factory = genericService.createFactory<any>(config => copy(config));
  }

  /** One caption record from one record, or a list from a list. */
  create(config: any): any {
    return this.factory.create(config);
  }
}
