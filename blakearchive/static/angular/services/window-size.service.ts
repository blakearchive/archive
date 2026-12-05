import { Injectable } from '@angular/core';

export interface WindowSize {
  height: number;
  width: number;
}

/**
 * The size of the browser window (AngularJS WindowSize), which the parts that
 * size themselves to the window read: auto-height, auto-width, the
 * information tray.
 *
 * It is the space the page has, without the window's scroll bars. That is
 * what the AngularJS site worked with (its resize directive measured the
 * window with jQuery), so where scroll bars take up room the breakpoints of
 * those parts fall a scroll bar's width later than the stylesheet's.
 */
@Injectable({
  providedIn: 'root'
})
export class WindowSizeService {

  get windowSize(): WindowSize {
    return {
      height: this.height,
      width: this.width
    };
  }

  get height(): number {
    return document.documentElement.clientHeight;
  }

  get width(): number {
    return document.documentElement.clientWidth;
  }
}
