import { Directive, ElementRef, Input, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApplicationStateService } from '../services/application-state.service';
import { animateScroll } from './to-top-on-broadcast.directive';

/**
 * Scrolls a horizontal strip to one of the elements in it when the
 * application announces an event (AngularJS left-on-broadcast). Reading view
 * and the exhibitions use it to bring the selected object into view:
 *
 *   <div id="compare" class="scrollbar" left-on-broadcast="viewSubMenu::readingMode">
 *
 * The event's payload names the element: appState.emitEvent(name, { target: '#thel-b-illbk-03' }).
 * Nothing happens until the copy has finished loading (doneSettingCopy), and
 * the scroll starts 300 ms after the event so the strip has been laid out.
 */
@Directive({
  selector: '[left-on-broadcast]',
  standalone: true
})
export class LeftOnBroadcastDirective implements OnInit, OnDestroy {
  @Input('left-on-broadcast') eventName = '';

  private destroy$ = new Subject<void>();
  private timers: any[] = [];

  constructor(
    private element: ElementRef<HTMLElement>,
    private appState: ApplicationStateService
  ) {}

  ngOnInit(): void {
    if (!this.eventName) {
      return;
    }

    this.appState.on<any>(this.eventName)
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => {
        if (data && data.target && this.appState.getCurrentState().doneSettingCopy) {
          this.timers.push(setTimeout(() => {
            const element = this.element.nativeElement;
            let target: HTMLElement | null = null;
            // jQuery's find() accepted ids that start with a digit ('#1', the
            // exhibitions' images), which querySelector rejects as a selector.
            const id = /^#([\w-]+)$/.exec(data.target);
            try {
              target = id
                ? element.querySelector<HTMLElement>('[id="' + id[1] + '"]')
                : element.querySelector<HTMLElement>(data.target);
            } catch (error) {
              // An id that does not make a valid selector matches nothing.
            }
            if (target) {
              animateScroll(element, 'scrollLeft', target.offsetLeft);
            }
          }, 300));
        }
      });
  }

  ngOnDestroy(): void {
    this.timers.forEach(timer => clearTimeout(timer));
    this.destroy$.next();
    this.destroy$.complete();
  }
}
