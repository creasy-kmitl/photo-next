/** Only in the browser, for cookies that the site also writes there. */
export const readCookie = (name: string) =>
	document.cookie
		.split('; ')
		.find((cookie) => cookie.startsWith(`${name}=`))
		?.slice(name.length + 1);
