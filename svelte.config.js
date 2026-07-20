import adapter from '@sveltejs/adapter-node';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	compilerOptions: { runes: true },
	// adapter-node: this app is a BFF server (HttpOnly session cookie, backend
	// proxying), not a static site. In production the ORIGIN env var MUST be
	// set to the public URL, or form-action CSRF checks reject every POST.
	kit: { adapter: adapter() }
};

export default config;
