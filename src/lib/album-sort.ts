/** The first one is the default. */
export const albumSorts = ['newest', 'oldest', 'photos'] as const;
export type AlbumSort = (typeof albumSorts)[number];
