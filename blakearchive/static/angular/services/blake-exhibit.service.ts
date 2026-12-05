import { Injectable } from '@angular/core';
import { GenericService, GenericFactory } from './generic.service';

/**
 * An exhibition as /api/exhibit/<id> returns it (AngularJS BlakeExhibit):
 * { exhibit: { exhibit_id, title, composition_date_string, article }, images: [...] }.
 * The record is copied as it is; the banner reads exhibit.exhibit.title.
 */
@Injectable({
  providedIn: 'root'
})
export class BlakeExhibitService {
  private factory: GenericFactory<any>;

  constructor(genericService: GenericService) {
    this.factory = genericService.createFactory<any>(config => copy(config));
  }

  /** One exhibition from one record, or a list from a list. */
  create(config: any): any {
    return this.factory.create(config);
  }
}

/** A deep copy of an API record (AngularJS angular.copy); undefined stays undefined. */
export function copy<T>(config: T): T {
  return config === undefined ? config : JSON.parse(JSON.stringify(config));
}
