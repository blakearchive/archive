import { Subject, of, throwError } from 'rxjs';
import { ApplicationStateService } from '../services/application-state.service';
import { ReadingModeComponent, compareAnnouncement, compareEntryName, trueSize } from './reading-mode.component';

describe('ReadingModeComponent', () => {
  let appState: ApplicationStateService;
  let bds: any;
  let lightbox: any;
  let reading: ReadingModeComponent;
  let focusRestore: { focusIfLost: jest.Mock; keyboardInitiated: jest.Mock };
  let announcer: { announce: jest.Mock };
  let host: HTMLElement;

  const o1 = { desc_id: 'thel.b.illbk.01', bentley_id: 1, supplemental: null, object_group: 'A', physical_description: { objsize: { '#text': '15.4 x 11.0 cm.' } } };
  const o2 = { desc_id: 'thel.b.illbk.02', bentley_id: 2, supplemental: null, object_group: 'A' };
  const s1 = { desc_id: 'thel.b.illbk.02.s', bentley_id: 2, supplemental: 'thel.b.illbk.02', object_group: 'B' };

  beforeEach(() => {
    appState = new ApplicationStateService();
    // Reading Mode is shown (the copy page only hides this view in Gallery Mode).
    appState.updateState({ persistentMode: 'reading' });
    bds = {
      copy: { bad_id: 'thel.b', archive_copy_id: 'B' },
      work: {},
      object: o1,
      copyObjects: [o1, o2, s1],
      workCopies: [],
      changeObject: jest.fn(() => of(undefined)),
      changeCopy: jest.fn(() => of(undefined)),
      getCopy: jest.fn(() => of({ archive_copy_id: 'D', print_date_string: 'c. 1789' })),
      getObjectsForCopyOrFail: jest.fn(() => of([
        { desc_id: 'thel.d.illbk.05', bentley_id: 2 },
        { desc_id: 'thel.d.illbk.01', bentley_id: 1 },
        { desc_id: 'thel.d.illbk.09', bentley_id: 1 }
      ]))
    };
    focusRestore = { focusIfLost: jest.fn(), keyboardInitiated: jest.fn(() => false) };
    host = document.createElement("div");
    announcer = { announce: jest.fn() };
    lightbox = { addToCart: jest.fn(() => of([])), listCartItems: jest.fn(() => of([{ url: 'x' }])) };
    reading = new ReadingModeComponent(bds, appState, { getFullTitle: () => 'T', getCaptionFromReading: () => 'C' } as any, lightbox, { open: jest.fn() } as any, {} as any, focusRestore as any, announcer as any, { nativeElement: host } as any);
    reading.ngOnInit();
  });

  afterEach(() => reading.ngOnDestroy());

  describe('keyboard and screen readers (B13)', () => {
    it('choosing an object or a related one moves keyboard focus to the gallery image if it was lost', () => {
      reading.changeObject(o2);
      expect(focusRestore.focusIfLost).toHaveBeenCalledTimes(1);
      reading.changeCopy('thel.d', 'thel.d.illbk.01');
      expect(focusRestore.focusIfLost).toHaveBeenCalledTimes(2);
      const link = document.createElement('div');
      link.innerHTML = '<div id="object-view"><a class="object-img-container" href="/x"></a></div>';
      document.body.appendChild(link);
      expect((focusRestore.focusIfLost.mock.calls[0][0] as () => HTMLElement)()).toBe(link.querySelector('a'));
      link.remove();
    });

    it('a related entry without a copy leads nowhere and moves nothing', () => {
      reading.changeCopy('', undefined);
      expect(focusRestore.focusIfLost).not.toHaveBeenCalled();
    });

    it('a copy chosen in "Compare with" from the keyboard: focus goes to the list\'s button if it was lost, and the copy is announced', () => {
      focusRestore.keyboardInitiated.mockReturnValue(true);
      host.innerHTML = '<span class="dropdown"><button dropdown-toggle>Compare with Copy D</button></span>';
      reading.showCompareWithFaster('thel.d');
      expect(focusRestore.focusIfLost).toHaveBeenCalledTimes(1);
      expect((focusRestore.focusIfLost.mock.calls[0][0] as () => HTMLElement)()).toBe(host.querySelector('button'));
      expect(announcer.announce).toHaveBeenCalledWith('Comparing with copy D (Printed c. 1789): its objects are shown beside the objects of this copy');
    });

    it('a copy chosen in "Compare with" with the mouse moves no focus and announces nothing (D18)', () => {
      focusRestore.keyboardInitiated.mockReturnValue(false);
      reading.showCompareWithFaster('thel.d');
      expect(focusRestore.focusIfLost).not.toHaveBeenCalled();
      expect(announcer.announce).not.toHaveBeenCalled();
    });

    it('only the copy chosen last is announced when an earlier answer comes late', () => {
      focusRestore.keyboardInitiated.mockReturnValue(true);
      const answers: { [id: string]: Subject<any> } = { 'thel.d': new Subject<any>(), 'thel.e': new Subject<any>() };
      bds.getCopy = jest.fn((id: string) => answers[id]);
      reading.showCompareWithFaster('thel.d');
      reading.showCompareWithFaster('thel.e');
      answers['thel.e'].next({ archive_copy_id: 'E', print_date_string: '1789' });
      answers['thel.d'].next({ archive_copy_id: 'D', print_date_string: 'c. 1789' });
      expect(announcer.announce.mock.calls.map(c => c[0])).toEqual(['Comparing with copy E (Printed 1789): its objects are shown beside the objects of this copy']);
    });

    it('the entries of "Compare with" are named with the words they show; the announcement has no empty brackets', () => {
      expect(compareEntryName('C', '1789, 1794')).toBe('Compare with copy C (Printed 1789, 1794)');
      expect(compareEntryName('5', null)).toBe('Compare with copy 5 (Printed )');
      expect(compareEntryName('5', undefined)).toBe('Compare with copy 5 (Printed )');
      expect(compareEntryName('5', '')).toBe('Compare with copy 5 (Printed )');
      expect(compareEntryName('5', '  ')).toBe('Compare with copy 5 (Printed )');
      expect(compareEntryName(null, null)).toBe('Compare with copy  (Printed )');
      expect(compareAnnouncement('5', null as any, 0, 2)).toBe('Comparing with copy 5: none of its objects matches an object of this copy, so nothing is shown beside them');
      expect(compareAnnouncement('5', undefined as any, 2, 2)).toBe('Comparing with copy 5: its objects are shown beside the objects of this copy');
    });

    describe('an answer that comes late (the page is changed by it as before; only the announcement is held back)', () => {
      let objects: Subject<any>;
      const late = [{ desc_id: 'thel.d.illbk.01', bentley_id: 1 }];
      beforeEach(() => {
        focusRestore.keyboardInitiated.mockReturnValue(true);
        objects = new Subject<any>();
        bds.getObjectsForCopyOrFail = jest.fn(() => objects);
        reading.showCompareWithFaster('thel.d');
      });

      it('after the comparison was ended (another view chosen in the bar): nothing is said', () => {
        reading.showTranscriptions();
        objects.next(late);
        expect(announcer.announce).not.toHaveBeenCalled();
        expect(reading.compareCopyObjects['thel.b.illbk.01']).toBe(late[0]);
        expect(reading.apparatus).toBe('transcriptions');
      });

      it('after the comparison was ended by Images Only or a copy opened from here: nothing is said', () => {
        reading.showImagesOnly();
        objects.next(late);
        reading.showCompareWithFaster('thel.d');
        reading.changeCopy('thel.d', 'thel.d.illbk.01');
        objects.next(late);
        expect(announcer.announce).not.toHaveBeenCalled();
      });

      it('after Reading Mode was left (the view destroyed): nothing is said', () => {
        reading.ngOnDestroy();
        objects.next(late);
        expect(announcer.announce).not.toHaveBeenCalled();
        expect(reading.compareCopyObjects['thel.b.illbk.01']).toBe(late[0]);
      });

      it('after Reading Mode was left for Gallery Mode on the same page (G; the view is only hidden): nothing is said', () => {
        appState.setPersistentMode('gallery');
        objects.next(late);
        expect(announcer.announce).not.toHaveBeenCalled();
        expect(reading.compareCopyObjects['thel.b.illbk.01']).toBe(late[0]);
        expect(reading.apparatus).toBe('comparewith');
      });

      it('after an object was chosen here (it opens in Gallery Mode): nothing is said', () => {
        reading.changeObject(o2);
        objects.next(late);
        expect(announcer.announce).not.toHaveBeenCalled();
      });

      it('back in Reading Mode (G, then R) before it comes: the comparison is shown again and it is said once', () => {
        appState.setPersistentMode('gallery');
        appState.updateState({ persistentMode: 'reading' });
        objects.next(late);
        expect(announcer.announce.mock.calls.map(c => c[0])).toEqual(['Comparing with copy D (Printed c. 1789): its objects are shown beside 1 of the 2 objects of this copy']);
      });

      it('while the comparison is still shown: said once when it comes', () => {
        objects.next(late);
        expect(announcer.announce.mock.calls.map(c => c[0])).toEqual(['Comparing with copy D (Printed c. 1789): its objects are shown beside 1 of the 2 objects of this copy']);
      });
    });

    describe('what is announced after a copy is chosen in "Compare with" from the keyboard', () => {
      const said = () => announcer.announce.mock.calls.map(c => c[0]);
      beforeEach(() => focusRestore.keyboardInitiated.mockReturnValue(true));

      it('no object of that copy matches: nothing is said to be shown beside them', () => {
        bds.getObjectsForCopyOrFail = jest.fn(() => of([{ desc_id: 'thel.d.illbk.07', bentley_id: 7 }]));
        reading.showCompareWithFaster('thel.d');
        expect(said()).toEqual(['Comparing with copy D (Printed c. 1789): none of its objects matches an object of this copy, so nothing is shown beside them']);
      });

      it('some match: how many of the objects drawn have one beside them (supplemental views are not drawn)', () => {
        bds.getObjectsForCopyOrFail = jest.fn(() => of([{ desc_id: 'thel.d.illbk.05', bentley_id: 2 }]));
        reading.showCompareWithFaster('thel.d');
        expect(said()).toEqual(['Comparing with copy D (Printed c. 1789): its objects are shown beside 1 of the 2 objects of this copy']);
      });

      // Failed requests: reading-mode-compare-requests.spec.ts (the real BlakeDataService, failing HTTP requests).

      it('waits for the objects: nothing is said while only the copy is known, once when both are', () => {
        const objects = new Subject<any>();
        bds.getObjectsForCopyOrFail = jest.fn(() => objects);
        reading.showCompareWithFaster('thel.d');
        expect(said()).toEqual([]);
        objects.next([{ desc_id: 'thel.d.illbk.01', bentley_id: 1 }, { desc_id: 'thel.d.illbk.05', bentley_id: 2 }]);
        expect(said()).toEqual(['Comparing with copy D (Printed c. 1789): its objects are shown beside the objects of this copy']);
      });

      it('the copy does not arrive, its objects do: what is shown is said, without a name (the button names none)', () => {
        bds.getCopy = jest.fn(() => throwError(() => new Error('offline')));
        reading.showCompareWithFaster('thel.d');
        expect(said()).toEqual(['Comparing with the chosen copy (its name could not be loaded): its objects are shown beside the objects of this copy']);
        expect(focusRestore.focusIfLost).toHaveBeenCalledTimes(1);
      });

      it('the copy does not arrive while the button still names a copy compared before: nothing is said', () => {
        reading.showCompareWithFaster('thel.d');
        bds.getCopy = jest.fn(() => throwError(() => new Error('offline')));
        reading.showCompareWithFaster('thel.e');
        expect(said()).toEqual(['Comparing with copy D (Printed c. 1789): its objects are shown beside the objects of this copy']);
        expect(focusRestore.focusIfLost).toHaveBeenCalledTimes(2);
      });
    });

    it('Add to lightbox is announced', () => {
      reading.addToLightBox(o1);
      expect(announcer.announce).toHaveBeenCalledWith('Added to Lightbox');
    });

    it('True Size says it opens a dialog while no screen size is stored', () => {
      document.cookie = 'clientPpi=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      expect(reading.needsPpi()).toBe(true);
    });
  });

  it('starts with the transcriptions and resets the shared values', () => {
    expect(reading.apparatus).toBe('transcriptions');
    const state = appState.getCurrentState();
    expect(state.activeapparatus).toBe('transcriptions');
    expect(state.truesize).toBe(false);
  });

  it('leaves out supplemental views, and shows a letter\'s group only', () => {
    expect(reading.mainObjects()).toEqual([o1, o2]);
    // the same list while nothing changes (Angular checks it twice)
    expect(reading.mainObjects()).toBe(reading.mainObjects());
    expect(reading.groupObjects()).toEqual([o1, o2]);
    bds.object = s1;
    expect(reading.groupObjects()).toEqual([s1]);
  });

  it('shows what the bar chose, unless the object\'s own button chose something else', () => {
    expect(reading.shows('transcriptions', 0)).toBe(true);
    reading.showIndividualEditorsNotes(1);
    expect(reading.shows('transcriptions', 1)).toBe(false);
    expect(reading.shows('editorsnotes', 1)).toBe(true);
    expect(reading.shows('transcriptions', 0)).toBe(true);

    reading.showIllustrationDescriptions();
    expect(reading.apparatusArray).toEqual([]);
    expect(reading.shows('illustrationdescriptions', 1)).toBe(true);
    expect(appState.getCurrentState().activeapparatus).toBe('illustrationdescriptions');

    // the lightbox button sets nothing that hides the text
    reading.apparatusArray[0] = 'lightbox';
    expect(reading.shows('illustrationdescriptions', 0)).toBe(true);
  });

  it('shows the related objects of one object in place of its text', () => {
    bds.getObjectsFromSameMatrix = jest.fn(() => of([]));
    reading.showObjectsSameMatrix(0, o1);
    expect(reading.apparatusArray).toEqual(['samematrix', '', '']);
    expect(reading.shows('samematrix', 0)).toBe(true);
    expect(reading.shows('transcriptions', 0)).toBe(false);
    expect(reading.done1).toBe(true);
    expect(reading.isBlank(reading.objectsSameMatrix)).toBe(true);
    expect(reading.isBlank([o1])).toBe(false);
    expect(reading.isBlank(undefined)).toBe(false);
  });

  it('compares with another copy object by object, by Bentley number', () => {
    reading.showCompareWithFaster('thel.d');
    expect(reading.apparatus).toBe('comparewith');
    expect(reading.compareCopyId).toBe('D');
    expect(reading.compareCopyObjects['thel.b.illbk.01'].desc_id).toBe('thel.d.illbk.01');
    expect(reading.compareCopyObjects['thel.b.illbk.02'].desc_id).toBe('thel.d.illbk.05');
    // the texts of both copies show once the object's own button is pressed
    expect(reading.showsCompared('transcriptions', 0, o1)).toBe(false);
    reading.showIndividualTranscriptions(0);
    expect(reading.showsCompared('transcriptions', 0, o1)).toBe(true);
    // a letter shows no text beside it while comparing
    expect(reading.letterShows('transcriptions', 0)).toBe(false);
  });

  it('goes back to Gallery Mode on the object, or on the object of another copy', () => {
    reading.changeObject(o2);
    expect(bds.changeObject).toHaveBeenCalledWith(o2);
    expect(appState.getCurrentState().persistentMode).toBe('gallery');
    expect(appState.getCurrentState().view).toEqual({ mode: 'object', scope: 'image' });

    reading.showEditorsNotes();
    reading.changeCopy('thel.d', 'thel.d.illbk.01');
    expect(bds.changeCopy).toHaveBeenCalledWith('thel.d', 'thel.d.illbk.01');
    expect(reading.apparatus).toBe('transcriptions');
    expect(appState.getCurrentState().descIdFromReadingCompare).toBe('thel.d.illbk.01');

    // a related work has no copy to go to
    bds.changeCopy.mockClear();
    reading.changeCopy(undefined as any, undefined);
    expect(bds.changeCopy).not.toHaveBeenCalled();
  });

  it('adds an object to the lightbox and updates the count', () => {
    reading.addToLightBox(o1);
    expect(lightbox.addToCart).toHaveBeenCalledWith({ url: '/images/undefined.300.jpg', title: 'T', caption: 'C' });
    expect(appState.getCurrentState().cartItems).toEqual([{ url: 'x' }]);
  });

  it('builds image addresses only from known parts', () => {
    expect(reading.src('/images/', 'a', '.100.jpg')).toBe('/images/a.100.jpg');
    expect(reading.src('/images/', undefined, '.100.jpg')).toBeNull();
  });

  it('uses the 300 dpi images when the banner says so', () => {
    expect(reading.dpi).toBe('100');
    appState.updateState({ dpiValue: '300' });
    expect(reading.dpi).toBe('300');
  });
});

describe('trueSize', () => {
  it('turns the recorded size into pixels on the screen', () => {
    const size = trueSize({ physical_description: { objsize: { '#text': '15.24 x 10.16 cm.' } } }, 100)!;
    expect(Math.round(size.height)).toBe(600);
    expect(Math.round(size.width)).toBe(400);
  });

  it('multiplies a size in millimetres by ten, as the AngularJS site did', () => {
    const size = trueSize({ physical_description: { objsize: { '#text': '25.4 x 50.8 mm.' } } }, 100)!;
    expect(Math.round(size.height)).toBe(10000);
    expect(Math.round(size.width)).toBe(20000);
  });

  it('has nothing for an object without a size', () => {
    expect(trueSize({}, 100)).toBeUndefined();
  });
});
