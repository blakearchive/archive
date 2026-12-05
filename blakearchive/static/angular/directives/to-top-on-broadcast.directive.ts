import { Directive, ElementRef, Input, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';

/**
 * Scrolls an element back to its top when the application announces an event
 * (AngularJS to-top-on-broadcast):
 *
 *   <div class="reading-copy" to-top-on-broadcast="change::selectedObject">
 *   <div id="object-detail-tray-inner" to-top-on-broadcast="change::selectedObject" target=".panel-body">
 *
 * - to-top-on-broadcast: the name of the event (appState.emitEvent(name)).
 * - target: a selector; when given, the matching elements inside this one are
 *   scrolled instead of the element itself.
 */
@Directive({
  selector: '[to-top-on-broadcast]',
  standalone: true
})
export class ToTopOnBroadcastDirective implements OnInit, OnDestroy {
  @Input('to-top-on-broadcast') eventName = '';
  @Input() target = '';

  private destroy$ = new Subject<void>();

  constructor(
    private element: ElementRef<HTMLElement>,
    private appState: ApplicationStateService
  ) {}

  ngOnInit(): void {
    if (!this.eventName) {
      return;
    }

    this.appState.on(this.eventName)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        if (this.target) {
          this.element.nativeElement.querySelectorAll<HTMLElement>(this.target).forEach(v => {
            animateScroll(v, 'scrollTop', 0);
          });
        } else {
          animateScroll(this.element.nativeElement, 'scrollTop', 0);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

/**
 * Scrolls an element to a position over a fifth of a second, easing in and
 * out: what jQuery's .animate({ scrollTop: n }, 'fast') did.
 */
export function animateScroll(element: HTMLElement, property: 'scrollTop' | 'scrollLeft', to: number): void {
  const from = element[property];
  const duration = 200;
  const start = performance.now();

  if (from === to) {
    return;
  }

  const step = (now: number) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 0.5 - Math.cos(progress * Math.PI) / 2;
    element[property] = from + (to - from) * eased;
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  };

  requestAnimationFrame(step);
}
