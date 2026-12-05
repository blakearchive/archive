import { Injectable } from '@angular/core';
import { GenericService, GenericFactory } from './generic.service';

export interface BlakeFeaturedWorkConfig {
  work_id: string;
  title?: string;
  description?: string;
  image?: string;
  featured_date?: string;
  [key: string]: any;
}

export interface BlakeFeaturedWork extends BlakeFeaturedWorkConfig {
  // Inherits all properties from config
}

@Injectable({
  providedIn: 'root'
})
export class BlakeFeaturedWorkService {
  private genericService: GenericFactory<BlakeFeaturedWork>;

  constructor(genericService: GenericService) {
    this.genericService = genericService.createFactory<BlakeFeaturedWork>(this.createFeaturedWork.bind(this));
  }

  /**
   * Create a BlakeFeaturedWork instance from configuration
   */
  create(config: BlakeFeaturedWorkConfig | BlakeFeaturedWorkConfig[]): BlakeFeaturedWork | BlakeFeaturedWork[] {
    return this.genericService.create(config);
  }

  /**
   * Factory method for BlakeFeaturedWork
   * Takes a config object and creates a BlakeFeaturedWork with proper transformations
   */
  private createFeaturedWork(config: BlakeFeaturedWorkConfig): BlakeFeaturedWork {
    if (!config) {
      throw new Error('BlakeFeaturedWork config is required');
    }

    // Create a deep copy of the config
    const featuredWork: BlakeFeaturedWork = {
      ...JSON.parse(JSON.stringify(config))
    };

    return featuredWork;
  }
}
