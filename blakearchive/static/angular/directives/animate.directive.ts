import { Directive, ElementRef, EmbeddedViewRef, Input, OnDestroy, TemplateRef, ViewContainerRef } from '@angular/core';

/**
 * ng-if and ng-show as they behaved on the AngularJS site, which loaded
 * ngAnimate: when an element with a CSS transition (the full-page overlays,
 * class "overlay", have 'transition: 0.5s') is taken away or hidden, it stays
 * on the screen for as long as the transition lasts, with ngAnimate's classes,
 * and only then leaves. Nothing about the overlay changes in that time, so it
 * simply stays half a second after its close button has been clicked.
 * Elements without a transition come and go at once.
 *
 *   <div id="Overlay" class="overlay" *animateIf="state.showOverlay">        (ng-if)
 *   <div id="OverlayCopyInfo" class="overlay" [animateShow]="shown">           (ng-show)
 *
 * The classes are those ngAnimate gave the element meanwhile: ng-animate,
 * ng-leave / ng-enter and their -active forms for ng-if; ng-hide-animate,
 * ng-hide-add / ng-hide-remove and their -active forms for ng-show.
 */

/** How long ngAnimate waited for an element: its longest transition or animation, delay included. */
export function animationTime(element: Element): number {
  const styles = getComputedStyle(element);
  const longest = (durations: string, delays: string): number => {
    const d = durations.split(',').map(parseFloat);
    const l = delays.split(',').map(parseFloat);
    let max = 0;
    d.forEach((duration, i) => {
      const total = (duration || 0) + (l[i % l.length] || 0);
      if (total > max) {
        max = total;
      }
    });
    return max;
  };
  const seconds = Math.max(
    longest(styles.transitionDuration || '0s', styles.transitionDelay || '0s'),
    longest(styles.animationDuration || '0s', styles.animationDelay || '0s') * (parseInt(styles.animationIterationCount, 10) || 1)
  );
  return seconds * 1000;
}

/**
 * Puts the classes of one ngAnimate animation on an element: the first set
 * at once, the -active ones a frame later (as ngAnimate did), and takes them
 * off again when it is over. Calls done() then. Returns a function that ends
 * it early.
 */
function animate(element: HTMLElement, classes: string[], active: string[], done: () => void): () => void {
  element.classList.add(...classes);
  const time = animationTime(element);
  if (!time) {
    element.classList.remove(...classes);
    done();
    return () => {};
  }

  let frame: any = requestAnimationFrame(() => {
    frame = null;
    element.classList.add(...active);
  });
  let timer: any = setTimeout(finish, time);
  let finished = false;

  function finish(): void {
    if (finished) {
      return;
    }
    finished = true;
    if (frame) {
      cancelAnimationFrame(frame);
    }
    clearTimeout(timer);
    element.classList.remove(...classes, ...active);
    done();
  }

  return finish;
}

@Directive({
  selector: '[animateIf]',
  standalone: true
})
export class AnimateIfDirective implements OnDestroy {
  private view: EmbeddedViewRef<any> | null = null;
  private endEnter: (() => void) | null = null;
  private leaving = new Set<() => void>();
  private first = true;

  constructor(private template: TemplateRef<any>, private container: ViewContainerRef) {}

  @Input() set animateIf(condition: any) {
    const first = this.first;
    this.first = false;

    if (condition && !this.view) {
      // ng-if puts the new element first, before one that is still leaving.
      const view = this.container.createEmbeddedView(this.template, {}, 0);
      this.view = view;
      const element = rootElement(view);
      if (element && !first) {
        this.endEnter = animate(element, ['ng-animate', 'ng-enter'], ['ng-enter-active'], () => (this.endEnter = null));
      }
    } else if (!condition && this.view) {
      const view = this.view;
      this.view = null;
      this.endEnter?.();
      // AngularJS ended the element's scope at once: what it shows no longer changes.
      view.detach();
      const element = rootElement(view);
      let end: (() => void) | null = null;
      const remove = () => {
        if (end) {
          this.leaving.delete(end);
        }
        if (!view.destroyed) {
          view.destroy();
        }
      };
      if (!element) {
        remove();
        return;
      }
      end = animate(element, ['ng-animate', 'ng-leave'], ['ng-leave-active'], remove);
      if (!view.destroyed) {
        this.leaving.add(end);
      }
    }
  }

  ngOnDestroy(): void {
    this.leaving.forEach(end => end());
    this.endEnter?.();
  }
}

@Directive({
  selector: '[animateShow]',
  standalone: true
})
export class AnimateShowDirective implements OnDestroy {
  private shown: boolean | null = null;
  private end: (() => void) | null = null;

  constructor(private host: ElementRef<HTMLElement>) {}

  @Input() set animateShow(condition: any) {
    const shown = !!condition;
    if (shown === this.shown) {
      return;
    }
    const first = this.shown === null;
    this.shown = shown;
    const element = this.host.nativeElement;

    this.end?.();
    if (first) {
      element.classList.toggle('ng-hide', !shown);
      element.style.display = shown ? '' : 'none';
      return;
    }

    // Shown while it animates (AngularJS: .ng-hide.ng-hide-animate stays on screen).
    element.style.display = '';
    if (shown) {
      element.classList.remove('ng-hide');
      this.end = animate(element, ['ng-animate', 'ng-hide-animate', 'ng-hide-remove'], ['ng-hide-remove-active'], () => (this.end = null));
    } else {
      element.classList.add('ng-hide');
      this.end = animate(element, ['ng-animate', 'ng-hide-animate', 'ng-hide-add'], ['ng-hide-add-active'], () => {
        this.end = null;
        if (!this.shown) {
          element.style.display = 'none';
        }
      });
    }
  }

  ngOnDestroy(): void {
    this.end?.();
  }
}

function rootElement(view: EmbeddedViewRef<any>): HTMLElement | null {
  return (view.rootNodes.find(node => node instanceof HTMLElement) as HTMLElement) || null;
}
