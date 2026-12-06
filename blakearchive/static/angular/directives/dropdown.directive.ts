import { Directive, ElementRef, EventEmitter, HostBinding, HostListener, Input, OnDestroy, Optional, Output } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';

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
 * item of the menu, closes it, and so does Escape. Only one is open at a time.
 * [isOpen] / (isOpenChange) are there for the few places that need to know.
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

  constructor(private element: ElementRef<HTMLElement>, @Optional() router?: Router) {
    // ui-bootstrap also closed the menu whenever the address changed
    // ($locationChangeSuccess), Back and Forward included.
    this.navigation = router?.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => this.toggle(false));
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
    // browser scrolls a toggle that is out of view into view).
    if (next) {
      this.focusToggle();
    }
  }

  private focusToggle(): void {
    (this.element.nativeElement.querySelector('[dropdown-toggle]') as HTMLElement | null)?.focus();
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
      this.focusToggle();
    }
    this.toggle(false);
  }

  ngOnDestroy(): void {
    this.navigation?.unsubscribe();
    if (DropdownDirective.openDropdown === this) {
      DropdownDirective.openDropdown = null;
    }
  }
}

@Directive({
  selector: '[dropdown-toggle]',
  standalone: true
})
export class DropdownToggleDirective {
  @HostBinding('attr.aria-haspopup') hasPopup = 'true';

  constructor(private dropdown: DropdownDirective) {}

  @HostBinding('attr.aria-expanded')
  get expanded(): string {
    return String(this.dropdown.isOpen);
  }

  @HostListener('click', ['$event'])
  onClick(event: MouseEvent): void {
    event.preventDefault();
    this.dropdown.toggle();
  }
}
