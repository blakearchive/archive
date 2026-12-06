import { Directive, ElementRef, HostListener, Input, OnChanges, OnDestroy, OnInit } from '@angular/core';
import { isNativelyFocusable, preventMouseFocus } from './focusable';
import { POINTER_FOCUS_ATTR } from './input-modality';

/**
 * Makes an element that only reacts to a mouse click usable from the keyboard,
 * without changing what it is or how it looks:
 *
 *   <a class="rotate" a11yPressable aria-label="Rotate image" (click)="rotate()">...</a>
 *   <span class="selected" a11yPressable a11yPressableRole="checkbox" [attr.aria-checked]="on" (click)="toggle()"></span>
 *
 * - role: the a11yPressableRole input ("button" by default), unless the
 *   element has a role attribute of its own or is a <button>.
 * - tabindex="0", unless the element has a tabindex attribute or is focusable
 *   by itself (button, a[href], input, select, textarea).
 * - aria-disabled="true" while a11yPressableDisabled is true; it stays focusable.
 * - Enter (not for <button> and a[href], which click on Enter themselves) and
 *   Space (keydown is prevented so the page does not scroll; the click comes on
 *   keyup; not for <button>) call element.click(), so every (click) handler,
 *   the element's own and any wrapper's, runs as for a mouse click.
 *   event.detail is 0 for these clicks. Only for keys pressed on the element
 *   itself, without Ctrl, Alt, Meta or Shift, and not for auto-repeat. Space
 *   is left to the browser (it scrolls the page, as before) when the focus
 *   came from a mouse press (data-a11y-pointer-focus: a clicked link).
 * - A mouse press does not focus an element that is focusable only because of
 *   this directive (as on the AngularJS site), so no :focus style shows after
 *   a click.
 *
 * Do not bind [attr.role] or [attr.tabindex] on the same element: the
 * directive reads the static attributes once, when it starts.
 */
@Directive({
  selector: '[a11yPressable]',
  standalone: true,
  exportAs: 'a11yPressable'
})
export class PressableDirective implements OnInit, OnChanges, OnDestroy {
  /** Present only so that [a11yPressable]="..." is accepted; its value is not used. */
  @Input() a11yPressable: any;
  @Input() a11yPressableRole = 'button';
  @Input() a11yPressableDisabled: boolean | null | undefined = false;

  private ownsRole = false;
  private ownsTabindex = false;
  private spaceArmed = false;
  private removeMouseGuard: (() => void) | null = null;
  private started = false;

  constructor(private element: ElementRef<HTMLElement>) {}

  private get host(): HTMLElement {
    return this.element.nativeElement;
  }

  private get isButton(): boolean {
    return this.host.tagName === 'BUTTON';
  }

  private get isLink(): boolean {
    return this.host.tagName === 'A' && this.host.hasAttribute('href');
  }

  ngOnInit(): void {
    const host = this.host;
    this.ownsRole = !host.hasAttribute('role') && !this.isButton;
    this.ownsTabindex = !host.hasAttribute('tabindex') && !isNativelyFocusable(host);
    if (this.ownsTabindex) {
      host.setAttribute('tabindex', '0');
      this.removeMouseGuard = preventMouseFocus(
        host,
        // A link that has an href by now was focusable by a click before.
        () => !isNativelyFocusable(host),
        () => (this.ownsTabindex ? '0' : null)
      );
    }
    this.started = true;
    this.apply();
  }

  ngOnChanges(): void {
    if (this.started) {
      this.apply();
    }
  }

  private apply(): void {
    const host = this.host;
    if (this.ownsRole) {
      host.setAttribute('role', this.a11yPressableRole || 'button');
    }
    if (this.a11yPressableDisabled) {
      host.setAttribute('aria-disabled', 'true');
    } else {
      host.removeAttribute('aria-disabled');
    }
  }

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
    if (this.isButton) {
      // A <button> clicks on Enter and Space by itself; disabled ones do not.
      return;
    }
    if (isSpace && this.host.hasAttribute(POINTER_FOCUS_ATTR)) {
      // Focus came from a mouse press (a link takes focus when clicked): Space
      // scrolls the page, as it did on the AngularJS site after such a click.
      return;
    }
    if (isEnter && this.isLink) {
      if (this.a11yPressableDisabled) {
        event.preventDefault();
      }
      return;
    }
    event.preventDefault();
    if (event.repeat || this.a11yPressableDisabled) {
      return;
    }
    if (isEnter) {
      this.host.click();
    } else {
      this.spaceArmed = true;
    }
  }

  @HostListener('keyup', ['$event'])
  onKeyup(event: KeyboardEvent): void {
    const isSpace = event.key === ' ' || event.key === 'Spacebar';
    if (!isSpace || !this.spaceArmed) {
      return;
    }
    this.spaceArmed = false;
    if (event.target !== this.host || this.isButton || this.a11yPressableDisabled) {
      return;
    }
    event.preventDefault();
    this.host.click();
  }

  @HostListener('blur')
  onBlur(): void {
    this.spaceArmed = false;
  }

  ngOnDestroy(): void {
    this.removeMouseGuard?.();
  }
}
