import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The studio has only albums for now.
export const load: PageServerLoad = () => redirect(307, '/studio/albums');
