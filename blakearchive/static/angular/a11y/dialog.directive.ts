import {
  Directive, ElementRef, EventEmitter, HostBinding, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges
} from '@angular/core';
import { FocusTrapHandle, initialFocusTarget, trapFocus } from './focus-trap';
import { afterRender, canTakeFocus, makeFocusTarget, resolveElement } from './focusable';
import { lastInputWasPointer, lastPointerTarget } from './input-modality';

/**
 * Dialog semantics and keyboard handling for an overlay the page draws itself:
 *
 *   <div id="Overlay" class="overlay" *animateIf="state.showOverlay"
 *        a11yDialog a11yDialogLabelledby="a11y-overlay-title" (a11yDialogDismiss)="setOverlay(false, $event)">
 *
 *   <div id="OverlayCopyInfo" class="overlay" [animateShow]="shown"
 *        [a11yDialog]="shown" a11yDialogLabel="Copy information" (a11yDialogDismiss)="close()">
 *
 * a11yDialog: the open state. '' (the bare attribute) for an element that
 * exists only while open (*ngIf, *animateIf); bind the same condition as
 * [animateShow] for one that stays in the page while hidden.
 *
 * Host attributes: role="dialog"; aria-modal="true" when modal (and open);
 * aria-labelledby or aria-label.
 * When it opens: after the next render, trapFocus(host) with the inputs below
 * (focus moves in, Tab wraps inside when modal, Escape emits
 * (a11yDialogDismiss) with the KeyboardEvent). The page closes the dialog
 * itself; the directive never changes state. Opened with a mouse or finger,
 * focus still moves in, without scrolling, but onto the heading (or the
 * dialog itself), never onto a link or button, whose :focus look the
 * AngularJS site did not show after a click (with a11yDialogPointerFocus
 * 'stay', focus is not moved at all). The opener is the focused
 * element, else the link or button the press landed in.
 * When it closes (input false, the *animateIf leave animation starting, or the
 * element going away): the trap ends at once and focus goes back to the
 * element that had it when the dialog opened (else a11yDialogReturnFocus),
 * unless the dialog was closed with a mouse or finger: then focus is left
 * where the press put it, as on the AngularJS site. A dialog opened with a
 * mouse or finger and closed with Escape before any Tab was pressed in it
 * also leaves focus alone: on the AngularJS site focus was then on <body>, and
 * focus put back on the opener after the key would draw the focus ring (and
 * the opener's :focus look) for someone who used the mouse. Opened with a
 * mouse or finger, the page behind is made inert only when Tab is first
 * pressed in the dialog (inert content changes how a mouse press selects text).
 * Non-modal ([a11yDialogModal]="false"): role and name only; no trap, no
 * inert, no focus move. Escape still emits (a11yDialogDismiss) while focus is
 * inside the host.
 */
@Directive({
  selector: '[a11yDialog]',
  standalone: true,
  exportAs: 'a11yDialog'
})
export class DialogDirective implements OnInit, OnChanges, OnDestroy {
  @Input() a11yDialog: boolean | '' | null | undefined = '';
  @Input() a11yDialogLabelledby?: string | null;
  @Input() a11yDialogLabel?: string | null;
  @Input() a11yDialogModal: boolean | null | undefined = true;
  /** A selector looked up inside the dialog: where focus goes when it opens. */
  @Input() a11yDialogInitialFocus?: string | null;
  /** Made inert while the dialog is open and modal. */
  @Input() a11yDialogInert: string[] = ['#main-content', 'footer'];
  /** A selector: where focus goes on close when the opener is gone (for example the opener's id). */
  @Input() a11yDialogReturnFocus?: string | null;
  /**
   * Opened with a mouse or finger: 'move' (default) puts focus on the heading
   * (or the dialog itself); 'stay' leaves it where the press put it (on the
   * opener), while the dialog is still modal: aria-modal, the page behind
   * inert, Tab from outside comes in, Escape closes it. For an opener that
   * stays in sight behind the dialog and whose :focus look the AngularJS site
   * kept after the click. The opener must not be inside a11yDialogInert
   * (an element made inert loses focus).
   */
  @Input() a11yDialogPointerFocus: 'move' | 'stay' | null | undefined = 'move';

  @Output() a11yDialogDismiss = new EventEmitter<KeyboardEvent>();

  @HostBinding('attr.role') readonly role = 'dialog';

  @HostBinding('attr.aria-modal') get ariaModal(): string | null {
    return this.modal && this.isOpen ? 'true' : null;
  }

  @HostBinding('attr.aria-labelledby') get ariaLabelledby(): string | null {
    return this.a11yDialogLabelledby || null;
  }

  @HostBinding('attr.aria-label') get ariaLabel(): string | null {
    return this.a11yDialogLabelledby ? null : (this.a11yDialogLabel || null);
  }

  private trap: FocusTrapHandle | null = null;
  private opener: HTMLElement | null = null;
  private cancelRender: (() => void) | null = null;
  private leaveObserver: MutationObserver | null = null;
  private started = false;
  private escapeListener: ((event: KeyboardEvent) => void) | null = null;
  /** The dialog was opened with a mouse or finger press. */
  private openedByPointer = false;
  /** Tab was pressed while the dialog was open (a keyboard user, even if the mouse opened it). */
  private tabbed = false;
  private tabListener: ((event: KeyboardEvent) => void) | null = null;

