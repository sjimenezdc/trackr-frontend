import type { components } from './generated/openapi';

// Names for the generated types, so nothing else depends on how they are generated.
export type Title = components['schemas']['Title'];
export type TitleDetail = components['schemas']['TitleDetail'];
export type MediaType = components['schemas']['MediaType'];
export type Credits = NonNullable<components['schemas']['Credits']>;
export type Season = components['schemas']['Season'];
export type Episode = components['schemas']['Episode'];
export type Problem = components['schemas']['Problem'];
