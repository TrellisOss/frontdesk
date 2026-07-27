const EVENT_LABELS = {
	created: 'Request created',
	consent_requested: 'Consent link sent to owner',
	consent_signed: 'Owner signed consent',
	packet_generated: 'Request packet generated',
	nag_sent: 'Follow-up sent to prior clinic',
	escalated: 'Escalated for a phone call',
	expired: 'Request expired — no reply',
	upload_received: 'Records received',
	extraction_started: 'Reading records',
	extraction_ready: 'Summary ready',
	delivered: 'Summary delivered to front desk',
	sender_refused: 'Prior clinic refused',
	records_destroyed: 'Records no longer exist',
	prior_clinic_unknown: 'Prior clinic could not be reached',
	// Carrier dispatch trail: sent/failed come from our send attempt,
	// delivered comes from the carrier's webhook.
	dispatch_sent: 'Message sent',
	dispatch_delivered: 'Message delivered',
	dispatch_failed: 'Message could not be sent'
};

export function eventLabel(type) {
	return EVENT_LABELS[type] ?? type.replace(/_/g, ' ');
}

export function actorLabel(actor) {
	return (
		{ front_desk: 'Front desk', owner: 'Owner', sender: 'Prior clinic', system: 'Automatic', carrier: 'Carrier' }[
			actor
		] ?? actor
	);
}

export function shortTime(iso) {
	if (!iso) return '';
	const d = new Date(iso);
	return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function dateTime(iso) {
	if (!iso) return '';
	const d = new Date(iso);
	return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function ago(iso) {
	if (!iso) return '';
	const secs = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
	if (secs < 60) return 'just now';
	const mins = Math.floor(secs / 60);
	if (mins < 60) return `${mins}m ago`;
	const hrs = Math.floor(mins / 60);
	if (hrs < 24) return `${hrs}h ago`;
	return `${Math.floor(hrs / 24)}d ago`;
}

// "Jul 8" / "Jul 8, 2025" — a real date for the queue list, because "11d" alone
// doesn't tell a receptionist whether that was this shift or last month. Drops
// the year for the current one, which is almost always what's on screen.
export function shortDate(iso) {
	if (!iso) return '';
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const sameYear = d.getFullYear() === new Date().getFullYear();
	return d.toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		...(sameYear ? {} : { year: 'numeric' })
	});
}

// Same idea as ago(), minus the word — for the corner of a queue card, where the
// column position already says "age" and every character costs width.
export function agoShort(iso) {
	if (!iso) return '';
	const mins = Math.floor(Math.max(0, Date.now() - new Date(iso).getTime()) / 60000);
	if (mins < 1) return 'just now';
	if (mins < 60) return `${mins}m`;
	const hrs = Math.floor(mins / 60);
	if (hrs < 24) return `${hrs}h`;
	const days = Math.floor(hrs / 24);
	if (days < 30) return `${days}d`;
	return `${Math.floor(days / 30)}mo`;
}
