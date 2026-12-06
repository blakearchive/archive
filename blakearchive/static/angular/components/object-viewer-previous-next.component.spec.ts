import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { BlakeDataService } from '../services/blake-data.service';
import { ObjectViewerService } from '../services/object-viewer.service';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { ObjectViewerPreviousNextComponent } from './object-viewer-previous-next.component';

describe('ObjectViewerPreviousNextComponent (keyboard and screen readers)', () => {
  const obj = (n: number, title: string | null = null) => ({ desc_id: 'thel.b.illbk.0' + n, dbi: 'thel.b.p' + n, full_object_id: 'Object ' + n, title });
  let bds: any;
  let ovs: any;

  beforeEach(async () => {
    const objects = [obj(1, "THEL's Motto,"), obj(2), obj(3, 'THEL')];
    bds = { work: { virtual: false }, copyObjects: objects, object: objects[1] };
    ovs = {
      getPreviousObject: () => objects[objects.indexOf(bds.object) - 1] || false,
      getNextObject: () => objects[objects.indexOf(bds.object) + 1] || false,
      changeObject: jest.fn((o: any) => (bds.object = o))
    };
    await TestBed.configureTestingModule({
      imports: [ObjectViewerPreviousNextComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(),
        { provide: BlakeDataService, useValue: bds }, { provide: ObjectViewerService, useValue: ovs }]
    }).compileComponents();
  });

  function render() {
    const fixture = TestBed.createComponent(ObjectViewerPreviousNextComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const $ = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement | null;
    return { fixture, $ };
  }

  it('both arrows are buttons in the tab order, named by what they do and the object they lead to', () => {
    const { $ } = render();
    const prev = $('a.left.carousel-control')!, next = $('a.right.carousel-control')!;
    expect(prev.getAttribute('role')).toBe('button');
    expect(prev.getAttribute('tabindex')).toBe('0');
    expect(prev.getAttribute('aria-label')).toBe("Previous object: THEL's Motto, Object 1");
    expect(next.getAttribute('tabindex')).toBe('0');
    expect(next.getAttribute('aria-label')).toBe('Next object: THEL, Object 3');
    expect(prev.hasAttribute('href')).toBe(false);
  });

  it('Enter on an arrow changes the object and asks for focus to be put back if it was lost', () => {
    const { fixture, $ } = render();
    const focusRestore = TestBed.inject(FocusRestoreService);
    const spy = jest.spyOn(focusRestore, 'focusIfLost').mockImplementation(() => {});
    $('a.right.carousel-control')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(ovs.changeObject).toHaveBeenCalledWith(obj(3, 'THEL'));
    expect(spy).toHaveBeenCalledTimes(1);
    // At the last object only Previous is left: that is where focus goes.
    expect($('a.right.carousel-control')).toBeNull();
    const target = (spy.mock.calls[0][0] as () => HTMLElement | null)();
    expect(target).toBe($('a.left.carousel-control'));
  });
});
