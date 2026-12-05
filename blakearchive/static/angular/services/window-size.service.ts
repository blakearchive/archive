import { Injectable } from '@angular/core';

export interface WindowSize {
  height: number;
  width: number;
}

/**
 * The size of the browser window (AngularJS WindowSize): what the parts that
 * size themselves to the window (auto-height, auto-width, the information
 * tray) read when they are first shown. Afterwards they follow the
 * 'resize::resize' event, which carries the new size.
 */
@Injectable({
  providedIn: 'root'
})
export class WindowSizeService {

  get windowSize(): WindowSize {
    return {
      height: window.innerHeight,
      width: window.innerWidth
    };
  }

  get height(): number {
    return window.innerHeight;
  }

  get width(): number {
    return window.innerWidth;
  }
}
