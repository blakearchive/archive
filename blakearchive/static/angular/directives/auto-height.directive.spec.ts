import { Subject } from 'rxjs';
import { AutoHeightDirective, setContentHeight } from './auto-height.directive';

describe('setContentHeight', () => {
  let element: HTMLElement;

  beforeEach(() => {
    element = document.createElement('div');
    document.body.appendChild(element);
  });
  afterEach(() => element.remove());

  it('writes the height as it is on an element sized by its content', () => {
    element.style.padding = '10px';
    setContentHeight(element, 300);
    expect(element.style.height).toBe('300px');
  });

  it('adds padding and border on an element sized by its border', () => {
    element.style.boxSizing = 'border-box';
    element.style.padding = '10px 0 5px 0';
    element.style.border = '2px solid black';
    setContentHeight(element, 300);
    expect(element.style.height).toBe('319px');
  });

  it('never writes a negative height, and leaves the element alone when there is no number', () => {
    setContentHeight(element, -40);
    expect(element.style.height).toBe('0px');

    element.style.height = '12px';
    setContentHeight(element, NaN);
    expect(element.style.height).toBe('12px');
  });
});

describe('AutoHeightDirective', () => {
  let element: HTMLElement;
  let windowSize: any;
  let resize: Subject<any>;
  let directive: AutoHeightDirective;

  beforeEach(() => {
    element = document.createElement('div');
    document.body.appendChild(element);
    windowSize = { width: 1400, height: 900 };
    resize = new Subject<any>();
    const appState: any = { on: jest.fn(() => resize.asObservable()) };
    directive = new AutoHeightDirective({ nativeElement: element } as any, windowSize, appState);
  });
  afterEach(() => {
    directive.ngOnDestroy();
    element.remove();
  });

  it('gives the element the height of the window less the adjustment', () => {
    directive.adjust = '270';
    directive.breakpoint = '992';
    directive.ngOnInit();
    expect(element.style.height).toBe('630px');
  });

  it('divides what is left when asked to', () => {
    directive.adjust = 100;
    directive.breakpoint = 768;
    directive.divide = '2';
    directive.ngOnInit();
    expect(element.style.height).toBe('400px');
  });

  it('leaves the element its natural height in a window narrower than the breakpoint', () => {
    windowSize.width = 991;
    directive.adjust = '270';
    directive.breakpoint = '992';
    directive.ngOnInit();
    expect(element.style.height).toBe('auto');
  });

  it('follows the window when it is resized, reading the size from the service', () => {
    directive.adjust = '270';
    directive.breakpoint = '992';
    directive.ngOnInit();

    windowSize.height = 700;
    resize.next({ width: 5000, height: 5000 });
    expect(element.style.height).toBe('430px');

    windowSize.width = 900;
    resize.next(undefined);
    expect(element.style.height).toBe('auto');
  });

  it('stops following the window once destroyed', () => {
    directive.adjust = '270';
    directive.breakpoint = '992';
    directive.ngOnInit();
    directive.ngOnDestroy();

    windowSize.height = 700;
    resize.next(undefined);
    expect(element.style.height).toBe('630px');
  });
});
