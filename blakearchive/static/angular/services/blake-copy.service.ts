import { Injectable } from '@angular/core';
import { GenericService, GenericFactory } from './generic.service';

export interface BlakeCopyConfig {
  archive_copy_id: string;
  bad_id?: string;
  title: string;
  header?: string | any;
  source?: string | any;
  virtual?: boolean;
  [key: string]: any;
}

export interface BlakeCopy extends BlakeCopyConfig {
  header: any;
  source: any;
  virtual: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class BlakeCopyService {
  private genericService: GenericFactory<BlakeCopy>;
  private readonly virtualCopyIds = [
    'biblicalwc',
    '1780swc',
    '1780smonowash',
    'biblicaltemperas',
    'letters',
    'shakespearewc',
    'gravepd',
    'pid',
    'gravewc',
    'gravewd',
    'cpd',
    'pencil1',
    'allegropenseroso',
    'miltons'
  ];

  constructor(genericService: GenericService) {
    this.genericService = genericService.createFactory<BlakeCopy>(this.createCopy.bind(this));
  }

  /**
   * Create a BlakeCopy instance from configuration
   */
  create(config: BlakeCopyConfig | BlakeCopyConfig[]): BlakeCopy | BlakeCopy[] {
    return this.genericService.create(config);
  }

  /**
   * Factory method for BlakeCopy  
   * Takes a config object and creates a BlakeCopy with proper transformations
   */
  private createCopy(config: BlakeCopyConfig): BlakeCopy {
    // Create a deep copy of the config
    const copy: BlakeCopy = {
      ...JSON.parse(JSON.stringify(config)),
      header: this.parseJsonField(config.header),
      source: this.parseJsonField(config.source),
      virtual: false
    };

    // Handle UTF-8 encoding issue for Laocoön
    if (copy.title === 'LaocoÃ¶n') {
      copy.title = 'Laocoön';
    }

    // Set virtual property based on archive_copy_id
    copy.virtual = this.isVirtualCopy(copy.archive_copy_id);

    return copy;
  }

  /**
   * Parse JSON field - handles both string and already parsed objects
   */
  private parseJsonField(field: string | any): any {
    if (typeof field === 'string') {
      try {
        return JSON.parse(field);
      } catch (error) {
        console.warn('Failed to parse JSON field:', field, error);
        return field;
      }
    }
    return field;
  }

  /**
   * Check if a copy is virtual based on its archive_copy_id
   */
  isVirtualCopy(archiveCopyId: string): boolean {
    return this.virtualCopyIds.includes(archiveCopyId);
  }
}
