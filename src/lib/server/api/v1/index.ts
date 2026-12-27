import { Elysia } from 'elysia';
import { albums } from './albums';
import { manageAlbums } from './manage-albums';
import { managePhotos } from './manage-photos';
import { photos } from './photos';

export const v1 = new Elysia({ prefix: '/v1' })
	.use(albums)
	.use(photos)
	.use(manageAlbums)
	.use(managePhotos);
