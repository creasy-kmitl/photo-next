/** Whether search engines may list this site. Only the real one, never staging or this computer. */
export const isSearchable = ({ SEARCHABLE }: Pick<App.Platform['env'], 'SEARCHABLE'>) =>
	SEARCHABLE === 'yes';
