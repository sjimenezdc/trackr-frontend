import { crc32 } from 'node:zlib';

/**
 * Made-up exports of each source, as their files are laid out (backend imports.md D17 to D19, D26,
 * showly.md H3 to H5):
 * invented rows, never anyone's export. Only the columns the backend reads. The fake API doesn't read
 * them (a test sets what matching finds), but each is uploaded as the service gives it.
 */

/** A zip of these files, stored without compression, as a browser would upload it. */
export function zipOf(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text);
    const fileName = Buffer.from(name);
    const crc = crc32(data);
    // 1 January 1980, the first day a zip can say.
    const date = (1 << 5) | 1;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(fileName.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(fileName.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, fileName, data);
    centrals.push(central, fileName);
    offset += local.length + fileName.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/** Goodreads' "Export library" CSV. */
export const GOODREADS_EXPORT = {
  name: 'goodreads_library_export.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from(
    [
      'Book Id,Title,Author,ISBN13,My Rating,Date Read,Exclusive Shelf',
      '1,Title 2,Someone,,4,2024/03/02,read',
      '2,Emma,Someone,,0,,to-read',
    ].join('\r\n'),
  ),
};

/** Letterboxd's export: a zip of CSVs, of which these are read. */
export const LETTERBOXD_EXPORT = {
  name: 'letterboxd-ana-2026-12-25-10-00-utc.zip',
  mimeType: 'application/zip',
  buffer: zipOf({
    'watched.csv': 'Date,Name,Year,Letterboxd URI\n2024-03-02,Title 0,2000,https://boxd.it/a0\n',
    'ratings.csv':
      'Date,Name,Year,Letterboxd URI,Rating\n2024-03-02,Title 0,2000,https://boxd.it/a0,4.5\n',
    'watchlist.csv': 'Date,Name,Year,Letterboxd URI\n2024-05-01,Title 5,2005,https://boxd.it/a5\n',
  }),
};

/** IMDb's "Your ratings" CSV. */
export const IMDB_EXPORT = {
  name: 'ratings.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from(
    [
      'Const,Your Rating,Date Rated,Title,Year,Title Type',
      'tt0000001,8,2024-03-02,Title 0,2000,Movie',
      'tt0000006,7,2024-04-10,Title 6,2006,TV Series',
    ].join('\n'),
  ),
};

/** TV Time's GDPR export: a zip of CSVs, of which these are read. */
export const TVTIME_EXPORT = {
  name: 'gdpr-data.zip',
  mimeType: 'application/zip',
  buffer: zipOf({
    'tracking-prod-records-v2.csv': [
      'series_name,season_number,episode_number',
      'Breaking Bad,1,1',
      'Breaking Bad,1,2',
      'Breaking Bad,1,3',
    ].join('\n'),
    'tracking-prod-records.csv': 'movie_name,entity_type,type\nTitle 5,movie,watch\n',
  }),
};

/**
 * Showly's backup (*Settings → Backup & Restore → Export data*): one line of JSON, keys as Showly's
 * classes write them. Breaking Bad with three episodes watched and rated, a film watched and rated.
 */
export const SHOWLY_EXPORT = {
  name: 'showly_export_20261226103000.json',
  mimeType: 'application/json',
  buffer: Buffer.from(
    JSON.stringify({
      version: 2,
      platform: 'android',
      createdAt: '2026-12-26T10:30:00.000Z',
      shows: {
        cH: [
          {
            id: 1388,
            tmId: 1396,
            t: 'Breaking Bad',
            a: '2026-01-10T20:00:00.000Z',
            u: '2026-01-12T22:00:00.000Z',
          },
        ],
        cW: [],
        cHid: [],
        pEp: [1, 2, 3].map((eN) => ({
          id: 62084 + eN,
          sId: 1388,
          stmId: 1396,
          eN,
          sN: 1,
          a: `2026-01-1${eN - 1}T21:00:00.000Z`,
        })),
        pSe: [],
        pP: [],
        pOH: [],
        rS: [{ id: 1388, tmId: 1396, r: 10, rA: '2026-01-12T22:05:00.000Z' }],
        rSe: [],
        rEp: [],
      },
      movies: {
        cH: [{ id: 100010, tmId: 600010, t: 'Title 10', a: '2026-02-01T21:00:00.000Z' }],
        cW: [],
        cHid: [],
        pP: [],
        rM: [{ id: 100010, tmId: 600010, r: 9, rA: '2026-02-01T23:00:00.000Z' }],
      },
      lists: { l: [] },
    }),
  ),
};
