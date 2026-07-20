<script>
	import { onMount, tick } from 'svelte';

	// Docked proof panel: renders the cited source PDF at the right page and
	// highlights the verbatim quote. No bounding boxes exist upstream yet, so we
	// locate the quote in the page's text layer (space-insensitive) and box the
	// matching glyphs. If the match fails we still show the correct page.
	let { token, src = null, open = false, onClose } = $props();

	let pdfjs = $state(null);
	const docCache = new Map(); // getDocument tasks, keyed by document name
	let viewport = $state({ w: 0, h: 0 });
	let boxes = $state([]); // highlight rects in CSS px
	let canvasEl = $state(null);
	let stageEl = $state(null);
	let status = $state('idle'); // idle | loading | ready | error
	let renderSeq = 0;
	let renderTask = null; // in-flight pdf.js RenderTask, cancelled on re-render

	onMount(async () => {
		const lib = await import('pdfjs-dist');
		const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
		lib.GlobalWorkerOptions.workerSrc = workerUrl;
		pdfjs = lib;
	});

	function loadDoc(docName) {
		const key = docName || '';
		if (!docCache.has(key)) {
			const q = docName ? `?doc=${encodeURIComponent(docName)}` : '';
			docCache.set(key, pdfjs.getDocument({ url: `/s/${token}/source${q}` }).promise);
		}
		return docCache.get(key);
	}

	// Re-render whenever an open panel points at a new citation.
	$effect(() => {
		if (open && src && pdfjs && stageEl) {
			renderCitation(src);
		}
	});

	const compact = (s) => s.replace(/[\s ]+/g, '').toLowerCase();

	async function renderCitation(citation) {
		const seq = ++renderSeq;
		status = 'loading';
		boxes = [];

		// Cancel any in-flight render — clicking a second citation before the first
		// finishes would otherwise make pdf.js throw "same canvas during multiple
		// render() operations", which reads as a load failure.
		if (renderTask) {
			try {
				renderTask.cancel();
			} catch {}
			renderTask = null;
		}

		let page, vp;
		try {
			const pdf = await loadDoc(citation.doc);
			if (seq !== renderSeq) return;
			const pageNum = Math.min(Math.max(citation.page || 1, 1), pdf.numPages);
			page = await pdf.getPage(pageNum);
			if (seq !== renderSeq) return;

			const avail = stageEl.clientWidth || 640;
			const base = page.getViewport({ scale: 1 });
			const cssScale = Math.min(avail / base.width, 1.6);
			const dpr = window.devicePixelRatio || 1;
			vp = page.getViewport({ scale: cssScale });

			const canvas = canvasEl;
			const cctx = canvas.getContext('2d');
			canvas.width = Math.floor(vp.width * dpr);
			canvas.height = Math.floor(vp.height * dpr);
			canvas.style.width = `${vp.width}px`;
			canvas.style.height = `${vp.height}px`;
			viewport = { w: vp.width, h: vp.height };
			await tick();

			renderTask = page.render({
				canvasContext: cctx,
				viewport: vp,
				transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined
			});
			await renderTask.promise;
			renderTask = null;
			if (seq !== renderSeq) return;

			// The page is on screen — that's "ready". Highlighting is best-effort
			// and must never turn a good render into an error.
			status = 'ready';
		} catch (e) {
			// A cancelled render is expected when switching citations quickly.
			if (e?.name === 'RenderingCancelledException') return;
			if (seq === renderSeq) status = 'error';
			return;
		}

		try {
			boxes = citation.quote ? await highlightQuote(page, vp, citation.quote) : [];
			await tick();
			scrollToFirstBox();
		} catch {
			boxes = [];
		}
	}

	// Find the quote in the page text (ignoring whitespace) and return CSS-px
	// boxes for the glyph runs that fall inside the match.
	async function highlightQuote(page, vp, quote) {
		const content = await page.getTextContent();
		const target = compact(quote);
		if (!target) return [];

		// Build a compacted string + a map from each compacted char to its item.
		let flat = '';
		const owner = []; // owner[i] = index into content.items for compacted char i
		content.items.forEach((it, idx) => {
			const c = compact(it.str);
			for (let k = 0; k < c.length; k++) owner.push(idx);
			flat += c;
		});

		const at = flat.indexOf(target);
		if (at === -1) return [];
		const hit = new Set(owner.slice(at, at + target.length));

		const rects = [];
		for (const idx of hit) {
			const it = content.items[idx];
			if (!it.str.trim()) continue;
			const m = pdfjs.Util.transform(vp.transform, it.transform);
			const h = Math.hypot(m[2], m[3]) || it.height * vp.scale;
			const w = it.width * vp.scale;
			const x = m[4];
			const y = m[5] - h;
			rects.push({ x, y, w, h });
		}
		return rects;
	}

	function scrollToFirstBox() {
		if (!boxes.length || !stageEl) return;
		const top = Math.min(...boxes.map((b) => b.y));
		stageEl.scrollTo({ top: Math.max(top - 120, 0), behavior: 'smooth' });
	}
