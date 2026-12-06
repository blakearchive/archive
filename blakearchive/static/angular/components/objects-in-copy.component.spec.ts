import { TestBed } from '@angular/core/testing';
import { BlakeDataService } from '../services/blake-data.service';
import { ApplicationStateService } from '../services/application-state.service';
import { FocusRestoreService } from '../a11y/focus-restore.service';
import { ObjectsInCopyTabComponent } from './objects-in-copy.component';

// B12: the thumbnails of "Objects in Copy" for the keyboard.
describe('ObjectsInCopyTabComponent (keyboard and screen readers)', () => {
  const obj = (n: number) => ({ desc_id: 'thel.b.illbk.0' + n, dbi: 'thel.b.p' + n, full_object_id: 'Object ' + n, title: null, supplemental: null });
  let bds: any;
  let focusRestore: FocusRestoreService;

  beforeEach(async () => {
    const objects = [obj(1), obj(2), obj(3)];
    bds = { work: { probable: 'printing', virtual: false }, copy: { bad_id: 'thel.b' }, copyObjects: objects, object: objects[0], changeObject: jest.fn((o: any) => (bds.object = o)) };
    await TestBed.configureTestingModule({
      imports: [ObjectsInCopyTabComponent],
      providers: [{ provide: BlakeDataService, useValue: bds }]
    }).compileComponents();
    TestBed.inject(ApplicationStateService).reset();
    focusRestore = TestBed.inject(FocusRestoreService);
  });

  function render() {
    const fixture = TestBed.createComponent(ObjectsInCopyTabComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const blocks = () => Array.from(fixture.nativeElement.querySelectorAll('handprint-block a')) as HTMLElement[];
    return { fixture, blocks };
  }

  it('the thumbnail of the shown object is marked current; each has a key for focus restoring', () => {
    const { fixture, blocks } = render();
    expect(blocks().map(a => a.getAttribute('aria-current'))).toEqual(['true', null, null]);
    expect(blocks().map(a => a.getAttribute('data-a11y-key'))).toEqual(['object-thel.b.illbk.01', 'object-thel.b.illbk.02', 'object-thel.b.illbk.03']);
    bds.object = bds.copyObjects[2];
    fixture.detectChanges();
    expect(blocks().map(a => a.getAttribute('aria-current'))).toEqual([null, null, 'true']);
  });

  it('chosen with the keyboard, the object is shown and focus goes to the image link', () => {
    const { blocks } = render();
    jest.spyOn(focusRestore, 'keyboardInitiated').mockReturnValue(true);
    jest.spyOn(focusRestore, 'afterRender').mockImplementation((fn: () => void) => fn());
    const focus = jest.spyOn(focusRestore, 'focus').mockReturnValue(true);
    const link = document.createElement('div');
    link.innerHTML = '<div id="object-view"><a class="object-img-container" href="/x"></a></div>';
    document.body.appendChild(link);
    blocks()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(bds.changeObject).toHaveBeenCalledWith(bds.copyObjects[1]);
    expect(focus).toHaveBeenCalledWith(link.querySelector('a'), { preventScroll: true });
    link.remove();
  });

  it('chosen with the mouse, focus is left alone', () => {
    const { blocks } = render();
    jest.spyOn(focusRestore, 'keyboardInitiated').mockReturnValue(false);
    const focus = jest.spyOn(focusRestore, 'focus');
    blocks()[2].click();
    expect(bds.changeObject).toHaveBeenCalledWith(bds.copyObjects[2]);
    expect(focus).not.toHaveBeenCalled();
  });
});
