import { Injectable } from '@angular/core';
import { GenericService, GenericFactory } from './generic.service';

export interface BlakeFragmentPairConfig {
  desc_id_1: string;
  desc_id_2: string;
  relationship?: string;
  description?: string;
  [key: string]: any;
}

export interface BlakeFragmentPair extends BlakeFragmentPairConfig {
  // Inherits all properties from config
}

@Injectable({
  providedIn: 'root'
})
export class BlakeFragmentPairService {
  private genericService: GenericFactory<BlakeFragmentPair>;

  constructor(genericService: GenericService) {
    this.genericService = genericService.createFactory<BlakeFragmentPair>(this.createFragmentPair.bind(this));
  }

  /**
   * Create a BlakeFragmentPair instance from configuration
   */
  create(config: BlakeFragmentPairConfig | BlakeFragmentPairConfig[]): BlakeFragmentPair | BlakeFragmentPair[] {
    return this.genericService.create(config);
  }

  /**
   * Factory method for BlakeFragmentPair
   * Takes a config object and creates a BlakeFragmentPair with proper transformations
   */
  private createFragmentPair(config: BlakeFragmentPairConfig): BlakeFragmentPair {
    if (!config) {
      throw new Error('BlakeFragmentPair config is required');
    }

    // Create a deep copy of the config
    const fragmentPair: BlakeFragmentPair = {
      ...JSON.parse(JSON.stringify(config))
    };

    return fragmentPair;
  }
}
