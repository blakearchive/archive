import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { HandprintBlockComponent } from './handprint-block.component';
import { ApplicationStateService } from '../services/application-state.service';

@Component({
  standalone: true,
  imports: [HandprintBlockComponent],
  template: `
    <handprint-block id="linked" link="/copy/thel.b" image="thel.b.p1.100.jpg" footer="Copy B"></handprint-block>
    <div (click)="wrapper = wrapper + 1">
      <handprint-block id="action" (action)="actions = actions + 1" image="x.100.jpg" footer="Object 1"
        [expanded]="expanded" controls="title" [current]="current" keyId="obj-1"></handprint-block>
    </div>
  `
})
class HostComponent {
  actions = 0;
  wrapper = 0;
  expanded: boolean | null = false;
  current: boolean | null = null;
}

describe('HandprintBlockComponent for the keyboard', () => {
  function render() {
    TestBed.configureTestingModule({
      providers: [{
        provide: ApplicationStateService,
        useValue: { getCurrentState: () => ({ showOverlay: false }), setShowOverlay: jest.fn(), uiState$: new BehaviorSubject({}) }
      }]
    });
    const fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const anchor = (id: string) => fixture.nativeElement.querySelector('#' + id + ' a') as HTMLElement;
    return { fixture, host: fixture.componentInstance, anchor };
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('a block with a link stays a plain link', () => {
    const { anchor } = render();
    expect(anchor('linked').getAttribute('href')).toBe('/copy/thel.b');
    expect(anchor('linked').hasAttribute('tabindex')).toBe(false);
    expect(anchor('linked').hasAttribute('role')).toBe(false);
  });

  it('a block without a link is a button and a Tab stop, with the given states', () => {
    const { fixture, host, anchor } = render();
    const a = anchor('action');
    expect(a.getAttribute('tabindex')).toBe('0');
    expect(a.getAttribute('role')).toBe('button');
    expect(a.getAttribute('aria-expanded')).toBe('false');
    expect(a.getAttribute('aria-controls')).toBe('title');
    expect(a.hasAttribute('aria-current')).toBe(false);
    expect(a.getAttribute('data-a11y-key')).toBe('obj-1');
    host.expanded = null;
    host.current = true;
    fixture.detectChanges();
    expect(a.hasAttribute('aria-expanded')).toBe(false);
    expect(a.getAttribute('aria-current')).toBe('true');
  });

  it('Enter and Space click the <a>, so the wrapper (click) runs as for the mouse', () => {
    const { host, anchor } = render();
    const a = anchor('action');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    a.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    expect(host.actions).toBe(1);
    expect(host.wrapper).toBe(1);
    a.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    expect(host.actions).toBe(1);
    a.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
    expect(host.actions).toBe(2);
    expect(host.wrapper).toBe(2);
  });

  it('a mouse press does not focus a block without a link (tabindex off for the press)', () => {
    jest.useFakeTimers();
    try {
      const { anchor } = render();
      const a = anchor('action');
      a.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      expect(a.hasAttribute('tabindex')).toBe(false);
      jest.advanceTimersByTime(0);
      expect(a.getAttribute('tabindex')).toBe('0');
      anchor('linked').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      expect(anchor('linked').hasAttribute('tabindex')).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});
