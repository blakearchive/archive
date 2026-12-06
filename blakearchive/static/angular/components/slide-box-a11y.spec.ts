import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ApplicationStateService } from '../services/application-state.service';
import { resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';
import { SlideBoxComponent } from './slide-box.component';

@Component({
  standalone: true,
  imports: [CommonModule, SlideBoxComponent],
  template: `<app-slide-box [type]="type">
    <div *ngFor="let n of items" class="search-result-item"><a tabindex="0">Work {{ n }}</a></div>
  </app-slide-box>`
})
class HostComponent {
  type: string | undefined = 'text';
  items = [0, 1, 2, 3, 4, 5, 6, 7];
}

/** The search rows' slide box for the keyboard (unit C, C4 / D9). */
describe('SlideBoxComponent for the keyboard', () => {
  const ITEM = 235, VIEW = 1000;

  function render(type: string | null = 'text') {
    resetInputModalityForTests();
    TestBed.configureTestingModule({ providers: [ApplicationStateService] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.type = type ?? undefined;
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const box = fixture.debugElement.children[0].componentInstance as SlideBoxComponent;
    const viewport = el.querySelector('.slide-box-viewport') as HTMLElement;
    // jsdom lays nothing out: give the boxes the sizes of a 1000px row of 235px items.
    viewport.style.overflowX = 'hidden';
    Object.defineProperty(viewport, 'offsetWidth', { configurable: true, get: () => VIEW });
    const items = [...el.querySelectorAll('.search-result-item')] as HTMLElement[];
    items.forEach((it, i) => {
      Object.defineProperty(it, 'offsetLeft', { configurable: true, get: () => i * ITEM });
      Object.defineProperty(it, 'offsetWidth', { configurable: true, get: () => ITEM });
    });
    const list = el.querySelector('.slide-box-wrapper > span') as HTMLElement;
    Object.defineProperty(list, 'offsetWidth', { configurable: true, get: () => ITEM * items.length });
    (box as any).reAdjust();
    fixture.detectChanges();
    return { fixture, el, box, viewport, items, wrapper: el.querySelector('.slide-box-wrapper') as HTMLElement };
  }

  afterEach(() => { document.body.innerHTML = ''; });

  it('the arrows are named buttons, and the left one comes before the items (drawn over them as before)', () => {
    const { el } = render();
    const left = el.querySelector('.scroller-left') as HTMLElement;
    const right = el.querySelector('.scroller-right') as HTMLElement;
    expect(left.getAttribute('role')).toBe('button');
    expect(left.getAttribute('aria-label')).toBe('Scroll left');
    expect(right.getAttribute('aria-label')).toBe('Scroll right');
    expect(left.getAttribute('tabindex')).toBe('0');
    const children = [...el.querySelector('.slide-box-viewport')!.children].map(c => c.className.split(' ').slice(0, 2).join(' '));
    expect(children).toEqual(['scroller scroller-left', 'slide-box-wrapper', 'scroller scroller-right']);
    expect(left.style.zIndex).toBe('1');
  });

  it('focus on an item out of sight slides the row the least that shows it clear of the arrow, at once', () => {
    const { fixture, box, items, wrapper } = render();
    expect(box.scrollerRight).toBe(true);
    // Item 3 (705..940) is in view, left of the arrow (930..1000)? No: 940 > 930, so it slides by 10.
    items[3].querySelector('a')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    fixture.detectChanges();
    expect(box.leftOffset).toBe(1000 - 70 - 940);
    expect(wrapper.style.transition).toBe('none');
    expect(wrapper.style.left).toBe('-10px');
    // The last item: the row goes to its end (as far as the arrow would take it), and the right arrow goes.
    items[7].querySelector('a')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    fixture.detectChanges();
    expect(box.leftOffset).toBe(1000 - 8 * ITEM - 40);
    expect(box.scrollerRight).toBe(false);
    expect(box.scrollerLeft).toBe(true);
    // Back to the first: the row goes back to its start.
    items[0].querySelector('a')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    fixture.detectChanges();
    expect(box.leftOffset).toBe(0);
    expect(box.scrollerLeft).toBe(false);
  });

  it('an item already in view does not move the row; the arrows still slide with the transition', () => {
    const { fixture, box, items, wrapper, el } = render();
    items[1].querySelector('a')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    fixture.detectChanges();
    expect(box.leftOffset).toBe(0);
    expect(wrapper.style.transition).toBe('');
    items[3].querySelector('a')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    fixture.detectChanges();
    expect(wrapper.style.transition).toBe('none');
    // A click on an arrow slides by 660 as before, animated again.
    (el.querySelector('.scroller-right') as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    fixture.detectChanges();
    expect(box.leftOffset).toBe(-10 - 660);
    expect(wrapper.style.transition).toBe('');
  });

  it('does nothing for a row that is not a search row (the exhibition strip scrolls by itself)', () => {
    const { fixture, box, items } = render(null);
    items[7].querySelector('a')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    fixture.detectChanges();
    expect(box.leftOffset).toBe(0);
  });

  it('undoes a scroll of the clipped viewport made by the browser', () => {
    const { viewport, box } = render();
    let scrolled = 300;
    Object.defineProperty(viewport, 'scrollLeft', { configurable: true, get: () => scrolled, set: v => { scrolled = v; } });
    box.onViewportScroll();
    expect(scrolled).toBe(0);
  });

  it('an arrow pressed from the keyboard that disappears hands focus to the item at that end', async () => {
    const { fixture, el, items } = render();
    const right = el.querySelector('.scroller-right') as HTMLElement;
    simulateInputForTests('key', right);
    right.focus();
    right.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(right.classList.contains('hidden')).toBe(false);
    right.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(right.classList.contains('hidden')).toBe(true);
    right.blur();
    await new Promise(r => setTimeout(r, 50));
    expect(document.activeElement).toBe(items[7].querySelector('a'));
  });
});
