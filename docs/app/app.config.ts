import { docsItems } from './utils/docs/navigation';
import { versionHistory } from './utils/versionHistory';

export default defineAppConfig({
    foobar: {
        name: 'FooBar UI',
        versionHistory,
        mediaEmbedHosts: ['openstreetmap.org'], // the embedded page on the media gallery's page
        pages: docsItems.filter((item): item is typeof item & { path: string } => !!item.path),
    },
});
