import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

/**
 * Shows one of the static HTML fragments under /static/html (the help pages,
 * the image-tag list) in a Bootstrap 3 modal.
 *
 * The AngularJS app did this with
 *   $modal.open({ templateUrl, controller: 'ModalController' })
 * and the only behaviour those fragments expect from the controller is a
 * working close button: ng-click="close()".
 */
@Injectable({
  providedIn: 'root'
})
export class StaticModalService {
  private closeCurrent: (() => void) | null = null;

  constructor(private http: HttpClient) {}

  open(templateUrl: string, size?: 'sm' | 'lg'): void {
    this.http.get(templateUrl, { responseType: 'text' }).subscribe({
      next: html => this.show(html, size),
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

    const modal = document.createElement('div');
    modal.className = 'modal fade';
    modal.tabIndex = -1;
    modal.setAttribute('role', 'dialog');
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

    dialog.appendChild(content);
    modal.appendChild(dialog);

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
      }
    };

    // As ui-bootstrap 0.12 closed a modal: the dialog fades out and leaves
    // (when its transition ends, at most 300 ms), then the page loses
    // "modal-open" and the backdrop fades out the same way (150 ms).
    let closed = false;
    const close = () => {
      if (closed) {
        return;
      }
      closed = true;
      document.removeEventListener('keydown', onKeydown);
      if (this.closeCurrent === close) {
        this.closeCurrent = null;
      }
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
          const target = content.querySelector(`[id="${CSS.escape(name)}"], [name="${CSS.escape(name)}"]`);
          target?.scrollIntoView();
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
  }
}

/** Takes away the "in" class and removes the element when its transition has ended, or after emulateTime ms. */
function removeAfterAnimate(element: HTMLElement, emulateTime: number, done?: () => void): void {
  let finished = false;
  const finish = () => {
    if (finished) {
      return;
    }
    finished = true;
    clearTimeout(timer);
    element.remove();
    done?.();
  };
  const timer = setTimeout(finish, emulateTime);
  element.addEventListener('transitionend', finish);
  element.classList.remove('in');
}
