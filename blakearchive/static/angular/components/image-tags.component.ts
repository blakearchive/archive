import { Component } from '@angular/core';
import { TooltipDirective } from '../directives/tooltip.directive';
import { StaticModalService } from '../services/static-modal.service';

/** The "IT" button beside the banner's search field: opens the list of searchable image tags. */
@Component({
  selector: 'app-image-tags',
  standalone: true,
  imports: [TooltipDirective],
  template: `<a role="none" (click)="imageTagsOpen()"><button tooltip="Searchable image tags" tooltip-placement="bottom" title="Searchable Image Tags" style="background-color:blanchedalmond" class="btn btn-default black-tooltip-arrow" type="button" aria-label="IT: searchable image tags" aria-haspopup="dialog">IT</button></a>`
})
export class ImageTagsComponent {
  constructor(private modal: StaticModalService) {}

  imageTagsOpen(): void {
    this.modal.open('/static/html/newsearch.html', 'lg');
  }
}
