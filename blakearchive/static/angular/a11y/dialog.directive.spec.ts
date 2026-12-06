import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DialogDirective } from './dialog.directive';
import { resetInputModalityForTests, simulateInputForTests } from './input-modality';

@Component({
  standalone: true,
  imports: [DialogDirective],
  template: `
    <div id="main-content"><button id="opener" (click)="open = true">Open</button></div>
    <div id="overlay" [a11yDialog]="open" [a11yDialogModal]="modal" [a11yDialogPointerFocus]="pointerFocus" a11yDialogLabelledby="t" a11yDialogReturnFocus="#opener"
         [style.display]="open ? 'block' : 'none'" (a11yDialogDismiss)="dismissed = dismissed + 1; open = false">
      <h1 id="t">Work information</h1>
      <a href="/x" id="one">one</a>
      <button id="close" (click)="open = false">Close</button>
    </div>
    <div id="labelled" a11yDialog a11yDialogLabel="Copy information" [a11yDialogModal]="false"></div>
  `
})
class HostComponent {
  open = false;
  modal = true;
  pointerFocus: 'move' | 'stay' = 'move';
  dismissed = 0;
}

describe('DialogDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  const el = (id: string) => fixture.nativeElement.querySelector('#' + id) as HTMLElement;

  beforeEach(() => {
    jest.useFakeTimers();
    resetInputModalityForTests();
    fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  function openWithKeyboard(): void {
    el('opener').focus();
    simulateInputForTests('key');
    host.open = true;
    fixture.detectChanges();
    jest.advanceTimersByTime(200);
  }

  it('has role dialog and a name; aria-modal only while open and modal', () => {
    expect(el('overlay').getAttribute('role')).toBe('dialog');
    expect(el('overlay').getAttribute('aria-labelledby')).toBe('t');
    expect(el('overlay').hasAttribute('aria-modal')).toBe(false);
    expect(el('labelled').getAttribute('aria-label')).toBe('Copy information');
    expect(el('labelled').hasAttribute('aria-modal')).toBe(false);
    openWithKeyboard();
    expect(el('overlay').getAttribute('aria-modal')).toBe('true');
  });

  it('on open: focus moves in (the heading), the page behind is inert', () => {
    openWithKeyboard();
    expect(document.activeElement).toBe(el('t'));
    expect(el('main-content').hasAttribute('inert')).toBe(true);
  });

  it('Escape emits (a11yDialogDismiss); closing gives focus back to the opener and ends inert', () => {
    openWithKeyboard();
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(host.dismissed).toBe(1);
    fixture.detectChanges();
    expect(el('main-content').hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(el('opener'));
  });

  it('a close with the mouse leaves focus where the press put it', () => {
    openWithKeyboard();
    simulateInputForTests('pointer', el('close'));
    el('close').click();
    fixture.detectChanges();
    expect(document.activeElement).not.toBe(el('opener'));
    expect(el('main-content').hasAttribute('inert')).toBe(false);
  });

  it('non-modal: no focus move, no inert, but Escape inside still dismisses', () => {
    host.modal = false;
    fixture.detectChanges();
    el('opener').focus();
    host.open = true;
    fixture.detectChanges();
    jest.advanceTimersByTime(200);
    expect(document.activeElement).toBe(el('opener'));
    expect(el('main-content').hasAttribute('inert')).toBe(false);
    el('one').focus();
    el('one').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(host.dismissed).toBe(1);
  });

  it('opened with the mouse, Tab pressed in it, closed with Escape: focus back on the opener (press on a <span> inside it)', () => {
    // A second opener (not the a11yDialogReturnFocus fallback), pressed on the <span> inside it.
    const other = document.createElement('a');
    other.id = 'other';
    other.setAttribute('href', '/y');
    const span = document.createElement('span');
    span.textContent = 'Open';
    other.appendChild(span);
    el('main-content').appendChild(other);
    (document.activeElement as HTMLElement | null)?.blur();
    simulateInputForTests('pointer', span);
    host.open = true;
    fixture.detectChanges();
    jest.advanceTimersByTime(200);
    // Focus is inside (on the heading, which draws nothing), not on a control.
    expect(document.activeElement).toBe(el('t'));
    simulateInputForTests('key');
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(document.activeElement).toBe(other);
  });

  it('opened with the mouse and closed with Escape at once: focus is not put back on the opener (no ring for a mouse user)', () => {
    (document.activeElement as HTMLElement | null)?.blur();
    simulateInputForTests('pointer', el('opener'));
    host.open = true;
    fixture.detectChanges();
    jest.advanceTimersByTime(200);
    expect(document.activeElement).toBe(el('t'));
    simulateInputForTests('key');
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(host.dismissed).toBe(1);
    expect(document.activeElement).not.toBe(el('opener'));
  });

  it('opened with the mouse and no heading inside: the dialog itself takes focus, not its first control', () => {
    el('t').remove();
    (document.activeElement as HTMLElement | null)?.blur();
    simulateInputForTests('pointer', el('opener'));
    host.open = true;
    fixture.detectChanges();
    jest.advanceTimersByTime(200);
    expect(document.activeElement).toBe(el('overlay'));
    expect(el('overlay').classList.contains('a11y-focus-target')).toBe(true);
    // From the keyboard the first control is the first stop (Tab from the dialog itself).
    openWithKeyboardAgain();
    expect(document.activeElement).toBe(el('one'));
  });

  it('a11yDialogPointerFocus "stay": opened with the mouse, focus stays on the opener but the dialog is modal', () => {
    host.pointerFocus = 'stay';
    fixture.detectChanges();
    el('opener').focus();
    simulateInputForTests('pointer', el('opener'));
    host.open = true;
    fixture.detectChanges();
    jest.advanceTimersByTime(200);
    expect(document.activeElement).toBe(el('opener'));
    expect(el('overlay').getAttribute('aria-modal')).toBe('true');
    expect(el('main-content').hasAttribute('inert')).toBe(true);
    // Tab from outside comes in.
    simulateInputForTests('key');
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    el('opener').dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(el('one'));
    // Escape closes it; focus goes back to the opener.
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(host.dismissed).toBe(1);
    expect(el('main-content').hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(el('opener'));
  });

  it('a11yDialogPointerFocus "stay" changes nothing for a keyboard open', () => {
    host.pointerFocus = 'stay';
    fixture.detectChanges();
    openWithKeyboard();
    expect(document.activeElement).toBe(el('t'));
  });

  function openWithKeyboardAgain(): void {
    host.open = false;
    fixture.detectChanges();
    openWithKeyboard();
  }

  it('a leaving *animateIf element (class ng-leave) counts as closed at once', async () => {
    openWithKeyboard();
    el('overlay').classList.add('ng-leave');
    await Promise.resolve();
    expect(el('main-content').hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(el('opener'));
  });
});
