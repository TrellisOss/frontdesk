<script>
	// Root layout: shared assets only. Chrome lives in each surface's own layout
	// — the staff app under (app), the owner consent portal under /c/[token].
	import '../app.css';
	import '@fontsource-variable/bricolage-grotesque';
	import '@fontsource/inter/400.css';
	import '@fontsource/inter/500.css';
	import '@fontsource/inter/600.css';
	import '@fontsource/inter/700.css';

	let { children } = $props();
</script>

{@render children()}
