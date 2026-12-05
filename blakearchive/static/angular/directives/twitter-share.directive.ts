import { Directive } from '@angular/core';
import { Location } from '@angular/common';

/**
 * AngularJS twitter-share. All the original did was give its element's scope
 * a myLocation() function returning the path of the current page
 * (TwitterShareController: $scope.myLocation = $location.path), for a share
 * link to use. No template of the site uses it any more; it is kept so that
 * one can:
 *
 *   <a twitterShare #share="twitterShare" [href]="'https://twitter.com/share?url=' + share.myLocation()">
 */
@Directive({
  selector: '[twitterShare], [twitter-share]',
  standalone: true,
  exportAs: 'twitterShare'
})
export class TwitterShareDirective {
  constructor(private location: Location) {}

  /** The path of the current page, without query or fragment ($location.path()). */
  myLocation(): string {
    return this.location.path().split(/[?#]/)[0];
  }
}
