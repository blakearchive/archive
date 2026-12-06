import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { WorkTitleComponent } from './work-title.component';
import { ScrollToTopDirective } from '../directives/scroll-to-top.directive';
import { AnimateIfDirective, AnimateShowDirective } from '../directives/animate.directive';
import { DialogDirective } from '../a11y/dialog.directive';
import { PressableDirective } from '../a11y/pressable.directive';
import { ApplicationStateService } from '../services/application-state.service';
import { BlakeDataService } from '../services/blake-data.service';

/**
 * The work- and copy-information overlays as dialogs, and the title links
 * that open them (plan unit A, item A5). The lists inside the overlays are
 * left as empty custom elements.
 */
describe('WorkTitleComponent overlays for keyboard and screen-reader users', () => {
  let current: any;
  let uiState$: BehaviorSubject<any>;

  function render() {
    current = {
      showWorkTitle: 'copy', showOverlay: false, showOverlayCopyInfo: false, view: { mode: 'object' },
      doneSettingCopy: true
    };
    uiState$ = new BehaviorSubject(current);
    const set = (patch: any) => { current = { ...current, ...patch }; uiState$.next(current); };
    const appState: any = {
      getCurrentState: () => current,
      uiState$,
      setShowOverlay: jest.fn((v: boolean) => set({ showOverlay: v })),
      setShowOverlayCopyInfo: jest.fn((v: boolean) => set({ showOverlayCopyInfo: v })),
      setShowArticle: jest.fn()
    };
    const bds: any = {
      blakeData: {
        work: { bad_id: 'thel', title: 'The Book of Thel', medium: 'illbk', composition_date_string: '1789', probable: 'printing' },
        copy: { bad_id: 'thel.b', archive_copy_id: 'B', virtual: false, header: { filedesc: { titlestmt: { title: { '@reg': 'Book of Thel, The' } } } } },
        object: {}, exhibit: {}
      }
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: ApplicationStateService, useValue: appState },
        { provide: BlakeDataService, useValue: bds }
      ]
    });
    TestBed.overrideComponent(WorkTitleComponent, {
      set: {
        imports: [CommonModule, ScrollToTopDirective, AnimateIfDirective, AnimateShowDirective, DialogDirective, PressableDirective],
        schemas: [CUSTOM_ELEMENTS_SCHEMA]
      }
    });
    const fixture = TestBed.createComponent(WorkTitleComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const $ = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement;
    return { fixture, appState, $, component: fixture.componentInstance };
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('the title links open dialogs and say so', () => {
    const { $ } = render();
    for (const id of ['a11y-work-info-opener', 'a11y-copy-info-opener']) {
      const a = $('#' + id);
      expect(a.getAttribute('role')).toBe('button');
      expect(a.getAttribute('aria-haspopup')).toBe('dialog');
      expect(a.getAttribute('href')).toBe('');
    }
    expect($('#a11y-work-info-opener').textContent!.trim()).toBe('The Book of Thel');
    expect($('#a11y-copy-info-opener').textContent!.trim()).toBe('Copy B');
  });

  it('the copy-information overlay is a dialog named by its heading, without tab-panel roles', () => {
    const { $ } = render();
    const overlay = $('#OverlayCopyInfo');
    expect(overlay.getAttribute('role')).toBe('dialog');
    expect(overlay.getAttribute('aria-labelledby')).toBe('a11y-copy-info-title');
    expect($('#a11y-copy-info-title').tagName).toBe('H1');
    expect(overlay.querySelectorAll('[role=tabpanel]').length).toBe(0);
    expect($('#archive-tabs')).not.toBeNull();
    const close = overlay.querySelector('a.closebtnleft') as HTMLElement;
    expect(close.getAttribute('role')).toBe('button');
    expect(close.getAttribute('aria-label')).toBe('Close copy information');
  });

  it('the work-information overlay is a modal dialog named by its heading when opened from the keyboard', () => {
    const { fixture, $, component } = render();
    // A keyboard or screen-reader click: detail 0.
    component.setOverlay(true, new MouseEvent('click', { detail: 0 }));
    fixture.detectChanges();
    const overlay = $('#Overlay');
    expect(overlay).not.toBeNull();
    expect(overlay.getAttribute('role')).toBe('dialog');
    expect(overlay.getAttribute('aria-modal')).toBe('true');
    expect(overlay.getAttribute('aria-labelledby')).toBe('a11y-overlay-title');
    expect($('#a11y-overlay-title').textContent).toContain('The Book of Thel');
    const close = overlay.querySelector('a.closebtnleft') as HTMLElement;
    expect(close.getAttribute('aria-label')).toBe('Close work information');
    expect(close.getAttribute('role')).toBe('button');
  });

  it('opened with a mouse, the overlays keep role and name but are not modal (focus stays on the link, as before)', () => {
    const { fixture, $, component } = render();
    component.setOverlay(true, new MouseEvent('click', { detail: 1 }));
    component.setCopyInfo(true, new MouseEvent('click', { detail: 1 }));
    fixture.detectChanges();
    expect(component.overlayModal).toBe(false);
    expect(component.copyInfoModal).toBe(false);
    expect($('#Overlay').getAttribute('role')).toBe('dialog');
    expect($('#Overlay').hasAttribute('aria-modal')).toBe(false);
    expect($('#OverlayCopyInfo').hasAttribute('aria-modal')).toBe(false);
  });

  it('a keyboard opening after a mouse one is modal again; closing keeps the last choice', () => {
    const { component } = render();
    component.setCopyInfo(true, new MouseEvent('click', { detail: 1 }));
    component.setCopyInfo(false, new MouseEvent('click', { detail: 1 }));
    expect(component.copyInfoModal).toBe(false);
    component.setCopyInfo(true, new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(component.copyInfoModal).toBe(true);
  });

  it('Escape in an open dialog closes it through the page (a11yDialogDismiss)', () => {
    const { fixture, appState, component } = render();
    component.setCopyInfo(true, new MouseEvent('click', { detail: 0 }));
    fixture.detectChanges();
    const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    component.setCopyInfo(false, escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(appState.setShowOverlayCopyInfo.mock.calls.slice(-1)[0]).toEqual([false]);
  });
});
