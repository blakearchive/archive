import { assignColumns, worksInColumn } from './home.component';

describe('home page columns', () => {
  const work = (bad_id: string, title = bad_id) => ({ bad_id, title });

  it('puts three works in each column, in order', () => {
    const works = assignColumns(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(id => work(id)));

    expect(works.map(w => w.column)).toEqual([1, 1, 1, 2, 2, 2, 3]);
  });

  it('gives no column to a second object from a copy already placed', () => {
    const works = assignColumns([work('a'), work('b'), work('a'), work('c'), work('d')]);

    expect(works.map(w => w.column)).toEqual([1, 1, undefined, 1, 2]);
    expect(worksInColumn(works, '1').map(w => w.bad_id)).toEqual(['a', 'b', 'c']);
    expect(worksInColumn(works, '2').map(w => w.bad_id)).toEqual(['d']);
    expect(worksInColumn(works, '3')).toEqual([]);
  });

  it('repairs the title of the Laocoön as it is stored', () => {
    const works = assignColumns([work('laocoon.b', 'LaocoÃ¶n')]);

    expect(works[0].title).toBe('Laocoön');
  });

  it('matches columns the way the AngularJS filter did, on part of the number', () => {
    // 31 different copies fill columns 1 to 11.
    const works = assignColumns(Array.from({ length: 31 }, (_, i) => work('copy' + i)));

    expect(worksInColumn(works, '1').map(w => w.column)).toEqual([1, 1, 1, 10, 10, 10, 11]);
    expect(worksInColumn(works, '2').map(w => w.column)).toEqual([2, 2, 2]);
  });
});
