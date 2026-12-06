import { CopyComponent } from './copy.component';

// B11 (decision D7): where CopyComponent puts <app-info-tray> in the DOM.
describe('CopyComponent: place of the information tray (D7)', () => {
  let host: HTMLElement;

  function page(): { copy: any; container: HTMLElement; view: HTMLElement; tray: HTMLElement; tools: HTMLElement } {
    host = document.createElement('app-copy');
    host.innerHTML =
      '<div id="archive"><div id="object-container" style="color: rgb(51, 51, 51)">' +
      '<app-info-tray><div class="tray-toggle" tabindex="0"></div></app-info-tray>' +
      '<div id="object-view"><app-object-viewer></app-object-viewer><app-object-edit-buttons></app-object-edit-buttons></div>' +
      '</div></div>';
    document.body.appendChild(host);
    const copy = Object.create(CopyComponent.prototype);
    copy.host = { nativeElement: host };
    const $ = (sel: string) => host.querySelector(sel) as HTMLElement;
    return { copy, container: $('#object-container'), view: $('#object-view'), tray: $('app-info-tray'), tools: $('app-object-edit-buttons') };
  }

  afterEach(() => host.remove());

  it('992 px and wider: inside the viewer, just before the image tools, with the colour it had', () => {
    const { copy, container, view, tray, tools } = page();
    copy.wideQuery = { matches: true };
    copy.placeTray();
    expect(tray.parentElement).toBe(view);
    expect(tray.nextElementSibling).toBe(tools);
    expect(tray.style.color).toBe('rgb(51, 51, 51)');
    expect(container.classList.contains('a11y-tray-after')).toBe(false);
  });

  it('narrower: after the viewer, with the class that keeps it drawn first', () => {
    const { copy, container, view, tray } = page();
    copy.wideQuery = { matches: false };
    copy.placeTray();
    expect(tray.parentElement).toBe(container);
    expect(tray.previousElementSibling).toBe(view);
    expect(container.classList.contains('a11y-tray-after')).toBe(true);
    expect(tray.style.color).toBe('');
  });

  it('crossing 992 px moves it back and forth, keeping focus inside it', () => {
    const { copy, container, view, tray } = page();
    copy.wideQuery = { matches: true };
    copy.placeTray();
    const toggle = tray.querySelector('.tray-toggle') as HTMLElement;
    toggle.focus();
    copy.wideQuery = { matches: false };
    copy.placeTray();
    expect(tray.previousElementSibling).toBe(view);
    expect(document.activeElement).toBe(toggle);
    copy.wideQuery = { matches: true };
    copy.placeTray();
    expect(tray.parentElement).toBe(view);
    expect(container.classList.contains('a11y-tray-after')).toBe(false);
    expect(document.activeElement).toBe(toggle);
  });

  it('does nothing without a tray (Reading Mode)', () => {
    const { copy, tray, container } = page();
    tray.remove();
    copy.wideQuery = { matches: false };
    expect(() => copy.placeTray()).not.toThrow();
    expect(container.classList.contains('a11y-tray-after')).toBe(false);
  });
});
