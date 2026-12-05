import { ObjectViewerService } from './object-viewer.service';

describe('ObjectViewerService', () => {
  let bds: any;
  let appState: any;
  let modal: any;
  let service: ObjectViewerService;

  const objects = (...ids: string[]) => ids.map(desc_id => ({ desc_id }));

  beforeEach(() => {
    bds = {
      copy: { bad_id: 'thel.b', virtual: false, source: { name: 'copy source' } },
      work: { bad_id: 'thel' },
      copyObjects: objects('thel.b.illbk.01', 'thel.b.illbk.02', 'thel.b.illbk.03'),
      object: { desc_id: 'thel.b.illbk.02' },
      changeObject: jest.fn()
    };
    appState = {
      state: { supplemental: false },
      getCurrentState: jest.fn(() => appState.state),
      updateState: jest.fn(changes => Object.assign(appState.state, changes))
    };
    modal = { openHtml: jest.fn() };
    service = new ObjectViewerService(bds, appState, modal);
  });

  describe('previous and next object', () => {
    it('are the neighbours of the selected object in the copy', () => {
      expect(service.getPreviousObject().desc_id).toBe('thel.b.illbk.01');
      expect(service.getNextObject().desc_id).toBe('thel.b.illbk.03');
    });

    it('are false at the first and at the last object', () => {
      bds.object = { desc_id: 'thel.b.illbk.01' };
      expect(service.getPreviousObject()).toBe(false);
      expect(service.getNextObject().desc_id).toBe('thel.b.illbk.02');

      bds.object = { desc_id: 'thel.b.illbk.03' };
      expect(service.getPreviousObject().desc_id).toBe('thel.b.illbk.02');
      expect(service.getNextObject()).toBe(false);
    });

    it('count a supplemental view as the object it belongs to', () => {
      bds.object = { desc_id: 'thel.b.illbk.02.supp', supplemental: 'thel.b.illbk.02' };
      expect(service.getPreviousObject().desc_id).toBe('thel.b.illbk.01');
      expect(service.getNextObject().desc_id).toBe('thel.b.illbk.03');
    });

    it('are undefined when the selected object is not in the list, or nothing is loaded', () => {
      bds.object = { desc_id: 'somewhere.else' };
      expect(service.getPreviousObject()).toBeUndefined();
      expect(service.getNextObject()).toBeUndefined();

      bds.object = undefined;
      expect(service.getNextObject()).toBeUndefined();

      bds.object = { desc_id: 'thel.b.illbk.02' };
      bds.copyObjects = undefined;
      expect(service.getNextObject()).toBeUndefined();
    });

    ['letters', 'shakespearewc'].forEach(work => {
      it('stay within the group of the selected object in ' + work, () => {
        bds.work = { bad_id: work };
        bds.copyObjects = [
          { desc_id: 'a.01', object_group: 'first' },
          { desc_id: 'a.02', object_group: 'first' },
          { desc_id: 'b.01', object_group: 'second' },
          { desc_id: 'b.02', object_group: 'second' }
        ];

        bds.object = { desc_id: 'a.02', object_group: 'first' };
        expect(service.getPreviousObject().desc_id).toBe('a.01');
        expect(service.getNextObject()).toBe(false);

        bds.object = { desc_id: 'b.01', object_group: 'second' };
        expect(service.getPreviousObject()).toBe(false);
        expect(service.getNextObject().desc_id).toBe('b.02');
      });
    });

    it('cross groups in any other work', () => {
      bds.copyObjects = [
        { desc_id: 'a.01', object_group: 'first' },
        { desc_id: 'b.01', object_group: 'second' }
      ];
      bds.object = { desc_id: 'a.01', object_group: 'first' };
      expect(service.getNextObject().desc_id).toBe('b.01');
    });
  });

  describe('getSource', () => {
    it('is the source of the copy', () => {
      expect(service.getSource()).toEqual({ name: 'copy source' });
    });

    it('is the source of the object in a virtual group', () => {
      bds.copy.virtual = true;
      bds.object = { desc_id: 'x', source: { name: 'object source' } };
      expect(service.getSource()).toEqual({ name: 'object source' });
    });

    it('is undefined while no copy is loaded', () => {
      bds.copy = undefined;
      expect(service.getSource()).toBeUndefined();
    });
  });

  describe('getOvpTitle', () => {
    it('joins the title of the copy and its letter', () => {
      bds.copy = {
        archive_copy_id: 'B',
        header: { filedesc: { titlestmt: { title: { '@reg': 'The Book of Thel' } } } }
      };
      expect(service.getOvpTitle()).toBe('The Book of Thel, Copy B');
    });

    it('leaves the letter out when the copy has none', () => {
      bds.copy = {
        archive_copy_id: null,
        header: { filedesc: { titlestmt: { title: { '@reg': 'Letters' } } } }
      };
      expect(service.getOvpTitle()).toBe('Letters');
    });

    it('is undefined while no copy is loaded', () => {
      bds.copy = undefined;
      expect(service.getOvpTitle()).toBeUndefined();
    });
  });

  describe('userestrictOpen', () => {
    it('shows the use restriction of the copy in a large modal', () => {
      service.userestrictOpen({ header: { userestrict: { '#text': 'Copy notice' } } }, { header: { userestrict: { '#text': 'Object notice' } } });

      expect(modal.openHtml).toHaveBeenCalledTimes(1);
      const [html, size] = modal.openHtml.mock.calls[0];
      expect(size).toBe('lg');
      expect(html).toContain('<h4 class="modal-title">Use Restriction</h4>');
      expect(html).toContain('<div>Copy notice</div>');
    });

    it('falls back on the use restriction of the object', () => {
      service.userestrictOpen({}, { header: { userestrict: { '#text': 'Object notice' } } });
      expect(modal.openHtml.mock.calls[0][0]).toContain('<div>Object notice</div>');
    });

    it('shows nothing when neither the copy nor an object has a notice (supplemental views of a virtual group)', () => {
      service.userestrictOpen({ header: {} });
      service.userestrictOpen({ header: {} }, { header: {} });
      expect(modal.openHtml).not.toHaveBeenCalled();
    });
  });

  it('toggleSupplemental switches the supplemental views on and off', () => {
    service.toggleSupplemental();
    expect(appState.updateState).toHaveBeenCalledWith({ supplemental: true });
    service.toggleSupplemental();
    expect(appState.updateState).toHaveBeenCalledWith({ supplemental: false });
  });

  it('changeObject hands the object to the data service', () => {
    const object = { desc_id: 'thel.b.illbk.03' };
    service.changeObject(object);
    expect(bds.changeObject).toHaveBeenCalledWith(object);
  });
});
