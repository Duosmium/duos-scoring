import { computeEventRankings, generateHisto } from '$lib/scoreHelpers';
import { getEvents, getTeams, getTracks } from '$lib/server/db';
import type { Histos } from '$lib/sciolyffHelpers';

export async function fetchScores(id: string) {
	const teams = (await getTeams(id)) || [];
	const teamsById = new Map(teams.map((t) => [t.id, t]));
	// Each score from the database holds its own copy of its team and event.
	// The copies repeat in the page data and make the response very large.
	// Share one object per team and per event, so the serializer writes it once.
	const events = ((await getEvents(id)) || []).map((e) => {
		const { scores, ...eventBase } = e;
		return {
			...e,
			scores: scores.map((s) => ({
				...s,
				event: eventBase,
				team: teamsById.get(s.teamId) ?? s.team
			}))
		};
	});
	const tracks = (await getTracks(id)) || [];

	const rankings = events.map((e) => computeEventRankings(e, teams, e.scores));
	const rankingsByTeam = rankings.reduce((acc, cur) => {
		cur.forEach((r) => {
			if (acc.get(r.teamId) === undefined) {
				acc.set(r.teamId, []);
			}
			acc.get(r.teamId)?.push(r);
		});
		return acc;
	}, new Map<bigint, (typeof rankings)[number]>());
	const histos = events.reduce((acc, event) => {
		const histo = generateHisto(event);
		if (histo === false) return acc;
		acc.set(event.id, histo);
		return acc;
	}, new Map() as Histos);

	return {
		events,
		teams,
		tracks,
		rankings: [...rankingsByTeam.values()].flat(),
		histos
	};
}
