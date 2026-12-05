import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApplicationStateService } from '../services/application-state.service';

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
 */
@Component({
  selector: 'handprint-block',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="handprint-block">
        <a [attr.href]="link || null" (click)="onClick()">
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
export class HandprintBlockComponent {
  @Input() header?: string;
  @Input() footer?: string;
  /** File name of the thumbnail, e.g. "but550.1.wc.01.100.jpg". */
  @Input() image?: string;
  @Input() link?: string;
  @Input() title?: string;
  /** The work the image belongs to: a few groups keep their thumbnails with the site's own images. */
  @Input() workId?: string;
  @Input() textmatchstrings?: string;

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

  onClick(): void {
    // Following a block closes the work-information overlay it may be shown in.
    if (this.appState.getCurrentState().showOverlay) {
      this.appState.setShowOverlay(false);
    }
    this.action.emit();
  }
}
