import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface ImageTransform {
  /** Degrees the image has been turned; grows by 90 with every Rotate. */
  rotate: number;
  scale: number;
  /** The CSS that turns the image; written by the ovp-image directive, read by the magnifying glass. */
  style: { [key: string]: any };
  /** 1 upright, 2 a quarter turn clockwise, 3 upside down, 4 three quarters. */
  orientation: number;
}

/**
 * How the image in the object viewer is turned (AngularJS imageManipulation).
 * The Rotate button calls rotate(); selecting another object calls reset().
 *
 * AngularJS watched `transform` for changes; here the parts that follow it
 * (ovp-image, magnify-image) subscribe to transform$, which announces every
 * rotate() and reset().
 */
@Injectable({
  providedIn: 'root'
})
export class ImageManipulationService {
  transform: ImageTransform = {
    rotate: 0,
    scale: 1,
    style: {},
    orientation: 1
  };

  private transformSubject = new BehaviorSubject<ImageTransform>(this.transform);

  transform$: Observable<ImageTransform> = this.transformSubject.asObservable();

  rotate(): void {
    this.transform.rotate = this.transform.rotate + 90;

    this.transform.orientation += 1;
    if (this.transform.orientation == 5) {
      this.transform.orientation = 1;
    }

    this.transformSubject.next(this.transform);
  }

  reset(): void {
    this.transform = {
      rotate: 0,
      scale: 1,
      style: {},
      orientation: 1
    };

    this.transformSubject.next(this.transform);
  }
}
