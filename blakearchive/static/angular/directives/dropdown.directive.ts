import {
  Directive, ElementRef, EventEmitter, HostBinding, HostListener, Input, OnDestroy, OnInit, Output, inject
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { isNativelyFocusable, preventMouseFocus } from '../a11y/focusable';
import { POINTER_FOCUS_ATTR, lastInputWasPointer, pointerIsPressed } from '../a11y/input-modality';

let menuIds = 0;

/**
 * Bootstrap 3 drop-down menus, as the AngularJS app had them from ui-bootstrap:
 *
 *   <div class="dropdown" dropdown>
 *     <a class="dropdown-toggle" dropdown-toggle>Sort by <span class="caret"></span></a>
 *     <ul class="dropdown-menu"> ... </ul>
 *   </div>
 *
 * Clicking the toggle opens or closes the menu (class "open" on the element
 * that has the dropdown attribute). A click anywhere else, including on an
 * item of the menu, closes it, and so does Escape, and so does any change of
 * the address (ui-bootstrap closed it on $locationChangeSuccess: Back,
 * Forward, a link). Only one is open at a time.
 * [isOpen] / (isOpenChange) are there for the few places that need to know.
 *
 * For the keyboard (WCAG 2.1.1, 2.4.3, 4.1.2):
 * - the toggle is a Tab stop (tabindex="0" when it is not a <button> or a
 *   link with an href and has no tabindex of its own); a mouse press still
 *   does not focus such a toggle, as before;
 * - Enter and Space on the toggle click it (so a wrapper's (click), like the
 *   Table of Contents' width setting, runs as for the mouse);
 * - the toggle says aria-expanded, and aria-controls names the menu (the
 *   first .dropdown-menu inside, given an id a11y-dd-<n> if it has none);
 *   aria-haspopup is only there when the template sets it (these menus are
 *   disclosures: lists of links and checkboxes, not ARIA menus);
 * - when keyboard focus leaves the drop-down (Tab to something outside), the
 *   menu closes without moving focus;
 * - Escape closes it and puts focus back on the toggle when focus was inside.
 */
@Directive({
  selector: '[dropdown]',
  standalone: true,
  exportAs: 'dropdown'
})
export class DropdownDirective implements OnDestroy {
  private static openDropdown: DropdownDirective | null = null;

  @HostBinding('class.open')
  @Input() isOpen = false;

  @Output() isOpenChange = new EventEmitter<boolean>();

  private navigation?: Subscription;

  constructor(private element: ElementRef<HTMLElement>) {
    this.navigation = inject(Router, { optional: true })?.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => this.toggle(false));
  }

  /** The menu found last (looked up again only when it is no longer inside). */
  private menu: Element | null = null;

  /**
   * The id of the menu (the first .dropdown-menu inside), given one if it has none; null without a menu.
   * Read by a host binding on every change detection: the menu is remembered, not searched for each time.
   */
  get menuId(): string | null {
    const host = this.element.nativeElement;
    let menu = this.menu;
    if (!menu || !host.contains(menu)) {
      menu = this.menu = host.querySelector('.dropdown-menu');
    }
    if (!menu) {
      return null;
    }
    if (!menu.id) {
      menu.id = 'a11y-dd-' + (++menuIds);
    }
    return menu.id;
  }

  toggle(open?: boolean): void {
    const next = open === undefined ? !this.isOpen : open;
    if (next === this.isOpen) {
      return;
    }

    if (next) {
      DropdownDirective.openDropdown?.toggle(false);
      DropdownDirective.openDropdown = this;
    } else if (DropdownDirective.openDropdown === this) {
      DropdownDirective.openDropdown = null;
    }

    this.isOpen = next;
    this.isOpenChange.emit(next);

    // ui-bootstrap gave the toggle the focus when the menu opened (the
    // browser scrolls a toggle that is out of view into view). A toggle that
    // is focusable only for the keyboard's sake is not focused after a mouse
    // click: on the AngularJS site it could not take focus, and a focused
    // link is drawn differently (a:focus).
    if (next) {
      const toggle = this.toggleElement();
      if (toggle && (toggleFocusableByItself(toggle) || !lastInputWasPointer())) {
        toggle.focus();
      }
    }
  }

  private toggleElement(): HTMLElement | null {
    return this.element.nativeElement.querySelector('[dropdown-toggle]') as HTMLElement | null;
  }

  private focusToggle(): void {
    this.toggleElement()?.focus();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen) {
      return;
    }
    // The toggle handles its own clicks.
    const toggle = this.element.nativeElement.querySelector('[dropdown-toggle]');
    if (toggle && toggle.contains(event.target as Node)) {
      return;
    }
    this.toggle(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen) {
      const toggle = this.toggleElement();
      const host = this.element.nativeElement;
      const active = document.activeElement;
      // Back to the toggle when keyboard focus was in the drop-down, or when
      // the toggle could take focus anyway (as ui-bootstrap did). Focus that a
      // mouse press put in the menu (a filter checkbox that was clicked) is
      // left alone: on the AngularJS site the closing menu took it away (to
      // <body>), and focus moved to the toggle by a key would draw the ring.
      const keyboardFocusInside = !!active && host.contains(active) && !active.hasAttribute(POINTER_FOCUS_ATTR);
      if (toggle && (keyboardFocusInside || toggleFocusableByItself(toggle))) {
        this.focusToggle();
      }
    }
    this.toggle(false);
  }

  /**
   * Keyboard focus that leaves the drop-down closes it (focus is not moved).
   * A mouse press is left to the document click above, which closes it on the
   * click as before; a window losing focus (relatedTarget null) changes nothing.
   */
  @HostListener('focusout', ['$event'])
  onFocusOut(event: FocusEvent): void {
    if (!this.isOpen || pointerIsPressed()) {
      return;
    }
    const next = event.relatedTarget;
    if (next instanceof Element && !this.element.nativeElement.contains(next)) {
      this.toggle(false);
    }
  }

  ngOnDestroy(): void {
    this.navigation?.unsubscribe();
    if (DropdownDirective.openDropdown === this) {
      DropdownDirective.openDropdown = null;
    }
  }
}

