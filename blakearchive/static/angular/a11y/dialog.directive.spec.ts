import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DialogDirective } from './dialog.directive';
import { resetInputModalityForTests, simulateInputForTests } from './input-modality';

@Component({
  standalone: true,
  imports: [DialogDirective],
  template: `
    <div id="main-content"><button id="opener" (click)="open = true">Open</button></div>
    <div id="overlay" [a11yDialog]="open" [a11yDialogModal]="modal" a11yDialogLabelledby="t" a11yDialogReturnFocus="#opener"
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

  it('a leaving *animateIf element (class ng-leave) counts as closed at once', async () => {
    openWithKeyboard();
    el('overlay').classList.add('ng-leave');
    await Promise.resolve();
    expect(el('main-content').hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(el('opener'));
  });
});
