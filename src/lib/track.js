// The request lifecycle, collapsed to five nodes a receptionist reads at a
// glance. The backend has more states than this; several map onto the same
// node (e.g. extracting and received both sit at "Received").
export const NODES = ['Consent', 'Dispatch', 'Chase', 'Received', 'Ready'];

// mode: progress = actively at this node · done = finished the whole track ·
// failed = stopped at this node. tone drives the badge color.
const MAP = {
	draft: { step: 0, mode: 'progress', tone: 'neutral', label: 'Draft' },
	awaiting_consent: { step: 0, mode: 'progress', tone: 'wait', label: 'Awaiting consent' },
	dispatched: { step: 1, mode: 'progress', tone: 'move', label: 'Dispatched' },
	nagging: { step: 2, mode: 'progress', tone: 'wait', label: 'Chasing sender' },
	escalation_pending: { step: 2, mode: 'progress', tone: 'wait', label: 'Escalated — needs a call' },
	received: { step: 3, mode: 'progress', tone: 'move', label: 'Records received' },
	extracting: { step: 3, mode: 'progress', tone: 'move', label: 'Reading records' },
	ready: { step: 4, mode: 'progress', tone: 'good', label: 'Summary ready' },
	delivered: { step: 4, mode: 'done', tone: 'good', label: 'Delivered' },
	sender_refused: { step: 2, mode: 'failed', tone: 'bad', label: 'Sender refused' },
	records_destroyed: { step: 2, mode: 'failed', tone: 'bad', label: 'Records destroyed' },
	prior_clinic_unknown: { step: 1, mode: 'failed', tone: 'bad', label: 'Prior clinic unknown' },
	expired: { step: 2, mode: 'failed', tone: 'bad', label: 'Expired — no reply' }
};

export function statusOf(state) {
	return MAP[state] ?? { step: 0, mode: 'progress', tone: 'neutral', label: state };
}

// Node + segment classes for rendering the track.
export function trackNodes(state) {
	const { step, mode } = statusOf(state);
	return NODES.map((label, i) => {
		let cls = 'upcoming';
		if (i < step) cls = 'done';
		else if (i === step) cls = mode === 'done' ? 'done' : mode === 'failed' ? 'failed' : 'current';
		return { label, cls, segDone: i < step };
	});
}
