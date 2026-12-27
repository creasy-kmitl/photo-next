import type { createApi } from '#lib/api.js';

type Api = ReturnType<typeof createApi>;
type AlbumRoute = ReturnType<Api['internal']['albums']>;
type Data<Request extends (...args: never[]) => Promise<{ data: unknown }>> = NonNullable<
	Awaited<ReturnType<Request>>['data']
>;

export type AlbumList = Data<Api['internal']['albums']['get']>;
export type ListedAlbum = AlbumList['albums'][number];
export type Visibility = ListedAlbum['visibility'];
export type StudioAlbum = Data<AlbumRoute['get']>;
export type Category = Data<Api['internal']['categories']['get']>['categories'][number];
export type StudioPhotoPage = Data<AlbumRoute['photos']['get']>;
export type StudioPhoto = StudioPhotoPage['photos'][number];
export type Space = Data<AlbumRoute['storage']['get']>;
