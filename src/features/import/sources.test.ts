import type { ImportSource } from '../../api/types';
import {
  acceptFor,
  contentTypeFor,
  formatMaxSize,
  sourceHas,
  sourceHelp,
  sourceName,
  uploadProblem,
} from './sources';
import { en, wordsFor } from '../../lib/words/index';

const goodreads: ImportSource = {
  source: 'goodreads',
  mediaTypes: ['book'],
  fileType: 'csv',
  contentTypes: ['text/csv', 'application/vnd.ms-excel'],
  maxBytes: 5 * 1024 * 1024,
};
const imdb: ImportSource = { ...goodreads, source: 'imdb', mediaTypes: ['movie', 'tv'] };
const showly: ImportSource = {
  source: 'showly',
  mediaTypes: ['tv', 'movie'],
  fileType: 'json',
  contentTypes: ['application/json', 'text/plain'],
  maxBytes: 20 * 1024 * 1024,
};
const es = wordsFor('es-ES');
const fileOf = (size: number, type: string) =>
  new File([new Uint8Array(size)], 'export.csv', { type });

describe('sources', () => {
  describe('sourceName', () => {
    describe.each([
      ['tvtime', 'TV Time'],
      ['showly', 'Showly'],
      ['storygraph', 'storygraph'],
    ])('when the source is %s', (source, name) => {
      it(`should be ${name}`, () => {
        expect(sourceName(source)).toBe(name);
      });
    });
  });

  describe('sourceHelp', () => {
    describe('when the website has words for the source', () => {
      it('should give its steps', () => {
        expect(sourceHelp('letterboxd', en)).toEqual([
          'On Letterboxd, open Settings, then Data, and choose Export your data.',
          'Upload the zip as it downloaded, without unzipping it.',
        ]);
      });
    });

    describe('when the source is Showly', () => {
      it('should say where its backup is, in each language', () => {
        expect([sourceHelp('showly', en)[0], sourceHelp('showly', es)[0]]).toEqual([
          'In Showly, open Settings, then Backup & Restore, and choose Export data. Showly saves one file, named like showly_export_20261226103000.json.',
          'En Showly, abre Ajustes, luego Copia de Seguridad & Restaurar, y elige Exportar datos. Showly guarda un archivo, con un nombre como showly_export_20261226103000.json.',
        ]);
      });
    });

    describe('when it has none', () => {
      it('should say to upload its export, in the language', () => {
        expect([sourceHelp('storygraph', en), sourceHelp('storygraph', es)]).toEqual([
          ['Upload the export from storygraph.'],
          ['Sube la exportación de storygraph.'],
        ]);
      });
    });
  });

  describe('sourceHas', () => {
    describe.each([
      [goodreads, en, 'Books'],
      [imdb, en, 'Films and Series'],
      [imdb, es, 'Películas y Series'],
    ])('when the source has %j', (source, words, has) => {
      it(`should be "${has}"`, () => {
        expect(sourceHas(source, words)).toBe(has);
      });
    });
  });

  describe('contentTypeFor', () => {
    describe.each([
      ['application/json', 'application/json'],
      ['text/plain', 'text/plain'],
      ['', 'application/json'],
      ['application/octet-stream', 'application/json'],
    ])('when the browser names a Showly backup "%s"', (type, sent) => {
      it(`should send it as ${sent}`, () => {
        expect(contentTypeFor(fileOf(1, type), showly)).toBe(sent);
      });
    });

    describe.each([
      ['text/csv', 'text/csv'],
      ['application/vnd.ms-excel', 'application/vnd.ms-excel'],
      ['', 'text/csv'],
      ['text/plain', 'text/csv'],
    ])('when the browser names the file "%s"', (type, sent) => {
      it(`should send it as ${sent}`, () => {
        expect(contentTypeFor(fileOf(1, type), goodreads)).toBe(sent);
      });
    });
  });

  describe('formatMaxSize', () => {
    describe('when the source takes 20 MB', () => {
      it('should say so', () => {
        expect(formatMaxSize({ ...goodreads, maxBytes: 20 * 1024 * 1024 }, en)).toBe('20 MB');
      });
    });
  });

  describe('uploadProblem', () => {
    describe.each([
      ['no file', null, 'Choose the file first.'],
      [
        'a file over the size',
        fileOf(5 * 1024 * 1024 + 1, 'text/csv'),
        'This file is too large: at most 5 MB.',
      ],
      ['a file of the size', fileOf(5 * 1024 * 1024, 'text/csv'), null],
    ])('when there is %s', (_label, file, problem) => {
      it(`should be ${JSON.stringify(problem)}`, () => {
        expect(uploadProblem(file, goodreads, en)).toBe(problem);
      });
    });
  });

  describe('acceptFor', () => {
    describe('when the source takes CSV', () => {
      it('should accept .csv and its types', () => {
        expect(acceptFor(goodreads)).toBe('.csv,text/csv,application/vnd.ms-excel');
      });
    });

    describe('when the source takes one JSON file', () => {
      it('should accept .json and its types', () => {
        expect(acceptFor(showly)).toBe('.json,application/json,text/plain');
      });
    });
  });
});
