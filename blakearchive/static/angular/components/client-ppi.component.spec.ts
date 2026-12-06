import { of } from 'rxjs';
import { ClientPpiComponent, getClientPpi, putClientPpi } from './client-ppi.component';

const clearCookie = () => {
  document.cookie = 'clientPpi=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
};

describe('the clientPpi cookie', () => {
  beforeEach(clearCookie);
  afterEach(clearCookie);

  it('is undefined until a screen has been saved', () => {
    expect(getClientPpi()).toBeUndefined();
  });

  it('gives back the screen that was saved', () => {
    putClientPpi({ x: 1366, y: 768, d: 11.6, ppi: 135 });
    expect(getClientPpi()).toEqual({ x: 1366, y: 768, d: 11.6, ppi: 135 });
  });

  it('is written as the AngularJS site wrote it: the JSON text, URL-encoded', () => {
    putClientPpi({ x: 1366, y: 768, d: 11.6, ppi: 135 });
    expect(document.cookie).toContain('clientPpi=%7B%22x%22%3A1366%2C%22y%22%3A768%2C%22d%22%3A11.6%2C%22ppi%22%3A135%7D');
  });

  it('is found among other cookies', () => {
    document.cookie = 'first=1; path=/';
    putClientPpi({ x: 800, y: 600, d: 7, ppi: 143 });
    document.cookie = 'last=2; path=/';
    expect(getClientPpi()).toEqual({ x: 800, y: 600, d: 7, ppi: 143 });
  });

  it('counts as not set when it cannot be read', () => {
    document.cookie = 'clientPpi=not%20json; path=/';
    expect(getClientPpi()).toBeUndefined();
  });
});

describe('ClientPpiComponent', () => {
  let http: any;
  let appState: any;

  const screens = [
    { name: 'Apple MacBook Air 11"', w: 1366, h: 768, d: 11.6 },
    { name: 'Apple MacBook Air 13"', w: 1440, h: 900, d: 13.3 },
    { name: 'Dell U2713', w: 2560, h: 1440, d: 27 }
  ];

  beforeEach(() => {
    clearCookie();
    http = { get: jest.fn().mockReturnValue(of(screens)) };
    appState = { emitEvent: jest.fn() };
  });
  afterEach(clearCookie);

  it('starts from 1680 x 1050 at 13.3 inches when nothing has been saved', () => {
    const component = new ClientPpiComponent(http, appState);
    expect(component.config).toEqual({ x: 1680, y: 1050, d: 13.3, ppi: 0 });
    expect(component.calculatePpi()).toBe(149);
    expect(component.testLine).toEqual({ 'background-color': 'red', 'height': '5px', 'width': '149px' });
  });

  it('starts from the saved screen', () => {
    putClientPpi({ x: 1366, y: 768, d: 11.6, ppi: 135 });
    const component = new ClientPpiComponent(http, appState);
    expect(component.config).toEqual({ x: 1366, y: 768, d: 11.6, ppi: 135 });
    expect(component.testLine['width']).toBe('135px');
  });

  it('calculates the pixels per inch from the resolution and the diagonal', () => {
    const component = new ClientPpiComponent(http, appState);
    component.config = { x: 1920, y: 1080, d: 21, ppi: 0 };
    expect(component.calculatePpi()).toBe(105);
    component.config = { x: 1366, y: 768, d: 11.6, ppi: 0 };
    expect(component.calculatePpi()).toBe(135);
  });

  it('gives 0 pixels per inch for values that make no screen', () => {
    const component = new ClientPpiComponent(http, appState);
    component.config = { x: 'abc', y: 768, d: 11.6, ppi: 0 };
    expect(component.calculatePpi()).toBe(0);
    component.config = { x: 0, y: 0, d: 13.3, ppi: 0 };
    expect(component.calculatePpi()).toBe(0);
  });

  it('accepts typed text as numbers', () => {
    const component = new ClientPpiComponent(http, appState);
    component.config.x = '1366';
    component.config.y = '768';
    component.config.d = '11.6';
    component.updateConfig();
    expect(component.testLine['width']).toBe('135px');
  });

  it('updateConfig takes over only the values that are given', () => {
    const component = new ClientPpiComponent(http, appState);

    component.updateConfig(1920, 1080, 0);
    expect(component.config).toEqual({ x: 1920, y: 1080, d: 13.3, ppi: 0 });
    expect(component.testLine['width']).toBe('166px');

    component.updateConfig(0, 0, 21);
    expect(component.config).toEqual({ x: 1920, y: 1080, d: 21, ppi: 0 });
    expect(component.testLine['width']).toBe('105px');

    component.updateConfig(1366, 768, 11.6);
    expect(component.config).toEqual({ x: 1366, y: 768, d: 11.6, ppi: 0 });
  });

  it('savePpi stores the screen with its pixels per inch and announces it', () => {
    const component = new ClientPpiComponent(http, appState);
    component.updateConfig(1366, 768, 11.6);

    component.savePpi();

    expect(getClientPpi()).toEqual({ x: 1366, y: 768, d: 11.6, ppi: 135 });
    expect(appState.emitEvent).toHaveBeenCalledWith('clientPpi::savedPpi');
  });

  it('loads the known devices and filters them by any of their values', () => {
    const component = new ClientPpiComponent(http, appState);
    component.ngOnInit();

    expect(http.get).toHaveBeenCalledWith('/static/directives/client-ppi/screens.json');
    expect(component.matchingScreens()).toEqual(screens);

    component.screenQuery = 'macbook air';
    expect(component.matchingScreens().map(s => s.d)).toEqual([11.6, 13.3]);

    component.screenQuery = '2560';
    expect(component.matchingScreens().map(s => s.name)).toEqual(['Dell U2713']);

    component.screenQuery = 'nothing like it';
    expect(component.matchingScreens()).toEqual([]);
  });
});

