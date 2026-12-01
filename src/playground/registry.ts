// Which topics have a Playground. Each one is src/playground/topics/<topic-id>.ts (default export: TopicScript);
// the glob is not eager, so a script and the engine load only when its Playground tab opens.
import type { TopicScript } from './engine/types';

const loaders = import.meta.glob<{ default: TopicScript }>('./topics/*.ts');
const byTopic = new Map(Object.entries(loaders).map(([path, load]) => [path.replace(/^.*\/([^/]+)\.ts$/, '$1'), load]));

export const hasPlayground = (topicId: string) => byTopic.has(topicId);

export const loadPlayground = (topicId: string) => byTopic.get(topicId)?.().then((m) => m.default);
