<script setup lang="ts">
    // The Popups page's checks (utils/docs/popupChecks.ts): a button runs them all, each row shows its result
    const props = defineProps({
        kept: { type: Boolean, default: false, required: false }, // the history is kept in sessionStorage (turned on again after the checks)
    });

    const running = ref(false);
    const results = ref<(PopupCheckResult | undefined)[]>([]);

    const groups = computed(() => [...new Set(popupChecks.map((check) => check.group))].map((name) => ({
        name,
        checks: popupChecks.flatMap((check, index) => check.group === name ? [{ name: check.name, result: results.value[index] }] : []),
    })));
    const passed = computed(() => results.value.filter((result) => result?.ok).length);
    const failed = computed(() => results.value.filter((result) => result && !result.ok).length);

    // Runs all checks; the results appear one by one
    const runAll = async () => {
        running.value = true;
        results.value = [];
        await runPopupChecks(props.kept, (index, result) => { results.value[index] = result; });
        running.value = false;
    };
</script>

<template>
    <DocsPanel icon="tabler:checklist" eyebrow="Checks" title="Popups" body-class="flex flex-col gap-4 p-4">
        <!-- RUN & SUMMARY -->
        <div class="flex flex-wrap items-center gap-3">
            <ButtonsButton slim :disabled="running" text-class="gap-1" @click="runAll">
                <Icon v-if="running" name="tabler:loader-2" class="text-base animate-spin" aria-hidden="true"/>
                <Icon v-else name="tabler:player-play" class="text-base" aria-hidden="true"/>{{ running ? 'Running…' : 'Run all' }}
            </ButtonsButton>
            <span role="status" class="text-xs font-mono">
                <span class="opacity-60">{{ passed }} / {{ popupChecks.length }} passed</span>
                <span v-if="failed" class="font-bold text-UI-error-light dark:text-UI-error-dark"> · {{ failed }} failed</span>
            </span>
        </div>

        <!-- RESULTS -->
        <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
            <div v-for="group in groups" :key="group.name" class="flex flex-col gap-1">
                <p class="text-2xs uppercase tracking-ultrawide opacity-60">{{ group.name }}</p>
                <ul class="flex flex-col gap-1 text-xs">
                    <li v-for="check in group.checks" :key="check.name" class="flex items-start gap-2">
                        <Icon v-if="!check.result" name="tabler:circle-dashed" class="shrink-0 text-base opacity-50" aria-label="Not run"/>
                        <Icon v-else-if="check.result.ok" name="tabler:circle-check" class="shrink-0 text-base text-UI-confirm-light dark:text-UI-confirm-dark" aria-label="Passed"/>
                        <Icon v-else name="tabler:alert-circle" class="shrink-0 text-base text-UI-error-light dark:text-UI-error-dark" aria-label="Failed"/>
                        <span class="min-w-0">
                            {{ check.name }}
                            <span v-if="check.result?.error" class="block font-mono wrap-break-word text-UI-error-light dark:text-UI-error-dark">{{ check.result.error }}</span>
                        </span>
                    </li>
                </ul>
            </div>
        </div>
    </DocsPanel>
</template>
