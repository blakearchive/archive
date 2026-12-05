import { changeContentTarget, chooseSubSelection } from './staticpage.component';

describe('static pages', () => {
  const meta = {
    update: { title: "What's New?", initial: 'update', subSections: { update: 'Latest Update', 'all-updates': 'All Updates' } },
    resources: { title: 'Collection Lists', initial: 'collectionlists', subSections: { collectionlists: 'Collection Lists' } }
  };

  describe('chooseSubSelection', () => {
    it('opens the page\'s first sub-page when the address names none', () => {
      expect(chooseSubSelection(meta, 'update', null)).toBe('update');
      expect(chooseSubSelection(meta, 'resources', null)).toBe('collectionlists');
      expect(chooseSubSelection(meta, 'resources', '')).toBe('collectionlists');
    });

    it('opens the sub-page named in the address, also one that is not in the side menu', () => {
      expect(chooseSubSelection(meta, 'update', 'all-updates')).toBe('all-updates');
      expect(chooseSubSelection(meta, 'update', 'update-2016-12-16')).toBe('update-2016-12-16');
    });

    it('shows the empty placeholder for a page that is not in the list', () => {
      expect(chooseSubSelection(meta, 'nosuchpage', null)).toBe('empty');
      expect(chooseSubSelection(meta, 'nosuchpage', 'all-updates')).toBe('empty');
      expect(chooseSubSelection({}, 'update', null)).toBe('empty');
    });
  });

  describe('changeContentTarget', () => {
    it('reads the page out of the expression the static pages use', () => {
      expect(changeContentTarget("staticpage.changeContent('update-2025-02-28')")).toBe('update-2025-02-28');
      expect(changeContentTarget('staticpage.changeContent("update")')).toBe('update');
      expect(changeContentTarget(" staticpage.changeContent( 'update' ); ")).toBe('update');
    });

    it('ignores anything else', () => {
      expect(changeContentTarget('close()')).toBeNull();
      expect(changeContentTarget("staticpage.changeContent('a'); alert(1)")).toBeNull();
      expect(changeContentTarget('')).toBeNull();
      expect(changeContentTarget(null)).toBeNull();
    });
  });
});
