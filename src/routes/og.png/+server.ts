import { redirect } from '@sveltejs/kit';
import siteCard from '#lib/assets/link-card.jpg';

/** The old site showed its picture for links here, and other apps may still ask for it. */
export const GET = () => redirect(302, siteCard);
