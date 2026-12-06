import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FocusTrapHandle, trapFocus } from '../a11y/focus-trap';
import { makeFocusTarget } from '../a11y/focusable';
import { lastInputWasPointer, lastPointerTarget } from '../a11y/input-modality';

let titleIds = 0;

/**
 * Shows one of the static HTML fragments under /static/html (the help pages,
 * the image-tag list) in a Bootstrap 3 modal.
 *
 * The AngularJS app did this with
 *   $modal.open({ templateUrl, controller: 'ModalController' })
 * and the only behaviour those fragments expect from the controller is a
 * working close button: ng-click="close()".
 *
 * Dialog semantics and keyboard (WCAG 2.1.2, 2.4.3, 4.1.2), with the same
 * look and the same open and close timing: role="dialog", aria-modal="true",
 * aria-labelledby pointing to the first .modal-title (given an id a moment
 * after opening, when content that a caller adds right after openHtml(), such
 * as ClientPpiModalService's component, is in place); focus goes to that title
 * (else the first heading or control); Tab and Shift+Tab stay inside (also
 * past an embedded video player); the page behind (app-root) is inert while
 * it is open; Escape closes it. On close, focus goes back at once to the
 * element that opened it, unless the modal was closed with a mouse or finger
 * press, or was opened with one and closed with Escape before any Tab (then,
 * as on the AngularJS site, it is left alone: focus put back on the opener
 * after the key would draw the ring and the opener's :focus look for someone
 * who used the mouse). A link to a
 * #name inside the fragment, followed from the keyboard, also moves focus there.
 */
@Injectable({
  providedIn: 'root'
})
export class StaticModalService {
  private closeCurrent: (() => void) | null = null;
  /** Fragments already fetched: AngularJS kept them in $templateCache, so each was requested once. */
  private templates = new Map<string, string>();

  constructor(private http: HttpClient) {}

  open(templateUrl: string, size?: 'sm' | 'lg'): void {
    const cached = this.templates.get(templateUrl);
    if (cached !== undefined) {
      this.show(cached, size);
      return;
    }
    this.http.get(templateUrl, { responseType: 'text' }).subscribe({
      next: html => {
        this.templates.set(templateUrl, html);
        this.show(html, size);
      },
      error: error => console.error(`Could not load ${templateUrl}`, error)
    });
  }

  /**
   * Shows HTML the application built itself in the same kind of modal
   * ($modal.open({ template, controller: 'ModalController', size })). A
   * button with ng-click="close()" in it closes the modal. Returns a function
   * that closes it.
   */
  openHtml(html: string, size?: 'sm' | 'lg'): () => void {
    this.show(html, size);
    return this.closeCurrent || (() => {});
  }

  /** Closes the modal that is open, if any. */
  close(): void {
    this.closeCurrent?.();
  }

  private show(html: string, size?: 'sm' | 'lg'): void {
    this.closeCurrent?.();

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop fade';
    backdrop.style.zIndex = '1040';

    // The element that opened the modal: what has focus, else (a mouse click,
    // or a screen reader's press, on something that does not take focus) what
    // the press landed on.
    const active = document.activeElement as HTMLElement | null;
    const pressed = lastPointerTarget()?.closest('a, button, [tabindex], [role=button]') as HTMLElement | null;
    const opener = active && active !== document.body ? active : pressed;

    const modal = document.createElement('div');
    modal.className = 'modal fade';
    modal.tabIndex = -1;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.style.zIndex = '1050';
    modal.style.display = 'block';

    const dialog = document.createElement('div');
    dialog.className = size ? `modal-dialog modal-${size}` : 'modal-dialog';

    const content = document.createElement('div');
    content.className = 'modal-content';
    // These are the site's own files, served from the same origin as the
    // application, so they are inserted as written. (Going through Angular's
    // sanitizer would strip the video player embedded in the help pages.)
    content.innerHTML = html;
    // The help pages embed YouTube players without a title: name the frames
    // (WCAG 4.1.2) without touching the files.
    content.querySelectorAll('iframe:not([title])').forEach(frame => frame.setAttribute('title', 'Video (YouTube player)'));

    dialog.appendChild(content);
    modal.appendChild(dialog);

    // Opened with a mouse or finger; a Tab in it later shows a keyboard user.
    const openedByPointer = lastInputWasPointer();
    let tabbed = false;
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        tabbed = true;
        // Opened with the mouse: the page behind becomes inert once Tab is used.
        trap?.applyInert();
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };

