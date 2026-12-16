<script lang="ts">
	import { selectedTag } from '$lib/stores/versionStore';
	import { PackageOverview } from '$lib/components/pages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<PackageOverview
	packageId={data.packageId}
	manifest={data.manifest}
	selectedTag={$selectedTag}
/>
