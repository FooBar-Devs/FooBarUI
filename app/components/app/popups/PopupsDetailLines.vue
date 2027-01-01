<!-- @version-of AppPopups (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A popup's details as short lines (where, the request, the answer, the error, the time): on the popup for admins and
    // in the debugger's basic view
    const props = defineProps({
        details: { type: Object as PropType<T_PopupDetails>, required: true }, // the popup's details
    });

    const { t } = useI18n();

    const lines = computed(() => popupDetailLines(props.details).map((line) => ({ ...line, label: t(`popups.details.${line.label}`) })));
</script>

<template>
    <dl v-if="lines.length" class="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
        <template v-for="line in lines" :key="line.label">
            <dt class="font-semibold opacity-60">{{ line.label }}</dt>
            <dd class="min-w-0 font-mono break-all">{{ line.value }}</dd>
        </template>
    </dl>
    <span v-else class="opacity-60">{{ $t('popups.details.none') }}</span>
</template>