    // As ui-bootstrap 0.12 closed a modal: the dialog fades out and leaves
    // after 300 ms, then the page loses "modal-open" and the backdrop fades out
    // and leaves 150 ms later. (ui-bootstrap waited for the prefixed
    // webkitTransitionEnd, which Chrome did not send while ngAnimate listened
    // for transitionend on the same element, so it was always the full time.)
    // Once the modal is off ui-bootstrap's stack the backdrop's index is -1,
    // which put its z-index at 1040 + 1 - 10.
    let closed = false;
    let trap: FocusTrapHandle | null = null;
    let labelTimer: any = null;
    const close = () => {
      if (closed) {
        return;
      }
      closed = true;
      clearTimeout(labelTimer);
      // Focus goes back before the fade (not after a mouse close: see above).
      trap?.deactivate({ restoreFocus: !lastInputWasPointer() && !(openedByPointer && !tabbed) });
      trap = null;
      document.removeEventListener('keydown', onKeydown);
      if (this.closeCurrent === close) {
        this.closeCurrent = null;
      }
      backdrop.style.zIndex = '1031';
      removeAfterAnimate(modal, 300, () => {
        if (!this.closeCurrent) {
          document.body.classList.remove('modal-open');
        }
        removeAfterAnimate(backdrop, 150);
      });
    };

    content.querySelectorAll('[ng-click="close()"]').forEach(button => {
      button.addEventListener('click', close);
    });

    modal.addEventListener('click', event => {
      // A click on the dimmed area around the dialog.
      if (event.target === modal) {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }

      // Links to a section of the fragment itself (the image-tag index). The
      // page's <base href> would turn "#figure" into a link to the home page.
      const link = (event.target as HTMLElement).closest('a');
      const href = link?.getAttribute('href');
      if (href && href.startsWith('#')) {
        event.preventDefault();
        const name = href.slice(1);
        if (name) {
          const target = content.querySelector(`[id="${CSS.escape(name)}"], [name="${CSS.escape(name)}"]`) as HTMLElement | null;
          target?.scrollIntoView();
          if (target && !lastInputWasPointer()) {
            makeFocusTarget(target);
            target.focus({ preventScroll: true });
          }
        }
      }
    });

    document.addEventListener('keydown', onKeydown);
    document.body.classList.add('modal-open');
    document.body.append(backdrop, modal);

    // Force a layout so the "in" class animates from the faded state.
    void modal.offsetWidth;
    backdrop.classList.add('in');
    modal.classList.add('in');
    // ui-bootstrap gave the dialog the focus, unless something in it asks for it.
    if (!modal.querySelector('[autofocus]')) {
      modal.focus();
    }

    this.closeCurrent = close;

    // Tab stays inside, Escape closes, the page behind is inert (opened with
    // the mouse: from the first Tab on, as inert content changes how a mouse
    // press selects text; see DialogDirective).
    trap = trapFocus(modal, {
      returnFocus: opener,
      inert: ['app-root'],
      onEscape: () => close(),
      sentinels: true,
      focusOnActivate: false,
      deferInert: openedByPointer
    });
    // A moment later (content added by the caller right after openHtml() is
    // in place): name the dialog by its title and put focus on the title.
    labelTimer = setTimeout(() => {
      labelTimer = null;
      if (closed) {
        return;
      }
      const title = modal.querySelector('.modal-title') as HTMLElement | null;
      if (title) {
        if (!title.id) {
          title.id = 'a11y-modal-title-' + (++titleIds);
        }
        modal.setAttribute('aria-labelledby', title.id);
      }
      const asked = modal.querySelector('[autofocus]') as HTMLElement | null;
      if (asked) {
        asked.focus();
      } else if (!modal.contains(document.activeElement) || document.activeElement === modal) {
        // Only if focus has not been put somewhere inside already.
        const target = title || (modal.querySelector('h1, h2, h3, h4') as HTMLElement | null);
        if (target) {
          makeFocusTarget(target);
          target.focus();
        } else {
          trap?.focusInitial();
        }
      }
    }, 0);
  }
}

/** Takes away the "in" class, so the stylesheet fades the element out, and removes it emulateTime ms later. */
function removeAfterAnimate(element: HTMLElement, emulateTime: number, done?: () => void): void {
  setTimeout(() => {
    element.remove();
    done?.();
  }, emulateTime);
  element.classList.remove('in');
}
