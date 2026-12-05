import { ImageManipulationService, ImageTransform } from './image-manipulation.service';

describe('ImageManipulationService', () => {
  let service: ImageManipulationService;

  beforeEach(() => {
    service = new ImageManipulationService();
  });

  it('starts upright', () => {
    expect(service.transform).toEqual({ rotate: 0, scale: 1, style: {}, orientation: 1 });
  });

  it('rotate turns the image a quarter turn and counts the orientation from 1 to 4', () => {
    const seen: Array<[number, number]> = [];
    for (let i = 0; i < 5; i++) {
      service.rotate();
      seen.push([service.transform.rotate, service.transform.orientation]);
    }
    expect(seen).toEqual([[90, 2], [180, 3], [270, 4], [360, 1], [450, 2]]);
  });

  it('reset puts the image upright again and forgets the style', () => {
    service.rotate();
    service.transform.style['transform'] = 'rotate(90deg)';
    const before = service.transform;

    service.reset();

    expect(service.transform).toEqual({ rotate: 0, scale: 1, style: {}, orientation: 1 });
    expect(service.transform).not.toBe(before);
  });

  it('transform$ announces the current state, then every rotate and reset', () => {
    const seen: ImageTransform[] = [];
    const subscription = service.transform$.subscribe(transform => seen.push({ ...transform }));

    service.rotate();
    service.reset();
    subscription.unsubscribe();
    service.rotate();

    expect(seen.map(t => t.rotate)).toEqual([0, 90, 0]);
    expect(seen.map(t => t.orientation)).toEqual([1, 2, 1]);
  });
});
