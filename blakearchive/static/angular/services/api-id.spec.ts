import { apiId, apiIdList } from './api-id';

/** Where the browser sends a request for this address, from a page of the site (WHATWG URL rules, as in browsers). */
const resolved = (url: string) => {
  const u = new URL(url, 'https://www.example.org/copy/thel.b?descId=thel.b.illbk.01');
  return { path: u.pathname, search: u.search, hash: u.hash };
};

describe('apiId', () => {
  // The kinds of id the Archive has: works, copies, objects, exhibitions, images, previews.
  const ordinary = [
    'thel', 'thel.b', 'thel.b.illbk.01', 'songsie.aa', 'songsie.aa.illbk.05', 'biblicalwc.1', 'but543.1.wc.01', 'letters',
    'illuminatedprinting', 'fakeblakes', 'absorbedbythepoets', 'A-1_b', '1789', 'x', 'a.1', 'b.2', 'BB.p1.100', 'cpd.b'
  ];

  it('leaves the Archive\'s ids (letters, digits, full stops, hyphens, underscores) as they are', () => {
    ordinary.forEach(id => expect(apiId(id)).toBe(id));
    expect(apiIdList(ordinary)).toBe(ordinary.join(','));
  });

  it('writes what is not a string as a template string did', () => {
    [undefined, null, 5, 1.5, true].forEach(value => expect(apiId(value)).toBe(`${value}`));
  });

  it('keeps the link of finding CF-3 inside /api/object/', () => {
    // /copy/<id>?descId=..%2F..%2Fstatic%2Fcontrollers%2Fstaticpage%2Fmeta.json gives this descId:
    const descId = '../../static/controllers/staticpage/meta.json';
    expect(resolved('/api/object/' + descId).path).toBe('/static/controllers/staticpage/meta.json'); // before
    const url = '/api/object/' + apiId(descId);
    expect(url).toBe('/api/object/..%2F..%2Fstatic%2Fcontrollers%2Fstaticpage%2Fmeta.json');
    expect(resolved(url)).toEqual({ path: url, search: '', hash: '' });
  });

  it('makes slashes, backslashes, question marks, hashes, percent signs and spaces part of the one segment', () => {
    const cases: Array<[string, string]> = [
      ['a/b', 'a%2Fb'],
      ['../x', '..%2Fx'],
      ['a\\b', 'a%5Cb'],
      ['..\\..\\static\\x.json', '..%5C..%5Cstatic%5Cx.json'],
      ['a?b=1', 'a%3Fb%3D1'],
      ['a#b', 'a%23b'],
      ['a%2Fb', 'a%252Fb'],
      ['%2E%2E', '%252E%252E'],
      ['a b', 'a%20b'],
      ['thel.b/../../x', 'thel.b%2F..%2F..%2Fx'],
      ['a&b', 'a%26b']
    ];
    cases.forEach(([id, segment]) => {
      expect([id, apiId(id)]).toEqual([id, segment]);
      const url = '/api/object/' + apiId(id) + '/objects_with_same_motif';
      expect([id, resolved(url)]).toEqual([id, { path: url, search: '', hash: '' }]);
    });
  });

  it('keeps "." and ".." from changing the path, which encoding alone would not', () => {
    // As they are, and percent-encoded once, the browser reads them as "this folder" and "the folder above".
    expect(resolved('/api/object/../objects_with_same_motif').path).toBe('/api/objects_with_same_motif');
    expect(resolved('/api/object/%2E%2E/objects_with_same_motif').path).toBe('/api/objects_with_same_motif');
    expect(resolved('/api/object/%2e/x').path).toBe('/api/object/x');

    expect(apiId('..')).toBe('%252E%252E');
    expect(apiId('.')).toBe('%252E');
    ['.', '..'].forEach(id => {
      ['/api/object/' + apiId(id), '/api/object/' + apiId(id) + '/objects_with_same_motif', '/api/copy/' + apiId(id) + '/objects']
        .forEach(url => expect(resolved(url).path).toBe(url));
    });
    // ids that only contain full stops beside other characters are ordinary segments
    expect(apiId('...')).toBe('...');
    expect(apiId('.a')).toBe('.a');
    expect(resolved('/api/object/' + apiId('...')).path).toBe('/api/object/...');
  });

  it('keeps the commas of a list, each id encoded on its own', () => {
    expect(apiIdList(['a.1', '../../static/x.json', 'b.2'])).toBe('a.1,..%2F..%2Fstatic%2Fx.json,b.2');
    expect(apiIdList(['a.1', 'b,c', '..', 'd#e'])).toBe('a.1,b%2Cc,%252E%252E,d%23e');
    expect(apiIdList([])).toBe('');
  });
});
