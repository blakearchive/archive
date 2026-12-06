import { Directive, ElementRef, EmbeddedViewRef, Input, OnDestroy, TemplateRef, ViewContainerRef } from '@angular/core';

/**
 * ng-if and ng-show as they behaved on the AngularJS site, which loaded
 * ngAnimate: when an element with a CSS transition (the full-page overlays,
 * class "overlay", have 'transition: 0.5s') is taken away or hidden, it stays
 * on the screen with ngAnimate's classes while the animation runs, and only
 * then leaves. Nothing about the overlay changes in that time, so no
 * transition ever ends and ngAnimate closed the animation after 1.5 times its
 * length: the overlay stays 0.75 s after its close button has been clicked
 * (and has the classes of an entering element for as long after opening).
 * Elements without a transition come and go at once.
 *
 *   <div id="Overlay" class="overlay" *animateIf="state.showOverlay">        (ng-if)
 *   <div id="OverlayCopyInfo" class="overlay" [animateShow]="shown">           (ng-show)
 *
 * The classes are those ngAnimate gave the element meanwhile: ng-animate,
 * ng-leave / ng-enter and their -active forms for ng-if; ng-hide-animate,
 * ng-hide-add / ng-hide-remove and their -active forms for ng-show.
 */

/**
 * The timings ngAnimate read from an element's computed style, in seconds:
 * the longest delay, and the longest duration (a keyframe animation's times
 * its iteration count), of its transitions and animations.
 */
export function animationTimings(element: Element): { delay: number; duration: number } {
  const styles = getComputedStyle(element);
  const longest = (values: string): number => Math.max(0, ...(values || '0s').split(',').map(v => parseFloat(v) || 0));
  return {
    delay: Math.max(longest(styles.transitionDelay), longest(styles.animationDelay)),
    duration: Math.max(
      longest(styles.transitionDuration),
      longest(styles.animationDuration) * (parseInt(styles.animationIterationCount, 10) || 1)
    )
  };
}

/**
 * ngAnimate's CLOSING_TIME_BUFFER: when the element's transition never ends
 * (nothing about it actually changes, as with the overlays), the animation is
 * closed after its delay and one and a half times its duration.
 */
const CLOSING_TIME_BUFFER = 1.5;

/**
 * Runs one ngAnimate (AngularJS 1.6 $animateCss) animation on an element:
 * the preparation classes at once; a frame later the -active classes,
 * together with the class change being animated (ng-hide added or taken
 * away); it ends when the element's transition has run (transitionend /
 * animationend on the element itself, at least as long as the duration), or
 * else after the delay and 1.5 times the duration. Then the preparation and
 * -active classes are taken off and done() is called. Returns a function that
 * ends it early. An element without a transition or animation is changed at
 * once.
 */
function animate(
  element: HTMLElement,
  classes: string[],
  active: string[],
  done: () => void,
  change: { add?: string; remove?: string } = {}
): () => void {
  const applyChange = () => {
    if (change.add) {
      element.classList.add(change.add);
    }
    if (change.remove) {
      element.classList.remove(change.remove);
    }
  };

  element.classList.add(...classes);
  const { delay, duration } = animationTimings(element);
  if (!duration) {
    applyChange();
    element.classList.remove(...classes);
    done();
    return () => {};
  }

  const start = Date.now();
  const onEnd = (event: Event) => {
    const elapsed = parseFloat(((event as TransitionEvent).elapsedTime || 0).toFixed(3));
    if (event.target === element && Date.now() - start >= delay * 1000 && elapsed >= duration) {
      finish();
    }
  };
  element.addEventListener('transitionend', onEnd);
  element.addEventListener('animationend', onEnd);

  let frame: any = requestAnimationFrame(() => {
    frame = null;
    applyChange();
    element.classList.add(...active);
  });
  const timer = setTimeout(finish, (delay + CLOSING_TIME_BUFFER * duration) * 1000);
  let finished = false;

  function finish(): void {
    if (finished) {
      return;
    }
    finished = true;
    if (frame) {
      cancelAnimationFrame(frame);
      frame = null;
      applyChange();
    }
    clearTimeout(timer);
    element.removeEventListener('transitionend', onEnd);
    element.removeEventListener('animationend', onEnd);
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

    // Shown while it animates (AngularJS: .ng-hide.ng-hide-animate stays on
    // screen). ng-hide itself comes or goes with the -active classes.
    element.style.display = '';
    if (shown) {
      this.end = animate(element, ['ng-animate', 'ng-hide-animate', 'ng-hide-remove'], ['ng-hide-remove-active'], () => (this.end = null), { remove: 'ng-hide' });
    } else {
      this.end = animate(element, ['ng-animate', 'ng-hide-animate', 'ng-hide-add'], ['ng-hide-add-active'], () => {
        this.end = null;
        if (!this.shown) {
          element.style.display = 'none';
        }
      }, { add: 'ng-hide' });
    }
  }

  ngOnDestroy(): void {
    this.end?.();
  }
}

function rootElement(view: EmbeddedViewRef<any>): HTMLElement | null {
  return (view.rootNodes.find(node => node instanceof HTMLElement) as HTMLElement) || null;
}
