import { docsItems } from './utils/docs/navigation';
import { versionHistory } from './utils/versionHistory';

export default defineAppConfig({
    foobar: {
        name: 'FooBar UI',
        versionHistory,
        pages: docsItems.filter((item): item is typeof item & { path: string } => !!item.path),
    },
});
