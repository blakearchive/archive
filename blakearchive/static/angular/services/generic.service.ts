import { Injectable } from '@angular/core';

export interface GenericFactory<T = any> {
  create(config: any): T | T[];
}

@Injectable({
  providedIn: 'root'
})
export class GenericService {

  /**
   * Creates a factory that can instantiate objects from configurations
   * (AngularJS GenericService): create(list) builds one record per entry,
   * create(record) builds one.
   *
   * The supplied factory is a plain function (typically a bound instance method
   * such as `this.createObject.bind(this)`) that returns a fully-built model.
   * It must be *called*, not used with `new`: invoking a bound function with
   * `new` discards its bound `this`, which would make the service's helper
   * methods (parseJsonField, etc.) unavailable inside the factory. This mirrors
   * the original AngularJS GenericService, which also called the constructor.
   *
   * @param factory - Function that builds a model instance from a config
   */
  createFactory<T>(factory: (config: any) => T): GenericFactory<T> {
    return {
      create: (config: any): T | T[] => {
        if (Array.isArray(config)) {
          return config.map(item => factory(item));
        } else {
          return factory(config);
        }
      }
    };
  }
}