describe('ClientPpiComponent (rendered, keyboard and screen readers: B10)', () => {
  const screens = [{ name: 'Dell U2713', w: 2560, h: 1440, d: 27 }];

  beforeEach(async () => {
    clearCookie();
    const { TestBed } = await import('@angular/core/testing');
    const { HttpClient } = await import('@angular/common/http');
    await TestBed.configureTestingModule({
      imports: [ClientPpiComponent],
      providers: [{ provide: HttpClient, useValue: { get: () => of(screens) } }]
    }).compileComponents();
  });
  afterEach(clearCookie);

  async function render() {
    const { TestBed } = await import('@angular/core/testing');
    const fixture = TestBed.createComponent(ClientPpiComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const $$ = (sel: string) => Array.from(fixture.nativeElement.querySelectorAll(sel)) as HTMLElement[];
    return { fixture, $$ };
  }

  it('the four fields have names', async () => {
    const { $$ } = await render();
    expect($$('input').map(i => i.getAttribute('aria-label'))).toEqual([
      'Screen resolution, width in pixels', 'Screen resolution, height in pixels', 'Screen diagonal in inches', 'Search for a device']);
  });

  it('the presets are buttons; Enter on one sets the values', async () => {
    const { fixture, $$ } = await render();
    const presets = $$('small a');
    expect(presets.length).toBe(16);
    presets.forEach(a => {
      expect(a.getAttribute('role')).toBe('button');
      expect(a.getAttribute('tabindex')).toBe('0');
    });
    presets[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(fixture.componentInstance.config.x).toBe(1920);
    expect(fixture.componentInstance.config.y).toBe(1080);
  });

  it('Known Devices says whether its list is open, and the device names are buttons', async () => {
    const { fixture, $$ } = await render();
    const toggle = $$('#known-devices a.accordion-toggle')[0];
    expect(toggle.getAttribute('role')).toBe('button');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe('a11y-known-devices-panel');
    expect($$('#a11y-known-devices-panel').length).toBe(1);
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const device = $$('#known-devices td a')[0];
    expect(device.textContent).toBe('Dell U2713');
    expect(device.getAttribute('role')).toBe('button');
    device.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(fixture.componentInstance.config.d).toBe(27);
  });
});
