import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { PreviewComponent } from './preview.component';
import { ExhibitComponent } from './exhibit.component';
import { BlakeDataService } from '../services/blake-data.service';
import { LightboxService } from '../services/lightbox.service';
import { WorkTitleService } from '../services/worktitle.service';
import { AnnouncerService } from '../a11y/announcer.service';
import { resetInputModalityForTests, simulateInputForTests } from '../a11y/input-modality';
import { chromeScreenReaderClick, firefoxScreenReaderClick } from '../a11y/virtual-press.testing';

// The viewer is not made in these tests (no work is loaded); jsdom cannot run OpenSeadragon's start-up checks.
jest.mock('openseadragon', () => ({ __esModule: true, default: jest.fn() }));

const frames = () => new Promise(r => setTimeout(r, 60));

/** The work-in-preview page's overlay and notes from the keyboard (unit C, C8). */
describe('preview page: Work Information dialog and Editors\' Notes', () => {
  let f: any;
  const announce = jest.fn();
  beforeEach(() => {
    resetInputModalityForTests();
    TestBed.configureTestingModule({
      imports: [PreviewComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { params: new Subject() } },
        { provide: BlakeDataService, useValue: { copy: { title: 'Satan', composition_date_string: '1800' }, copyObjects: [{ dbi: 'x' }] } },
        { provide: LightboxService, useValue: { addToCart: jest.fn(), listCartItems: () => of([]) } },
        { provide: WorkTitleService, useValue: { getFullTitle: () => 'T', getCaptionFromGallery: () => 'C' } },
        { provide: AnnouncerService, useValue: { announce } }
      ]
    });
    f = TestBed.createComponent(PreviewComponent);
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
  });
  afterEach(() => { f.destroy(); document.body.innerHTML = ''; });

  it('is a dialog named by its heading, with a named close control', () => {
    const ov = f.nativeElement.querySelector('#OverlayCopyInfo') as HTMLElement;
    expect(ov.getAttribute('role')).toBe('dialog');
    expect(ov.getAttribute('aria-labelledby')).toBe('preview-work-info-subhead preview-work-info-title');
    const x = ov.querySelector('.closebtnleft') as HTMLElement;
    expect(x.getAttribute('role')).toBe('button');
    expect(x.getAttribute('tabindex')).toBe('0');
    expect(x.getAttribute('aria-label')).toBe('Close Work Information');
  });

  it('opened from the keyboard takes focus, Escape closes it and focus goes back to the link', async () => {
    const opener = Array.from(f.nativeElement.querySelectorAll('a') as NodeListOf<HTMLElement>).find(a => a.textContent!.trim() === 'Work Information')!;
    expect(opener.getAttribute('aria-haspopup')).toBe('dialog');
    simulateInputForTests('key', opener);
    opener.focus();
    opener.click();
    f.detectChanges();
    await frames();
    const ov = f.nativeElement.querySelector('#OverlayCopyInfo') as HTMLElement;
    expect(ov.getAttribute('aria-modal')).toBe('true');
    expect(ov.contains(document.activeElement)).toBe(true);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    f.detectChanges();
    await frames();
    expect(f.componentInstance.state.showOverlayCopyInfoForPreview).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('opened with the mouse it stays non-modal and focus stays on the clicked link, as before', async () => {
    const opener = Array.from(f.nativeElement.querySelectorAll('a') as NodeListOf<HTMLElement>).find(a => a.textContent!.trim() === 'Work Information')!;
    simulateInputForTests('pointer', opener);
    opener.focus();
    opener.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    f.detectChanges();
    await frames();
    const ov = f.nativeElement.querySelector('#OverlayCopyInfo') as HTMLElement;
    expect(ov.getAttribute('role')).toBe('dialog');
    expect(ov.getAttribute('aria-modal')).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(document.querySelectorAll('[inert]').length).toBe(0);
  });

  it("Editors' Notes is a button that says whether the notes are shown; their close puts focus back on it", async () => {
    const toggle = Array.from(f.nativeElement.querySelectorAll('span') as NodeListOf<HTMLElement>).find(s => s.textContent!.trim() === "Editors' Notes")!;
    expect(toggle.getAttribute('role')).toBe('button');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe('preview-editors-notes');
    simulateInputForTests('key', toggle);
    toggle.focus();
    toggle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    f.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const x = f.nativeElement.querySelector('#preview-editors-notes .closebtnright') as HTMLElement;
    expect(x.getAttribute('aria-label')).toBe("Close Editors' Notes");
    x.focus();
    x.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    f.detectChanges();
    await frames();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('Add to Lightbox is announced', () => {
    f.componentInstance.addToLightBox();
    expect(announce).toHaveBeenCalledWith('Added to Lightbox');
  });

  it('Enter on Add to Lightbox adds without the click that scrolls the page to the top (C12)', () => {
    const link = Array.from(f.nativeElement.querySelectorAll('a') as NodeListOf<HTMLElement>).find(a => a.textContent!.trim() === 'Add to Lightbox')!;
    const clicked = jest.fn();
    link.addEventListener('click', clicked);
    const add = jest.spyOn(f.componentInstance, 'addToLightBox');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    link.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    expect(add).toHaveBeenCalledTimes(1);
    expect(clicked).not.toHaveBeenCalled();
  });

  it('has no tabpanel without tabs (C12)', () => {
    expect(f.nativeElement.querySelector('[role=tabpanel]')).toBeNull();
  });
});

describe('exhibition overlay as a dialog', () => {
  let f: any;
  beforeEach(() => {
    resetInputModalityForTests();
    const bds: any = { getImagesForExhibit: () => of([]), setSelectedExhibit: () => of(void 0), getCaptionsForImage: () => of({}) };
    TestBed.configureTestingModule({
      imports: [ExhibitComponent],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: BlakeDataService, useValue: bds },
        { provide: ActivatedRoute, useValue: { params: new BehaviorSubject({ exhibitId: 'fakeblakes' }) } }
      ]
    });
    f = TestBed.createComponent(ExhibitComponent);
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
  });
  afterEach(() => { f.destroy(); document.body.innerHTML = ''; });

  it('is non-modal at page load and modal once opened with Exhibition Info', async () => {
    let ov = f.nativeElement.querySelector('#Overlay') as HTMLElement;
    expect(ov.getAttribute('role')).toBe('dialog');
    expect(ov.getAttribute('aria-label')).toBe('Exhibition Info');
    expect(ov.getAttribute('aria-modal')).toBeNull();
    expect(ov.querySelector('.closebtnleft')!.getAttribute('aria-label')).toBe('Close Exhibition Info');
    const info = f.nativeElement.querySelector('#exhibition-info-button') as HTMLElement;
    f.componentInstance.setShowArticle(false);
    f.detectChanges();
    await new Promise(r => setTimeout(r, 900));
    f.detectChanges();
    simulateInputForTests('key', info);
    info.click();
    f.detectChanges();
    await frames();
    ov = f.nativeElement.querySelector('#Overlay') as HTMLElement;
    expect(f.componentInstance.overlayModal).toBe(true);
    expect(ov.getAttribute('aria-modal')).toBe('true');
  });

  it('closed from the keyboard while non-modal, focus goes to Exhibition Info', () => {
    const x = f.nativeElement.querySelector('#Overlay .closebtnleft') as HTMLElement;
    const info = f.nativeElement.querySelector('#exhibition-info-button') as HTMLElement;
    simulateInputForTests('key', x);
    x.focus();
    x.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
    expect(f.componentInstance.state.showArticle).toBe(false);
    expect(document.activeElement).toBe(info);
  });

  it('closed by a screen reader click (Chrome: detail 1, focus first), focus goes to Exhibition Info', () => {
    const x = f.nativeElement.querySelector('#Overlay .closebtnleft') as HTMLElement;
    const info = f.nativeElement.querySelector('#exhibition-info-button') as HTMLElement;
    simulateInputForTests('pointer', info);
    chromeScreenReaderClick(x);
    expect(f.componentInstance.state.showArticle).toBe(false);
    expect(document.activeElement).toBe(info);
  });

  it('closed by a screen reader click in Firefox (mozInputSource 0), focus goes to Exhibition Info', () => {
    const x = f.nativeElement.querySelector('#Overlay .closebtnleft') as HTMLElement;
    const info = f.nativeElement.querySelector('#exhibition-info-button') as HTMLElement;
    simulateInputForTests('pointer', info);
    firefoxScreenReaderClick(x);
    expect(f.componentInstance.state.showArticle).toBe(false);
    expect(document.activeElement).toBe(info);
  });

  it('closed with the mouse, focus is not moved', () => {
    const x = f.nativeElement.querySelector('#Overlay .closebtnleft') as HTMLElement;
    simulateInputForTests('pointer', x);
    x.focus();
    x.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    expect(f.componentInstance.state.showArticle).toBe(false);
    expect(document.activeElement).toBe(x);
  });
});
