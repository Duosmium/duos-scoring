import type { Component } from 'svelte';
import lists2025 from './2025/index';

export default {
	2025: lists2025
} as Record<
	number,
	| Record<
			string,
			| Component<
					{
						[prop: string]: unknown;
						teamNumber: number;
						teamName: string;
						checklistData?: DbJson.ChecklistData;
					},
					Record<string, never>,
					'checklistData'
			  >
			| undefined
	  >
	| undefined
>;
