import { NgZone } from '@angular/core';
import { LoadingBarService } from './loading-bar.service';

describe('LoadingBarService', () => {
  let service: LoadingBarService;
  let container: HTMLElement;

  const bar = () => document.getElementById('loading-bar');
  const width = () => (bar()!.querySelector('.bar') as HTMLElement).style.width;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '<div class="loading-bar-container"></div>';
    container = document.querySelector('.loading-bar-container') as HTMLElement;
    const zone = { runOutsideAngular: (fn: () => any) => fn() } as unknown as NgZone;
    service = new LoadingBarService(zone);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows nothing for a request answered within the latency threshold', () => {
    service.requestStarted();
    jest.advanceTimersByTime(99);
    service.requestEnded();
    jest.advanceTimersByTime(5000);

    expect(bar()).toBeNull();
  });

  it('adds the library\'s markup to the container once a request is slow', () => {
    service.requestStarted();
    expect(bar()).toBeNull();

    jest.advanceTimersByTime(100);

    expect(bar()!.parentElement).toBe(container);
    expect(bar()!.outerHTML).toContain('<div class="bar" style="width: 2%;"><div class="peg"></div></div>');
    expect(bar()!.classList.contains('ng-enter')).toBe(true);
    expect(bar()!.classList.contains('ng-enter-active')).toBe(true);

    // The fade-in classes go when the transition is over.
    jest.advanceTimersByTime(200);
    jest.advanceTimersByTime(150);
    expect(bar()!.className).toBe('');
  });

  it('falls back to <body> when the container is missing', () => {
    document.body.innerHTML = '';
    service.requestStarted();
    jest.advanceTimersByTime(100);

    expect(bar()!.parentElement).toBe(document.body);
  });

  it('creeps forward while waiting and never completes by itself', () => {
    service.requestStarted();
    jest.advanceTimersByTime(100);
    const before = service.getStatus();

    jest.advanceTimersByTime(250);
    const afterOne = service.getStatus();
    expect(afterOne).toBeGreaterThan(before);
    // The first steps are between 3% and 6%.
    expect(afterOne - before).toBeGreaterThanOrEqual(0.03);
    expect(afterOne - before).toBeLessThanOrEqual(0.06);

    jest.advanceTimersByTime(120000);
    expect(service.getStatus()).toBeGreaterThan(0.9);
    expect(service.getStatus()).toBeLessThan(1);
    expect(bar()).not.toBeNull();
  });

  it('is set to the share of requests that have finished', () => {
    service.requestStarted();
    service.requestStarted();
    service.requestStarted();
    service.requestStarted();
    jest.advanceTimersByTime(100);

    service.requestEnded();
    expect(width()).toBe('25%');
    service.requestEnded();
    expect(width()).toBe('50%');

    // A further request moves it back: two of five are done.
    service.requestStarted();
    expect(width()).toBe('40%');
  });

  it('runs to the end, waits half a second, fades out and is removed', () => {
    service.requestStarted();
    service.requestStarted();
    jest.advanceTimersByTime(300);
    service.requestEnded();
    service.requestEnded();

    expect(width()).toBe('100%');
    jest.advanceTimersByTime(499);
    expect(bar()!.classList.contains('ng-leave')).toBe(false);

    jest.advanceTimersByTime(1);
    expect(bar()!.classList.contains('ng-leave')).toBe(true);
    expect(bar()!.classList.contains('ng-leave-active')).toBe(true);

    jest.advanceTimersByTime(350);
    expect(bar()).toBeNull();
    expect(service.getStatus()).toBe(0);
  });

  it('stays, without starting over, when new requests begin before it has gone', () => {
    service.requestStarted();
    jest.advanceTimersByTime(200);
    service.requestEnded();
    jest.advanceTimersByTime(200);

    // A second burst within the half second the finished bar stays on show.
    service.requestStarted();
    expect(width()).toBe('0%');
    jest.advanceTimersByTime(100);
    expect(bar()).not.toBeNull();
    jest.advanceTimersByTime(2000);
    expect(bar()).not.toBeNull();

    service.requestEnded();
    jest.advanceTimersByTime(850);
    expect(bar()).toBeNull();
  });

  it('shows again for a later burst of requests', () => {
    service.requestStarted();
    jest.advanceTimersByTime(200);
    service.requestEnded();
    jest.advanceTimersByTime(2000);
    expect(bar()).toBeNull();

    service.requestStarted();
    jest.advanceTimersByTime(100);
    expect(bar()!.parentElement).toBe(container);
    expect(width()).toBe('2%');
    expect(bar()!.classList.contains('ng-leave')).toBe(false);

    service.requestEnded();
    jest.advanceTimersByTime(850);
    expect(bar()).toBeNull();
  });

  it('is never left on the page, whatever the order of requests', () => {
    // Many overlapping bursts with random timing; every request ends.
    let open = 0;
    for (let i = 0; i < 400; i++) {
      if (open > 0 && Math.random() < 0.5) {
        service.requestEnded();
        open--;
      } else {
        service.requestStarted();
        open++;
      }
      jest.advanceTimersByTime(Math.floor(Math.random() * 400));
    }
    while (open-- > 0) {
      service.requestEnded();
    }

    jest.advanceTimersByTime(850);
    expect(bar()).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });
});
