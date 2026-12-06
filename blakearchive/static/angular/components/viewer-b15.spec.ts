import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { ApplicationStateService } from '../services/application-state.service';
import { CompareObjectsService } from '../services/compare-objects.service';
import { StaticModalService } from '../services/static-modal.service';
import { ScrollRegionDirective } from '../directives/scroll-region.directive';
import { CopyComponent } from './copy.component';
import { DpiComponent } from './dpi.component';
import { ObjectComparisonComponent } from './object-comparison.component';
import { TextTranscriptionComponent } from './text-transcription.component';

jest.mock('!!../../js/Sortable/Sortable.js', () => ({ create: () => ({ destroy: () => {} }) }), { virtual: true });

// B15: DPI pressed state, colour-key popup, scroll regions, Compare's
// "make main" buttons and the announcement of object changes.

describe('DPI buttons (B15)', () => {
  it('say which resolution is on with aria-pressed', async () => {
    const appState = new ApplicationStateService();
    TestBed.configureTestingModule({ imports: [DpiComponent], providers: [{ provide: ApplicationStateService, useValue: appState }] });
    const fixture = TestBed.createComponent(DpiComponent);
    fixture.detectChanges();
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLElement[];
    expect(buttons.map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    appState.setDpiValue('300');
    // uiState$ delivers on the asap scheduler.
    await new Promise(resolve => setTimeout(resolve, 0));
    fixture.detectChanges();
    expect(buttons.map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    fixture.destroy();
  });
});

describe('colour key link (B15)', () => {
  it('says it opens a dialog', () => {
    TestBed.configureTestingModule({ imports: [TextTranscriptionComponent], providers: [{ provide: StaticModalService, useValue: { open: jest.fn() } }] });
    const fixture = TestBed.createComponent(TextTranscriptionComponent);
    fixture.componentInstance.object = { markup_text: '<span class="tei-gap"></span>' };
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('p a') as HTMLElement;
    expect(link.textContent).toBe('Color key for transcriptions');
    expect(link.getAttribute('aria-haspopup')).toBe('dialog');
    fixture.destroy();
  });
});

@Component({
  standalone: true,
  imports: [ScrollRegionDirective],
  template: `<div id="box" [a11yScrollRegion]="label"><p>text</p><a href="#x" id="inner">link</a></div>`
})
class ScrollHostComponent {
  label = 'Transcription of The Tyger, Object 1';
}

describe('ScrollRegionDirective (B15, VIEWER-17)', () => {
  it('makes the box a named region and a Tab stop', () => {
    TestBed.configureTestingModule({ imports: [ScrollHostComponent] });
    const fixture = TestBed.createComponent(ScrollHostComponent);
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('#box') as HTMLElement;
    expect(box.getAttribute('tabindex')).toBe('0');
    expect(box.getAttribute('role')).toBe('region');
    expect(box.getAttribute('aria-label')).toBe('Transcription of The Tyger, Object 1');
    fixture.componentInstance.label = 'Transcription of Plate 2';
    fixture.detectChanges();
    expect(box.getAttribute('aria-label')).toBe('Transcription of Plate 2');
    fixture.destroy();
  });

  it('a mouse press takes the tabindex off for a moment, so the press does not focus the box', () => {
    jest.useFakeTimers();
    try {
      TestBed.configureTestingModule({ imports: [ScrollHostComponent] });
      const fixture = TestBed.createComponent(ScrollHostComponent);
      fixture.detectChanges();
      const box = fixture.nativeElement.querySelector('#box') as HTMLElement;
      box.querySelector('p')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      expect(box.hasAttribute('tabindex')).toBe(false);
      jest.runOnlyPendingTimers();
      expect(box.getAttribute('tabindex')).toBe('0');
      fixture.destroy();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Compare: the hidden "make main" buttons (B15, D14)', () => {
  let appState: ApplicationStateService;
  let cof: CompareObjectsService;
  let bds: any;
  let focusRestore: any;
  let compare: ObjectComparisonComponent;
  const main = { object_id: 1, desc_id: 'songsie.n.illbk.08', copy_bad_id: 'songsie.n', title: 'The Tyger', full_object_id: 'Object 42', copy_title: 'Copy N' };
  const other = { object_id: 3, desc_id: 'songsie.f.illbk.42', copy_bad_id: 'songsie.f', title: 'The Tyger', full_object_id: 'Object 42', copy_title: 'Copy F' };

  beforeEach(() => {
    appState = new ApplicationStateService();
    cof = new CompareObjectsService();
    bds = { object: main, fragment_pairs: [], changeCopy: jest.fn(() => of(undefined)) };
    focusRestore = { focusIfLost: jest.fn() };
    cof.addComparisonObject(other);
    compare = new ObjectComparisonComponent(bds, cof, appState, {} as any, focusRestore);
    compare.ngOnInit();
    compare.ngDoCheck();
  });

  afterEach(() => compare.ngOnDestroy());

  it('name what a click on the item does on this tab', () => {
    expect(compare.makeMainLabel(other)).toBe('Make The Tyger, Object 42, Copy F the main object');
    appState.updateState({ selectedTab: '#objects-with-text-matches' });
    expect(compare.makeMainLabel(other)).toBe('Open The Tyger, Object 42, Copy F in the object view');
  });

  it('do what a click does, then give focus to the Compare region if it was lost', () => {
    appState.updateState({ view: { mode: 'compare', scope: 'image' } });
    compare.makeMain(other);
    expect(bds.changeCopy).toHaveBeenCalledWith('songsie.f', 'songsie.f.illbk.42');
    expect(appState.getCurrentState().view.mode).toBe('compare');
    expect(focusRestore.focusIfLost).toHaveBeenCalledTimes(1);
    const target = focusRestore.focusIfLost.mock.calls[0][0];
    const region = document.createElement('app-object-comparison');
    region.innerHTML = '<div id="compare"></div>';
    document.body.appendChild(region);
    expect(target()).toBe(region.querySelector('#compare'));
    region.remove();
  });

  it('put focus back only once the new copy has loaded (the button goes then)', () => {
    const loading = new Subject<void>();
    bds.changeCopy = jest.fn(() => loading.asObservable());
    compare.makeMain(other);
    expect(focusRestore.focusIfLost).not.toHaveBeenCalled();
    loading.next();
    expect(focusRestore.focusIfLost).toHaveBeenCalledTimes(1);
  });
});

describe('CopyComponent: object changes are announced (B15, VIEWER-39)', () => {
  function copyWith(object: any, objects: any[], doneSettingCopy: boolean) {
    const copy = Object.create(CopyComponent.prototype);
    copy.bds = { object, copyObjects: objects };
    copy.state = { doneSettingCopy };
    copy.announcer = { announce: jest.fn() };
    return copy;
  }
  const objects = [
    { desc_id: 'a.1', title: 'Title page', full_object_id: 'Object 1' },
    { desc_id: 'a.2', title: 'The Tyger', full_object_id: 'Object 2' },
    { desc_id: 'a.3', title: '', full_object_id: 'Object 3' }
  ];

  it('says the number, the count and the object', () => {
    const copy = copyWith(objects[1], objects, true);
    copy.announceObject();
    expect(copy.announcer.announce).toHaveBeenCalledWith('Object 2 of 3: The Tyger, Object 2');
  });

  it('counts a supplemental view as the object it belongs to', () => {
    const copy = copyWith({ desc_id: 'a.3.sup', supplemental: 'a.3', full_object_id: 'Object 3, detail' }, objects, true);
    copy.announceObject();
    expect(copy.announcer.announce).toHaveBeenCalledWith('Object 3 of 3: Object 3, detail');
  });

  it('says nothing while a copy is being loaded', () => {
    const copy = copyWith(objects[0], objects, false);
    copy.announceObject();
    expect(copy.announcer.announce).not.toHaveBeenCalled();
  });
});
