import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApplicationStateService } from '../services/application-state.service';
import { preventMouseFocus } from '../a11y/focusable';

/**
 * A thumbnail with a caption that links somewhere: a copy of a work, an object
 * in a copy, a related object (AngularJS <handprint-block>).
 *
 *   <handprint-block link="/copy/{{ copy.bad_id }}"
 *                    image="{{ copy.image }}.100.jpg"
 *                    footer="Copy {{ copy.archive_copy_id }}<br>{{ copy.number_of_objects }} object(s)">
 *   </handprint-block>
 *
 *   <handprint-block (action)="changeObject(obj)" image="{{ obj.dbi }}.100.jpg" [footer]="obj.full_object_id">
 *   </handprint-block>
 *
 * A block with a link is an ordinary link (the application follows it without
 * reloading the page); (action) runs first when the block is clicked. The
 * element keeps its AngularJS name because the stylesheet refers to it.
 *
 * For the keyboard (WCAG 2.1.1, 4.1.2): a block without a link is a button
 * (tabindex="0", role="button"); Enter and Space click its <a>, so a wrapper's
 * (click) (the search rows' [scroll-to-element]) runs as for the mouse; a
 * mouse press still does not focus it. [expanded] -> aria-expanded,
 * [controls] -> aria-controls, [current] -> aria-current="true", [keyId] ->
 * data-a11y-key (for FocusRestoreService.restoreByKey), all on the <a>.
 */
@Component({
  selector: 'handprint-block',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="handprint-block">
        <a #anchor [attr.href]="link || null" (click)="onClick()" [attr.tabindex]="link ? null : 0" [attr.role]="link ? null : 'button'"
           [attr.aria-expanded]="expanded === null || expanded === undefined ? null : !!expanded" [attr.aria-controls]="controls || null"
           [attr.aria-current]="current ? 'true' : null" [attr.data-a11y-key]="keyId ?? null" (keydown)="onKeydown($event)" (keyup)="onKeyup($event)">
            <span class="handprint-header">{{ header }}</span>
            <span class="object-img" [style.background-image]="backgroundImage">
                <span class="handprint-title" *ngIf="!image">{{ title }}</span>
            </span>
            <span class="description" [innerHTML]="footer"></span>
            <span *ngIf="textmatchstrings" class="textmatchstrings" [innerHTML]="textmatchstrings"></span>
        </a>
    </div>
  `
})
export class HandprintBlockComponent implements AfterViewInit, OnDestroy {
  @Input() header?: string;
  @Input() footer?: string;
  /** File name of the thumbnail, e.g. "but550.1.wc.01.100.jpg". */
  @Input() image?: string;
  @Input() link?: string;
  @Input() title?: string;
  /** The work the image belongs to: a few groups keep their thumbnails with the site's own images. */
  @Input() workId?: string;
  @Input() textmatchstrings?: string;
  /** aria-expanded on the block (for a block that opens something); null or absent: none. */
  @Input() expanded: boolean | null = null;
  /** aria-controls: the id of what the block opens. */
  @Input() controls: string | null = null;
  /** aria-current="true" when this is the chosen one. */
  @Input() current: boolean | null = null;
  /** data-a11y-key: a stable key for putting focus back after the list is rebuilt. */
  @Input() keyId: string | null = null;

  @ViewChild('anchor') anchor?: ElementRef<HTMLAnchorElement>;

  private spaceArmed = false;
  private removeMouseGuard: (() => void) | null = null;

  /** Runs when the block is clicked, before any link is followed. */
  @Output() action = new EventEmitter<void>();

  constructor(private appState: ApplicationStateService) {}

  //This can be removed once all images have the same path
  get imagePath(): string {
    switch (this.workId) {
      case 'biblicalwc':
      case '1780smonowash':
      case '1780swc':
      case 'biblicaltemperas':
      case 'letters':
      case 'shakespearewc':
      case 'pid':
      case 'gravepd':
      case 'gravewc':
      case 'gravewd':
      case 'cpd':
      case 'allegropenseroso':
      case 'pencil1':
      case 'miltons':
        return '/static/img/virtualworks/';
      default:
        return '/images/';
    }
  }

  get backgroundImage(): string {
    return this.image ? `url("${this.imagePath}${this.image}")` : 'none';
  }

  ngAfterViewInit(): void {
    const anchor = this.anchor?.nativeElement;
    if (anchor) {
      // Without a link the <a> was not focusable by a mouse press before.
      this.removeMouseGuard = preventMouseFocus(anchor, () => !this.link, () => (this.link ? null : '0'));
    }
  }

  ngOnDestroy(): void {
    this.removeMouseGuard?.();
  }

  /** Enter and Space on a block without a link click its <a> (with a link, Enter follows it by itself). */
  onKeydown(event: KeyboardEvent): void {
    if (this.link || event.target !== this.anchor?.nativeElement ||
        event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) {
        this.anchor.nativeElement.click();
      }
    } else if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      this.spaceArmed = !event.repeat;
    }
  }

  onKeyup(event: KeyboardEvent): void {
    if ((event.key === ' ' || event.key === 'Spacebar') && this.spaceArmed) {
      this.spaceArmed = false;
      if (!this.link && event.target === this.anchor?.nativeElement) {
        event.preventDefault();
        this.anchor.nativeElement.click();
      }
    }
  }

  onClick(): void {
    // Following a block closes the work-information overlay it may be shown in.
    if (this.appState.getCurrentState().showOverlay) {
      this.appState.setShowOverlay(false);
    }
    this.action.emit();
  }
}
