import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { APORIA_BOOKS, APORIA_DOCUMENTS, countTotalBookChapters } from './bookCatalog';

describe('Structured Digital Book Catalog (APORIA)', () => {
  it('separates Books 1, 2, 3, 4, 5, and 6 into distinct individual books plus Epilogue', () => {
    const bookIds = APORIA_BOOKS.map((b) => b.id);
    assert.deepEqual(bookIds, [
      'livro_1',
      'livro_2',
      'livro_3',
      'livro_4',
      'livro_5',
      'livro_6',
      'final_definitivo',
    ]);

    // Explicitly verify Book 2 & 3 are separate and Books 4, 5, 6 are separate
    const book2 = APORIA_BOOKS.find((b) => b.id === 'livro_2')!;
    const book3 = APORIA_BOOKS.find((b) => b.id === 'livro_3')!;
    const book4 = APORIA_BOOKS.find((b) => b.id === 'livro_4')!;
    const book5 = APORIA_BOOKS.find((b) => b.id === 'livro_5')!;
    const book6 = APORIA_BOOKS.find((b) => b.id === 'livro_6')!;

    assert.equal(book2.tag, 'LIVRO 2');
    assert.equal(book3.tag, 'LIVRO 3');
    assert.equal(book4.tag, 'LIVRO 4');
    assert.equal(book5.tag, 'LIVRO 5');
    assert.equal(book6.tag, 'LIVRO 6');

    for (const book of APORIA_BOOKS) {
      assert.ok(book.arcs.length >= 1, `${book.id} must have at least one arc`);
      assert.ok(countTotalBookChapters(book) >= 1, `${book.id} must have chapters`);
    }
  });

  it('organizes technical lore documents separately from narrative books', () => {
    assert.equal(APORIA_DOCUMENTS.length, 5);
    const categories = new Set(APORIA_DOCUMENTS.map((d) => d.category));
    assert.ok(categories.has('cosmologia'));
    assert.ok(categories.has('geopolitica'));
    assert.ok(categories.has('sistemas'));
    assert.ok(categories.has('ecologia'));
    assert.ok(categories.has('biologia'));
  });
});
