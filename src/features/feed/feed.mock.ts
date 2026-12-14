import type { Words } from '../../lib/words/index';

export interface FeedItem {
  id: string;
  person: string;
  when: string;
  /** Reads as a sentence: person, activity, title, detail. */
  activity: string;
  title: string;
  detail: string;
}

/** Invented, from the design, in `words`. Goes away when there are users and a feed in the API. */
export function feedMock({ feed }: Words): readonly FeedItem[] {
  return [
    {
      id: 'mock-dune',
      person: 'Maya',
      when: feed.hoursAgo('2'),
      activity: feed.reading,
      title: 'Dune',
      detail: '68%',
    },
    {
      id: 'mock-severance',
      person: 'Jonas',
      when: feed.hoursAgo('5'),
      activity: feed.startedWatching,
      title: 'Severance',
      detail: feed.episode('2', '1'),
    },
    {
      id: 'mock-hail-mary',
      person: 'Lucía',
      when: feed.yesterday,
      activity: feed.finished,
      title: 'Project Hail Mary',
      detail: feed.book,
    },
    {
      id: 'mock-fallout',
      person: 'Theo',
      when: feed.daysAgo('2'),
      activity: feed.watching,
      title: 'Fallout',
      detail: feed.episode('1', '5'),
    },
  ];
}
