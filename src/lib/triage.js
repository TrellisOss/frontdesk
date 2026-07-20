// Turns a flat list of requests into the three things a front desk actually
// needs to know: what's stuck and needs a human, what's finished and worth
// opening, and what's simply in motion.
//
// The backend has thirteen states. A receptionist between two patients does not
// want thirteen categories — they want "is there anything I have to do right
// now?" Everything here exists to answer that in about two seconds.

import { statusOf } from './track.js';

// States where the loop cannot advance on its own. Every one of these means a
// person has to pick up a phone — nothing in the system will move them.
const NEEDS_YOU = {
	escalation_pending: {
		headline: 'No reply after repeated attempts',
		action: 'Call the prior clinic'
	},
	sender_refused: {
		headline: 'Prior clinic refused the request',
		action: 'Call to resolve, or ask the owner for another clinic'
	},
	records_destroyed: {
		headline: 'Prior clinic says the records are gone',
		action: 'Let the vet know — nothing more will arrive'
	},
	prior_clinic_unknown: {
		headline: "We don't know which clinic to ask",
		action: 'Ask the owner where the pet was seen before'
	},
	expired: {
		headline: 'Request expired with no reply',
		action: 'Start a new request, or call the clinic directly'
	}
};

// Finished — the summary exists and someone should look at it.
const READY = new Set(['ready']);

// Closed out. Kept visible but out of the way, so the board doesn't read as
// though the day's work vanished.
const DONE = new Set(['delivered', 'closed']);

// What the request is waiting on, for the in-flight lane. Phrased as "who owes
// us something" rather than as a state name.
function waitingOn(r) {
	switch (r.state) {
		case 'draft':
			return 'Not sent yet';
		case 'awaiting_consent':
			return `Waiting for ${r.owner_name || 'the owner'} to sign`;
		case 'dispatched':
			return `Sent to ${r.prior_clinic_name || 'the prior clinic'}`;
		case 'nagging':
			return r.nag_attempt > 0
				? `Chasing — follow-up ${r.nag_attempt} sent`
				: 'Chasing the prior clinic';
		case 'received':
			return 'Records arrived — processing';
		case 'extracting':
			return 'Reading the records';
		default:
			return statusOf(r.state).label;
	}
}

const DAY = 86_400_000;

export function ageInDays(iso) {
	const t = Date.parse(iso);
	if (Number.isNaN(t)) return 0;
	return Math.floor((Date.now() - t) / DAY);
}

// A request that is technically progressing but has been in motion long enough
// that someone should probably look. Not an error state — deliberately a nudge,
// rendered quietly, because crying wolf on the board is how a board gets ignored.
const STALE_AFTER_DAYS = 3;

// The best number to call for whichever problem this request has. For a
// misidentified prior clinic the useful call is to the owner; for everything
// else it's the clinic that has the records.
function contactFor(r) {
	if (r.state === 'prior_clinic_unknown') {
		return r.owner_mobile ? { label: r.owner_name || 'Owner', phone: r.owner_mobile } : null;
	}
	if (r.prior_clinic_phone) {
		return { label: r.prior_clinic_name || 'Prior clinic', phone: r.prior_clinic_phone };
	}
	return null;
}

function decorate(r) {
	return {
		...r,
		status: statusOf(r.state),
		age: ageInDays(r.created_at),
		waiting: waitingOn(r),
		contact: contactFor(r)
	};
}

// Returns the board: four lanes, each already sorted the way it should be read.
export function triage(requests) {
	const needsYou = [];
	const ready = [];
	const inFlight = [];
	const done = [];

	for (const r of requests ?? []) {
		const d = decorate(r);

		// `resolved_at` is what makes this lane drainable. A request in
		// sender_refused because a webhook said so still needs someone to tell the
		// vet; the same state reached because a receptionist phoned and logged it
		// does not. Without this check the lane only ever grows, and an alert list
		// that can't be emptied is one people stop reading.
		if (NEEDS_YOU[r.state] && !r.resolved_at) {
			needsYou.push({ ...d, ...NEEDS_YOU[r.state] });
		} else if (NEEDS_YOU[r.state]) {
			// Handled by a person — keep it visible, but out of the way.
			done.push(d);
		} else if (READY.has(r.state)) {
			ready.push(d);
		} else if (DONE.has(r.state)) {
			done.push(d);
		} else {
			inFlight.push({ ...d, stale: d.age >= STALE_AFTER_DAYS });
		}
	}

	// Oldest first where someone is blocked — the request that has been stuck
	// longest is the one most likely to be forgotten. Newest first everywhere
	// else, which is how people expect a list to read.
	needsYou.sort((a, b) => a.age - b.age).reverse();
	ready.sort((a, b) => Date.parse(b.updated_at ?? 0) - Date.parse(a.updated_at ?? 0));
	inFlight.sort((a, b) => Number(b.stale) - Number(a.stale) || a.age - b.age);
	done.sort((a, b) => Date.parse(b.updated_at ?? 0) - Date.parse(a.updated_at ?? 0));

	return { needsYou, ready, inFlight, done, total: (requests ?? []).length };
}
