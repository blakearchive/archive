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
 * As in the AngularJS site, the size is not read afresh each time:
 *
 * - it starts as window.innerWidth / innerHeight, the size of the window with
 *   the room its scroll bars take;
 * - the application (app.component.ts, the AngularJS resize directive on
 *   <body>) measures the room the page has, without the scroll bars, as
 *   jQuery's $(window).innerWidth() / innerHeight() did, and writes that here
 *   300 ms after it has started and 300 ms after each change, just before it
 *   announces 'resize::resize'.
 *
 * So a part created in the first moments of the application works with the
 * size that includes the scroll bar, and a part created later with the size
 * without it, as on the AngularJS site.
 */
@Injectable({
  providedIn: 'root'
})
export class WindowSizeService {
  height: number = window.innerHeight;
  width: number = window.innerWidth;

  get windowSize(): WindowSize {
    return {
      height: this.height,
      width: this.width
    };
  }

  /** The room the page has now, without the window's scroll bars ($(window).innerWidth() / innerHeight()). */
  measure(): WindowSize {
    return {
      height: document.documentElement.clientHeight,
      width: document.documentElement.clientWidth
    };
  }
}
