import { updateMember, createTournament } from '#lib/server/db.ts';
import type {
	Divisions,
	PerEventNOptions,
	States,
	TournamentLevels
} from '#drizzle/types.ts';

export const POST = async ({ request, locals }) => {
	const formData = await request.formData();

	// TODO: actual data validation/sanitization
	const name = formData.get('name')?.toString() as string;
	const shortName = formData.get('shortName')?.toString() as string;
	const location = formData.get('location')?.toString() as string;
	const state = formData.get('state')?.toString() as States;
	const level = formData.get('level')?.toString() as TournamentLevels;
	const division = formData.get('division')?.toString() as Divisions;
	const year = parseInt(formData.get('year')?.toString() ?? '');

	const startDate = new Date(formData.get('startDate')?.toString() ?? '');
	const endDate = new Date(formData.get('endDate')?.toString() ?? '');
	const awardsDate = new Date(formData.get('awardsDate')?.toString() ?? '');

	const enableTracks = formData.get('enableTracks') == 'true';

	const medals = ((m) => (isNaN(m) ? 6 : m))(
		parseInt(formData.get('medals')?.toString() ?? '')
	);
	const trophies = ((t) => (isNaN(t) ? 3 : t))(
		parseInt(formData.get('trophies')?.toString() ?? '')
	);
	const bids = parseInt(formData.get('bids')?.toString() ?? '') || null;
	const bidsPerSchool =
		parseInt(formData.get('bidsPerSchool')?.toString() ?? '') || null;
	const nOffset = parseInt(formData.get('nOffset')?.toString() ?? '') || null;
	const perEventN = (formData.get('perEventN')?.toString() ??
		'NONE') as PerEventNOptions;
	const drops = parseInt(formData.get('drops')?.toString() ?? '') || null;

	const tournament = await createTournament({
		name,
		shortName,
		location,
		state,
		level,
		division,
		year,
		startDate,
		endDate,
		awardsDate,
		enableTracks,
		medals,
		trophies,
		bids,
		bidsPerSchool,
		nOffset,
		perEventN,
		drops,
		approved: false,
		requestingApproval: false
	});
	const memberUpdate = await updateMember(tournament.id, locals.userId, {
		role: 'TD'
	});

	if (!tournament || !memberUpdate) {
		return new Response('error', {
			status: 500
		});
	}

	return new Response('ok', {
		status: 200
	});
};
