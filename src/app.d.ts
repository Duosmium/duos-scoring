// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
import type { SupabaseClient, Session, User } from '@supabase/supabase-js';
import type { getTournamentInfo, getUserInfo } from '#lib/server/db.ts';
import type { ScoreStatus } from '#drizzle/types.ts';

declare global {
	namespace App {
		interface Error {
			message: string;
		}
		interface Locals {
			supabase: SupabaseClient;
			safeGetSession(): Promise<{ session: Session | null; user: User | null }>;
			userId: string;
			user: Exclude<Awaited<ReturnType<typeof getUserInfo>>, false>;
			tournament?: Exclude<
				Awaited<ReturnType<typeof getTournamentInfo>>,
				false
			>;
			role?: Exclude<
				Awaited<ReturnType<typeof getUserInfo>>,
				false
			>['roles'][number];
		}
		interface PageData {
			session: Session | null;
			supabase: SupabaseClient | null;
		}
		// interface Platform {}
	}

	namespace DbJson {
		interface SlidesSettings {
			tournamentLogo: string;
			tournamentLogoDimensions: [number, number];
			logoTextHeight: number;
			logoAwardsHeight: number;
			sidebarLineHeight: number;
			dividerOffset: number;
			titleFontSize: number;
			headerFontSize: number;
			sidebarFontSize: number;
			teamFontSize: number;
			teamLineHeight: number;
			themeBgColor: string;
			themeTextColor: string;
			bgColor: string;
			textColor: string;
			headerTextColor: string;
			randomOrder: boolean;
			preserveOrder: boolean;
			combineTracks: boolean;
			separateTracks: boolean;
			overallSchools: boolean;
			overallPoints: boolean;
			exhibitionMedals: boolean;
			eventsOnly: boolean;
			tournamentUrl: string;
			qrCode: boolean;
		}
		type SlidesBatches = string[][];
		// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
		type ChecklistData = {
			state: Record<string, string | number | null | undefined>;
			score: number;
			tier: number;
			status: ScoreStatus;
			tiebreak: number[];
		};
	}

	namespace Queue {
		interface Email {
			fromUser?: string;
			to: string;
			subject: string;
			text: string;
			html: string;
		}
	}

	declare module '*as=metadata&image' {
		const out: { width: number; height: number; src: string };
		export default out;
	}

	declare module '*&image' {
		const out: string;
		export default out;
	}

	type SerializableJson =
		| string
		| number
		| boolean
		| null
		| undefined
		| { [property: string]: SerializableJson | undefined }
		| SerializableJson[];
}

export {};
