export interface FeedItem {
  id: string;
  person: string;
  when: string;
  /** Reads as a sentence: person, activity, title, detail. */
  activity: string;
  title: string;
  detail: string;
}

/** Invented, from the design. Goes away when there are users and a feed in the API. */
export const FEED_MOCK: readonly FeedItem[] = [
  {
    id: 'mock-dune',
    person: 'Maya',
    when: '2h',
    activity: 'is reading',
    title: 'Dune',
    detail: '68%',
  },
  {
    id: 'mock-severance',
    person: 'Jonas',
    when: '5h',
    activity: 'started watching',
    title: 'Severance',
    detail: 'S2 E1',
  },
  {
    id: 'mock-hail-mary',
    person: 'Lucía',
    when: 'yesterday',
    activity: 'finished',
    title: 'Project Hail Mary',
    detail: 'Book',
  },
  {
    id: 'mock-fallout',
    person: 'Theo',
    when: '2d',
    activity: 'is watching',
    title: 'Fallout',
    detail: 'S1 E5',
  },
];
