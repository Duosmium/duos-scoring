import { defineParams } from '@sveltejs/kit/params';

const matchInt = (param: string) => {
	try {
		return /^\d+$/.test(param) || param === BigInt(param).toString();
	} catch {
		return false;
	}
};

export const params = defineParams({
	int: (param) => (matchInt(param) ? param : undefined)
});