  constructor(private element: ElementRef<HTMLElement>) {}

  private get host(): HTMLElement {
    return this.element.nativeElement;
  }

  private get modal(): boolean {
    return this.a11yDialogModal !== false;
  }

  /** '' (bare attribute) and true are open. */
  get isOpen(): boolean {
    return this.a11yDialog === '' || this.a11yDialog === true;
  }

  ngOnInit(): void {
    this.started = true;
    // An *animateIf element that is leaving gets the class ng-leave at once,
    // 0.75 s before it goes: the dialog counts as closed from then on.
    if (typeof MutationObserver !== 'undefined') {
      this.leaveObserver = new MutationObserver(() => {
        if (this.host.classList.contains('ng-leave')) {
          this.close();
        }
      });
      this.leaveObserver.observe(this.host, { attributes: true, attributeFilter: ['class'] });
    }
    this.escapeListener = (event: KeyboardEvent) => {
      // The non-modal form: Escape with focus inside closes it too.
      if ((event.key === 'Escape' || event.key === 'Esc') && !this.trap && this.isOpen &&
          this.host.contains(document.activeElement)) {
        this.a11yDialogDismiss.emit(event);
      }
    };
    this.host.addEventListener('keydown', this.escapeListener);
    if (this.isOpen) {
      this.open();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.started) {
      return;
    }
    if (changes['a11yDialog'] || changes['a11yDialogModal']) {
      if (this.isOpen) {
        if (changes['a11yDialogModal'] && this.trap && !this.modal) {
          this.close(false);
        }
        this.open();
      } else {
        this.close();
      }
    }
  }

  private open(): void {
    if (this.trap || this.cancelRender || !this.modal) {
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    // The opener: what has focus, else (a mouse click, or a screen reader's
    // press, on something that does not take focus) the control the press
    // landed in, not the <span> or <img> inside it, which could not take
    // focus back. A screen reader's press counts as a key (input-modality):
    // focus moves in, and goes back to the opener on close.
    const pressed = lastPointerTarget()?.closest('a, button, input, select, textarea, [tabindex], [role=button]') as HTMLElement | null;
    this.opener = active && active !== document.body && !this.host.contains(active)
      ? active
      : (pressed && !this.host.contains(pressed) ? pressed : null);
    const byPointer = lastInputWasPointer();
    this.openedByPointer = byPointer;
    this.tabbed = false;
    this.removeTabListener();
    this.tabListener = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        this.tabbed = true;
        // Opened with the mouse: the page behind becomes inert once Tab is used.
        this.trap?.applyInert();
      }
    };
    document.addEventListener('keydown', this.tabListener, true);
    this.cancelRender = afterRender(() => {
      this.cancelRender = null;
      if (!this.isOpen || !this.host.isConnected) {
        return;
      }
      const initialFocus = this.a11yDialogInitialFocus || null;
      this.trap = trapFocus(this.host, {
        initialFocus,
        returnFocus: this.opener,
        fallbackFocus: () => resolveElement(this.a11yDialogReturnFocus || null),
        inert: this.a11yDialogInert || [],
        onEscape: event => this.a11yDialogDismiss.emit(event),
        focusOnActivate: !byPointer,
        // Opened with the mouse: nothing inert until Tab is pressed in it. Inert content changes where a
        // press starts a text selection: the second press of the double click that opened the dialog
        // selected a word in it, where the AngularJS site kept the selection the page already had.
        deferInert: byPointer
      });
      if (byPointer && this.a11yDialogPointerFocus !== 'stay') {
        // Opened with the mouse: focus still moves in (a screen reader that
        // follows the mouse reads the dialog), but never onto a control, whose
        // :focus look (.overlay a:focus, a:focus) the AngularJS site did not
        // show after such a click, and without scrolling.
        const target = initialFocusTarget(this.host, initialFocus);
        const isControl = target !== this.host && canTakeFocus(target) && !target.classList.contains('a11y-focus-target');
        const el = makeFocusTarget(isControl ? this.host : target);
        try {
          el.focus({ preventScroll: true });
        } catch (error) {
          el.focus();
        }
      }
    });
  }

  /**
   * Ends the trap. Focus goes back unless the close came from a pointer press, or the dialog was opened with a
   * pointer and no Tab was pressed in it (or restore is false).
   */
  close(restore = true): void {
    this.cancelRender?.();
    this.cancelRender = null;
    this.removeTabListener();
    if (this.trap) {
      const trap = this.trap;
      this.trap = null;
      const mouseUser = this.openedByPointer && !this.tabbed;
      trap.deactivate({ restoreFocus: restore && !lastInputWasPointer() && !mouseUser });
    }
  }

  private removeTabListener(): void {
    if (this.tabListener) {
      document.removeEventListener('keydown', this.tabListener, true);
      this.tabListener = null;
    }
  }

  ngOnDestroy(): void {
    this.leaveObserver?.disconnect();
    if (this.escapeListener) {
      this.host.removeEventListener('keydown', this.escapeListener);
    }
    this.close();
  }
}
