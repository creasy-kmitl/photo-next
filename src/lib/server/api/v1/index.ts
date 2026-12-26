import { Elysia } from 'elysia';
import { albums } from './albums';
import { photos } from './photos';

export const v1 = new Elysia({ prefix: '/v1' }).use(albums).use(photos);
