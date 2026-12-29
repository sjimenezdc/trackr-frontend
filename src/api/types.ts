import type { components, operations } from './generated/openapi';

// Names for the generated types, so nothing else depends on how they are generated.
export type Title = components['schemas']['Title'];
export type TitleDetail = components['schemas']['TitleDetail'];
export type SearchItem = components['schemas']['SearchItem'];
export type MediaType = components['schemas']['MediaType'];
export type Season = components['schemas']['Season'];
export type Episode = components['schemas']['Episode'];
export type Problem = components['schemas']['Problem'];
export type Me = components['schemas']['Me'];
export type SessionInput = components['schemas']['SessionInput'];
export type CreatedSession =
  operations['createSession']['responses'][201]['content']['application/json'];
export type ContinueItem = components['schemas']['ContinueItem'];
export type SeriesContinueItem = components['schemas']['SeriesContinueItem'];
export type BookContinueItem = components['schemas']['BookContinueItem'];
export type FeedList = components['schemas']['FeedList'];
export type FeedItem = components['schemas']['FeedItem'];
export type DiscoverList = components['schemas']['DiscoverList'];
export type MyDiscover = components['schemas']['MyDiscover'];
export type BookProgress = components['schemas']['BookProgress'];
export type PageSelection = components['schemas']['PageSelection'];
export type EntryStatus = components['schemas']['EntryStatus'];
export type LibraryItem = components['schemas']['LibraryItem'];
export type LibraryPage = components['schemas']['LibraryPage'];
export type Rating = NonNullable<components['schemas']['Rating']>;
export type RatingInput = components['schemas']['RatingInput'];
export type RatingPart = keyof components['schemas']['RatingParts'];
export type EntrySort = NonNullable<
  NonNullable<operations['listLibraryEntries']['parameters']['query']>['sort']
>;
export type LibraryEntry = components['schemas']['LibraryEntry'];
export type List = components['schemas']['List'];
export type ListItem = components['schemas']['ListItem'];
export type ListItemInput = components['schemas']['ListItemInput'];
export type ListSummary = components['schemas']['ListSummary'];
export type ListSummaryPage = components['schemas']['ListSummaryPage'];
export type ListInput = components['schemas']['ListInput'];
export type ListUpdate = components['schemas']['ListUpdate'];
export type SharedList = components['schemas']['SharedList'];
export type SharedListItem = components['schemas']['SharedListItem'];
export type LibraryEntryInput = components['schemas']['LibraryEntryInput'];
export type SeriesProgress = components['schemas']['SeriesProgress'];
export type EpisodeSelection = components['schemas']['EpisodeSelection'];

/** Omit for a union: each media type keeps its own fields, instead of only the common ones. */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** What a link to a title already knows, to show while the rest loads. Not from the API. */
export type TitlePreview = Pick<Title, 'id' | 'mediaType' | 'name' | 'year' | 'coverUrl'>;
export type Adaptations = components['schemas']['Adaptations'];
export type SeriesBooks = components['schemas']['SeriesBooks'];
export type TitleVideos = components['schemas']['TitleVideos'];
export type Video = components['schemas']['Video'];
export type WatchOptions = components['schemas']['WatchOptions'];
export type WatchService = components['schemas']['WatchService'];
export type WatchProvider = components['schemas']['WatchProvider'];
export type ImportSource = components['schemas']['ImportSources']['sources'][number];
export type Import = components['schemas']['Import'];
export type ImportDetail = components['schemas']['ImportDetail'];
export type ImportRow = components['schemas']['ImportRow'];
export type ImportRowReview = components['schemas']['ImportRowReview'];
export type ImportProblem = components['schemas']['ImportProblem'];
export type ImportRowChoiceInput = components['schemas']['ImportRowChoiceInput'];
export type ImportKeepChoices = components['schemas']['ImportKeepChoices'];
export type ImportKeepAllInput = components['schemas']['ImportKeepAllInput'];
export type ImportApplied = components['schemas']['ImportApplied'];
export type ImportResultCounts = components['schemas']['ImportResultCounts'];
