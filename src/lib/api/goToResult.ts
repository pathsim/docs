import { goto } from '$app/navigation';
import { base } from '$app/paths';
import { activateCurrentFragment } from '$lib/stores/searchNavigation';
import type { SearchResult } from '$lib/utils/search';
import { targetPath } from './navigation';

export function goToResult(result: SearchResult) {
	const url = new URL(base + '/' + targetPath(result), location.href);
	if (url.hash && url.href === location.href) {
		activateCurrentFragment();
		return;
	}
	return goto(url);
}
