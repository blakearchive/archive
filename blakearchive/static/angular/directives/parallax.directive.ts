import { Directive, OnDestroy, OnInit } from '@angular/core';
import { ApplicationStateService } from '../services/application-state.service';

/**
 * AngularJS parallax: while its element is on the page, every scroll of the
 * window is announced as 'scroll::scroll' with the distance scrolled
 * ({ offset }). The home page listens for it to move its columns of images at
 * different speeds.
 */
@Directive({
  selector: '[parallax]',
  standalone: true
})
export class ParallaxDirective implements OnInit, OnDestroy {
  private onScroll = (): void => {
    this.appState.emitEvent('scroll::scroll', { offset: window.pageYOffset });
  };

  constructor(private appState: ApplicationStateService) {}

  ngOnInit(): void {
    window.addEventListener('scroll', this.onScroll);
  }

  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.onScroll);
  }
}
