import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AnimateIfDirective, AnimateShowDirective } from './animate.directive';
import { TooltipDirective } from './tooltip.directive';

@Component({
  standalone: true,
  imports: [AnimateIfDirective, AnimateShowDirective, TooltipDirective],
  template: `
    <div id="if" class="slow" *animateIf="ifShown">ng-if</div>
    <div id="quick" *animateIf="ifShown">quick</div>
    <div id="show" class="slow" [animateShow]="showShown">ng-show</div>
    <button id="tip" tooltip="Help" tooltip-placement="bottom">?</button>
  `
})
class HostComponent {
  ifShown = true;
  showShown = true;
}

describe('animateIf / animateShow', () => {
  let fixture: ComponentFixture<HostComponent>;
  let style: HTMLStyleElement;
  const el = (id: string) => fixture.nativeElement.querySelector('#' + id) as HTMLElement | null;

  beforeEach(() => {
    jest.useFakeTimers();
    // The overlays' 'transition: 0.5s' (written out in full for jsdom).
    style = document.createElement('style');
    style.textContent = '.slow { transition-duration: 0.5s; }';
    document.head.appendChild(style);
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    style.remove();
    jest.useRealTimers();
  });

  it('keeps an element with a transition for 1.5 times its length after ng-if turns false', () => {
    fixture.componentInstance.ifShown = false;
    fixture.detectChanges();

    expect(el('if')).not.toBeNull();
    expect(el('if')!.className).toBe('slow ng-animate ng-leave');
    // An element without a transition goes at once.
    expect(el('quick')).toBeNull();

    jest.advanceTimersByTime(20);
    expect(el('if')!.className).toBe('slow ng-animate ng-leave ng-leave-active');
    jest.advanceTimersByTime(729);
    expect(el('if')).not.toBeNull();
    jest.advanceTimersByTime(1);
    expect(el('if')).toBeNull();
  });

  it('ends the animation when the transition of the element itself has run', () => {
    fixture.componentInstance.ifShown = false;
    fixture.detectChanges();
    const leaving = el('if')!;

    // A transition of a child, or one shorter than the duration, does not count.
    const child = document.createElement('span');
    leaving.appendChild(child);
    child.dispatchEvent(Object.assign(new Event('transitionend', { bubbles: true }), { elapsedTime: 0.5 }));
    leaving.dispatchEvent(Object.assign(new Event('transitionend'), { elapsedTime: 0.2 }));
    jest.advanceTimersByTime(500);
    expect(el('if')).not.toBeNull();

    leaving.dispatchEvent(Object.assign(new Event('transitionend'), { elapsedTime: 0.5 }));
    expect(el('if')).toBeNull();
  });

  it('puts a new element before one that is still leaving', () => {
    fixture.componentInstance.ifShown = false;
    fixture.detectChanges();
    fixture.componentInstance.ifShown = true;
    fixture.detectChanges();

    const both = fixture.nativeElement.querySelectorAll('#if');
    expect(both.length).toBe(2);
    expect(both[1].classList.contains('ng-leave')).toBe(true);
    jest.advanceTimersByTime(750);
    expect(fixture.nativeElement.querySelectorAll('#if').length).toBe(1);
  });

  it('leaves a hidden ng-show element displayed during its transition, then hides it', () => {
    const show = el('show')!;
    expect(show.style.display).toBe('');

    fixture.componentInstance.showShown = false;
    fixture.detectChanges();
    // ng-hide itself comes a frame later, with the -active class.
    expect(show.className).toBe('slow ng-animate ng-hide-animate ng-hide-add');
    expect(show.style.display).toBe('');
    jest.advanceTimersByTime(20);
    expect(show.className).toBe('slow ng-animate ng-hide-animate ng-hide-add ng-hide ng-hide-add-active');

    jest.advanceTimersByTime(729);
    expect(show.style.display).toBe('');
    jest.advanceTimersByTime(1);
    expect(show.style.display).toBe('none');
    expect(show.className).toBe('slow ng-hide');

    fixture.componentInstance.showShown = true;
    fixture.detectChanges();
    expect(show.style.display).toBe('');
    expect(show.className).toBe('slow ng-hide ng-animate ng-hide-animate ng-hide-remove');
    jest.advanceTimersByTime(20);
    expect(show.classList.contains('ng-hide')).toBe(false);
    jest.advanceTimersByTime(730);
    expect(show.className).toBe('slow');
  });

  it('fades a tooltip out and removes it half a second later', () => {
    const tip = el('tip')!;
    tip.dispatchEvent(new Event('mouseenter'));
    const tooltip = tip.nextElementSibling as HTMLElement;
    expect(tooltip.className).toBe('tooltip bottom fade in');
    expect(tooltip.hasAttribute('role')).toBe(false);

    tip.dispatchEvent(new Event('mouseleave'));
    expect(tip.nextElementSibling).toBe(tooltip);
    expect(tooltip.classList.contains('in')).toBe(false);
    jest.advanceTimersByTime(500);
    expect(tip.nextElementSibling).toBeNull();
  });
});
