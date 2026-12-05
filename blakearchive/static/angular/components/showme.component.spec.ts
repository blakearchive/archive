import { of } from 'rxjs';
import { ApplicationStateService } from '../services/application-state.service';
import { ShowmeComponent } from './showme.component';

describe('ShowmeComponent', () => {
  let appState: ApplicationStateService;
  let bds: any;
  let showme: ShowmeComponent;

  const l1 = { desc_id: 'l1.01', object_group: 'Letter 1', supplemental: null };
  const l2 = { desc_id: 'l1.02', object_group: 'Letter 1', supplemental: null };
  const m1 = { desc_id: 'l2.01', object_group: 'Letter 2', supplemental: null };

  beforeEach(() => {
    appState = new ApplicationStateService();
    bds = {
      work: { bad_id: 'thel', virtual: false },
      copy: { bad_id: 'thel.b', archive_copy_id: 'B', header: { filedesc: { titlestmt: { title: { '@reg': 'Book of Thel, The' } } } } },
      copyObjects: [l1, l2, m1],
      object: l1,
      setSelectedCopy: jest.fn(() => of(undefined)),
      changeObject: jest.fn(() => of(undefined))
    };
    const route: any = { params: of({ what: 'text', copyId: 'thel.b' }), snapshot: { queryParams: { descId: 'l1.02' } } };
    showme = new ShowmeComponent(route, bds, appState, { open: jest.fn() } as any);
    showme.ngOnInit();
  });

  afterEach(() => showme.ngOnDestroy());

  it('marks the window and loads the copy and object from the address', () => {
    expect(appState.getCurrentState().showmePage).toBe(true);
    expect(appState.getCurrentState().showmeType).toBe('text');
    expect(showme.what).toBe('text');
    expect(bds.setSelectedCopy).toHaveBeenCalledWith('thel.b', 'l1.02');
  });

  it('titles the window with the work and copy, "The" put first', () => {
    expect(showme.getOvpTitle()).toBe('The Book of Thel Copy B');
    bds.work = { bad_id: 'letters', virtual: true, title: 'Letters' };
    bds.copy = { bad_id: 'letters' };
    expect(showme.getOvpTitle()).toBe('Letter 1');
    bds.work = { bad_id: 'gravepd', virtual: true, title: 'Designs for The Grave' };
    bds.copy = { bad_id: 'gravepd' };
    expect(showme.getOvpTitle()).toBe('Designs for The Grave');
  });

  it('moves through the copy, or through the letter for the letters', () => {
    expect(showme.getPreviousObject()).toBe(false);
    expect(showme.getNextObject()).toBe(l2);
    bds.object = l2;
    expect(showme.getNextObject()).toBe(m1);
    bds.work = { bad_id: 'letters', virtual: true };
    expect(showme.getNextObject()).toBe(false);
    expect(showme.getPreviousObject()).toBe(l1);
    // a supplemental view moves from the object it belongs to
    bds.object = { desc_id: 'l1.01.s', supplemental: 'l1.01', object_group: 'Letter 1' };
    expect(showme.getNextObject()).toBe(l2);
  });

  it('gives no image address before the object is there', () => {
    expect(showme.imageSrc(undefined, '300')).toBeNull();
    expect(showme.imageSrc('thel.b.p1', '300')).toBe('/images/thel.b.p1.300.jpg');
  });

  it('sizes the true-size image only when the screen has been described', () => {
    document.cookie = 'clientPpi=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    bds.object = { physical_description: { objsize: { '#text': '15.24 x 10.16 cm.' } } };
    expect(showme.trueSize()).toBeUndefined();
    document.cookie = 'clientPpi=' + encodeURIComponent(JSON.stringify({ x: 1, y: 1, d: 1, ppi: 100 })) + ';path=/';
    const style = showme.trueSize()!;
    expect(style['height']).toBe('600px');
    expect(style['width']).toBe('400px');
    // the same object while nothing changes
    expect(showme.trueSize()).toBe(style);
    document.cookie = 'clientPpi=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });
});