/** A <button>, a link with an href, or an element with a tabindex the template gave it. */
function toggleFocusableByItself(toggle: HTMLElement): boolean {
  return isNativelyFocusable(toggle) || (toggle.hasAttribute('tabindex') && !toggle.hasAttribute('data-a11y-tabindex'));
}

@Directive({
  selector: '[dropdown-toggle]',
  standalone: true
})
export class DropdownToggleDirective implements OnInit, OnDestroy {
  /** Only when the template asks for it: these drop-downs are disclosures, not ARIA menus. */
  @HostBinding('attr.aria-haspopup')
  @Input('aria-haspopup') hasPopup: string | null = null;

  private removeMouseGuard: (() => void) | null = null;

  constructor(private dropdown: DropdownDirective, private element: ElementRef<HTMLElement>) {}

  @HostBinding('attr.aria-expanded')
  get expanded(): string {
    return String(this.dropdown.isOpen);
  }

  @HostBinding('attr.aria-controls')
  get controls(): string | null {
    return this.dropdown.menuId;
  }

  private get host(): HTMLElement {
    return this.element.nativeElement;
  }

  ngOnInit(): void {
    const host = this.host;
    if (!host.hasAttribute('tabindex') && !isNativelyFocusable(host)) {
      host.setAttribute('tabindex', '0');
      // Marks the tabindex as the directive's (see toggleFocusableByItself).
      host.setAttribute('data-a11y-tabindex', '');
      this.removeMouseGuard = preventMouseFocus(host, () => !isNativelyFocusable(host), () => '0');
    }
  }

  @HostListener('click', ['$event'])
  onClick(event: MouseEvent): void {
    event.preventDefault();
    this.dropdown.toggle();
  }

  /** Enter and Space click the toggle (a <button> or a link does Enter by itself). */
  @HostListener('keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.target !== this.host || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const isEnter = event.key === 'Enter';
    const isSpace = event.key === ' ' || event.key === 'Spacebar';
    if (!isEnter && !isSpace) {
      return;
    }
    if (this.host.tagName === 'BUTTON' || (isEnter && this.host.matches('a[href]'))) {
      return;
    }
    if (isSpace && this.host.hasAttribute(POINTER_FOCUS_ATTR)) {
      // A link toggle that a mouse press focused: Space scrolls the page, as before.
      return;
    }
    event.preventDefault();
    if (!event.repeat) {
      this.host.click();
    }
  }

  ngOnDestroy(): void {
    this.removeMouseGuard?.();
  }
}
