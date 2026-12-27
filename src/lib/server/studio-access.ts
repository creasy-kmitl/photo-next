import { error } from '@sveltejs/kit';
import { canSeeHidden, type Viewer } from './access';

/** Whether to show the studio. Not to visitors, who are asked to log in. For people below staff there is no such page. */
export function mayOpenStudio(viewer: Viewer) {
	if (viewer && !canSeeHidden(viewer)) error(404);
	return viewer !== null;
}
