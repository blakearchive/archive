import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SearchService } from '../services/search.service';

/**
 * The arrows at the sides of a search preview box that open the previous or
 * next work of the row (AngularJS <previous-next>).
 *
 *   <app-previous-next [results]="results" [type]="type">
 */
@Component({
  selector: 'app-previous-next',
  standalone: true,
  imports: [CommonModule],
  template: `
<!-- previous/next controls -->
<div class="object-controls" *ngIf="results?.length > 1">
    <a class="left carousel-control" role="button" (click)="s.previousResult(type, results)" *ngIf="showLeft()">
        <span class="glyphicon glyphicon-chevron-left"></span>
        <span class="sr-only">Previous</span>
    </a>
    <a class="right carousel-control" role="button" (click)="s.nextResult(type, results)" *ngIf="showRight()">
        <span class="glyphicon glyphicon-chevron-right"></span>
        <span class="sr-only">Next</span>
    </a>
</div>`
})
export class PreviousNextComponent {
  @Input() results: any;
  @Input() type = '';

  constructor(public s: SearchService) {}

  showLeft(): boolean {
    return this.s.selectedWork > 0;
  }

  showRight(): boolean {
    return this.s.selectedWork < (this.results.length - 1);
  }
}