</script>

{#if open}
	<div
		class="scrim"
		role="button"
		tabindex="-1"
		aria-label="Close source"
		onclick={onClose}
		onkeydown={(e) => e.key === 'Escape' && onClose()}
	></div>
	<aside class="panel" aria-label="Source document">
		<header class="phead">
			<div class="pmeta">
				<span class="ptag">Source</span>
				<span class="ploc">{src?.doc ?? 'record.pdf'} · page {src?.page ?? '—'}</span>
			</div>
			<button class="pclose" onclick={onClose} aria-label="Close">✕</button>
		</header>

		{#if src?.quote}
			<div class="quote">“{src.quote}”</div>
		{/if}

		<div class="stage" bind:this={stageEl}>
			<div class="page" style="width:{viewport.w}px;height:{viewport.h}px">
				<canvas bind:this={canvasEl}></canvas>
				{#each boxes as b, i (i)}
					<div class="hl" style="left:{b.x}px;top:{b.y}px;width:{b.w}px;height:{b.h}px"></div>
				{/each}
			</div>
			{#if status === 'loading'}
				<div class="pstate">Loading page…</div>
			{:else if status === 'error'}
				<div class="pstate">Couldn’t load this page.</div>
			{/if}
		</div>
	</aside>
{/if}

<style>
	.scrim {
		position: fixed;
		inset: 0;
		background: rgba(18, 33, 27, 0.34);
		backdrop-filter: blur(1.5px);
		z-index: 40;
		border: none;
		animation: fade 0.16s ease;
	}
	.panel {
		position: fixed;
		top: 0;
		right: 0;
		height: 100dvh;
		width: min(560px, 94vw);
		background: var(--paper);
		box-shadow: -18px 0 40px -24px rgba(18, 33, 27, 0.5);
		z-index: 41;
		display: flex;
		flex-direction: column;
		animation: slide 0.22s cubic-bezier(0.22, 1, 0.36, 1);
	}
	.phead {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 16px;
		border-bottom: 1px solid var(--line);
	}
	.pmeta { display: flex; align-items: baseline; gap: 10px; min-width: 0; }
	.ptag {
		font-size: 0.66rem;
		text-transform: uppercase;
		letter-spacing: 0.14em;
		font-weight: 700;
		color: var(--pine);
	}
	.ploc {
		font-size: 0.82rem;
		color: var(--ink-soft);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pclose {
		border: none;
		background: var(--mist);
		color: var(--ink-soft);
		width: 30px;
		height: 30px;
		border-radius: 8px;
		cursor: pointer;
		font-size: 0.85rem;
		flex: 0 0 auto;
	}
	.pclose:hover { background: var(--mist-deep); }
	.quote {
		margin: 12px 16px 0;
		padding: 10px 12px;
		background: var(--amber-soft);
		border-left: 3px solid var(--amber);
		border-radius: 6px;
		font-size: 0.86rem;
		line-height: 1.45;
		color: #6a3c11;
	}
	.stage {
		flex: 1;
		overflow: auto;
		padding: 16px;
		background: #f2f5f3;
		display: flex;
		justify-content: center;
		position: relative;
	}
	.page {
		position: relative;
		box-shadow: 0 2px 10px rgba(18, 33, 27, 0.16);
		background: #fff;
		align-self: flex-start;
	}
	canvas { display: block; }
	.hl {
		position: absolute;
		background: rgba(184, 100, 26, 0.28);
		outline: 1.5px solid rgba(184, 100, 26, 0.55);
		border-radius: 2px;
		mix-blend-mode: multiply;
		animation: pulse 1.1s ease 1;
	}
	.pstate {
		position: absolute;
		top: 40%;
		color: var(--ink-faint);
		font-size: 0.9rem;
	}
	@keyframes slide { from { transform: translateX(28px); opacity: 0.4; } to { transform: none; opacity: 1; } }
	@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
	@keyframes pulse {
		0% { background: rgba(184, 100, 26, 0.05); }
		40% { background: rgba(184, 100, 26, 0.42); }
		100% { background: rgba(184, 100, 26, 0.28); }
	}
	@media (prefers-reduced-motion: reduce) {
		.panel, .scrim, .hl { animation: none; }
	}
</style>
