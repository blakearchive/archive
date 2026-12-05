import { IllustrationDescriptionComponent } from './illustration-description.component';

describe('IllustrationDescriptionComponent', () => {
  let component: IllustrationDescriptionComponent;

  beforeEach(() => {
    component = new IllustrationDescriptionComponent();
  });

  it('says there is no description only for a loaded object with an empty list', () => {
    expect(component.noComponents()).toBe(false);
    component.object = { components: [] };
    expect(component.noComponents()).toBe(true);
    component.object = { components: [{ location: 'a' }] };
    expect(component.noComponents()).toBe(false);
  });

  it('lists the sectors, and nothing when the object has no list', () => {
    expect(component.components()).toEqual([]);
    component.object = { components: null };
    expect(component.components()).toEqual([]);
    component.object = { components: [{ location: 'a' }, { location: 'b' }] };
    expect(component.components().map(c => c.location)).toEqual(['a', 'b']);
  });

  it('gives a component\'s keywords as a list, whether the data has one, several or none, or the component is missing', () => {
    expect(component.characteristics({ component: { characteristic: { '#text': 'tree' } } })).toEqual([{ '#text': 'tree' }]);
    expect(component.characteristics({ component: { characteristic: [{ '#text': 'a' }, { '#text': 'b' }] } }).length).toBe(2);
    expect(component.characteristics({ component: {} })).toEqual([undefined]);
    // Some objects' lists of components contain null.
    expect(component.characteristics(null)).toEqual([undefined]);
  });
});
