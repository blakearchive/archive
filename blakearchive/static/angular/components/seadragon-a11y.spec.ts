import { TestBed } from '@angular/core/testing';
import { SeadragonComponent } from './seadragon.component';

/** A stand-in for OpenSeadragon: each viewer adds its three buttons to the toolbar, as 2.4.2 does. */
const viewers: any[] = [];
jest.mock('openseadragon', () => ({
  __esModule: true,
  default: jest.fn((options: any) => {
    const toolbar = document.getElementById(options.toolbar)!;
    const group = document.createElement('div');
    toolbar.appendChild(group);
    const buttons = ['Zoom in', 'Zoom out', 'Go home'].map(tooltip => {
      const element = document.createElement('div');
      element.title = tooltip;
      group.appendChild(element);
      return { element, tooltip, raiseEvent: jest.fn() };
    });
    const canvas = document.createElement('div');
    canvas.className = 'openseadragon-canvas';
    canvas.tabIndex = 0;
    options.element.appendChild(canvas);
    const viewer = { buttons: { buttons }, canvas, destroy: jest.fn(() => canvas.remove()) };
    viewers.push(viewer);
    return viewer;
  })
}));

describe('seadragon viewer for the keyboard and screen readers (unit C, C9)', () => {
  let f: any;
  beforeEach(() => {
    viewers.length = 0;
    const toolbar = document.createElement('div');
    toolbar.id = 'toolbar';
    document.body.appendChild(toolbar);
    TestBed.configureTestingModule({ imports: [SeadragonComponent] });
    f = TestBed.createComponent(SeadragonComponent);
    f.componentInstance.options = { toolbar: 'toolbar' };
    f.componentInstance.label = 'Zoomable image: Satan';
    document.body.appendChild(f.nativeElement);
    f.detectChanges();
  });
  afterEach(() => { f.destroy(); document.body.innerHTML = ''; });

  it('makes the live buttons named Tab stops and hides the dead first viewer\'s', () => {
    const [dead, live] = viewers;
    for (const b of live.buttons.buttons) {
      expect(b.element.getAttribute('role')).toBe('button');
      expect(b.element.getAttribute('tabindex')).toBe('0');
      expect(b.element.getAttribute('aria-label')).toBe(b.tooltip);
      expect(b.element.getAttribute('aria-hidden')).toBeNull();
    }
    for (const b of dead.buttons.buttons) {
      expect(b.element.getAttribute('aria-hidden')).toBe('true');
      expect(b.element.getAttribute('tabindex')).toBeNull();
    }
  });

  it('Space on a button does what Enter does in OpenSeadragon (click, then release), once per press', () => {
    const zoomIn = viewers[1].buttons.buttons[0];
    const down = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    zoomIn.element.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(zoomIn.raiseEvent).not.toHaveBeenCalled();
    zoomIn.element.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }));
    expect(zoomIn.raiseEvent.mock.calls.map((c: any[]) => c[0])).toEqual(['click', 'release']);
    zoomIn.element.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }));
    expect(zoomIn.raiseEvent).toHaveBeenCalledTimes(2);
  });

  it('names the image area and says which keys work', () => {
    const canvas = viewers[1].canvas as HTMLElement;
    expect(canvas.getAttribute('role')).toBe('application');
    expect(canvas.getAttribute('aria-label')).toMatch(/^Zoomable image: Satan\. Arrow keys/);
  });
});
