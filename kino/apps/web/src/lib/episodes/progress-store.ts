export type Stamps = Record<string, string | null>;

export type SaveResult = { ok: true; watched: string[]; removed?: Stamps } | { ok: false };

export type SaveEpisodes = (
  keys: string[],
  watched: boolean,
  stamps: Stamps,
) => Promise<SaveResult>;

export type ProgressAction = {
  id: number;
  keys: string[];
  watched: boolean;
  stamps: Stamps;
  previous: Map<string, number | undefined>;
};

export type ActionHandlers = {
  onSaved: (action: ProgressAction) => void;
  onFailed: (action: ProgressAction) => void;
};

let queue: Promise<unknown> = Promise.resolve();
let lastId = 0;

export function createProgressStore(initial: string[], save: SaveEpisodes) {
  let confirmed = new Set(initial);
  let snapshot: ReadonlySet<string> = confirmed;
  let pending: ProgressAction[] = [];
  const versions = new Map<string, number>();
  const actions = new Map<number, ProgressAction>();
  const failed = new Set<number>();
  const listeners = new Set<() => void>();

  const emit = () => {
    const next = new Set(confirmed);
    for (const action of pending) {
      for (const key of action.keys) {
        if (action.watched) next.add(key);
        else next.delete(key);
      }
    }
    snapshot = next;
    for (const listener of listeners) listener();
  };

  const resolveVersion = (version: number | undefined, key: string) => {
    let current = version;
    while (current !== undefined && failed.has(current)) {
      current = actions.get(current)?.previous.get(key);
    }
    return current;
  };

  const run = async (action: ProgressAction, handlers: ActionHandlers) => {
    let result: SaveResult;
    try {
      result = await save(action.keys, action.watched, action.stamps);
    } catch {
      result = { ok: false };
    }

    pending = pending.filter(item => item !== action);

    if (result.ok) {
      confirmed = new Set(result.watched);
      Object.assign(action.stamps, result.removed);
      emit();
      handlers.onSaved(action);
      return;
    }

    failed.add(action.id);
    for (const key of action.keys) {
      if (versions.get(key) !== action.id) continue;
      const previous = resolveVersion(action.previous.get(key), key);
      if (previous === undefined) versions.delete(key);
      else versions.set(key, previous);
    }
    emit();
    handlers.onFailed(action);
  };

  const apply = (
    keys: string[],
    watched: boolean,
    handlers: ActionHandlers,
    stamps: Stamps = {},
  ): ProgressAction | null => {
    const changed = [...new Set(keys)].filter(key => snapshot.has(key) !== watched);
    if (!changed.length) return null;

    const action: ProgressAction = {
      id: ++lastId,
      keys: changed,
      watched,
      stamps: { ...stamps },
      previous: new Map(changed.map(key => [key, versions.get(key)])),
    };

    actions.set(action.id, action);
    for (const key of changed) versions.set(key, action.id);
    pending = [...pending, action];
    emit();
    queue = queue.then(() => run(action, handlers)).catch(console.error);
    return action;
  };

  return {
    apply,
    undo(action: ProgressAction, handlers: ActionHandlers) {
      const keys = action.keys.filter(key => versions.get(key) === action.id);
      return apply(keys, !action.watched, handlers, action.stamps);
    },
    retry(action: ProgressAction, handlers: ActionHandlers) {
      const keys = action.keys.filter(
        key => versions.get(key) === resolveVersion(action.previous.get(key), key),
      );
      return apply(keys, action.watched, handlers, action.stamps);
    },
    sync(keys: string[]) {
      if (pending.length) return;
      if (keys.length === confirmed.size && keys.every(key => confirmed.has(key))) return;
      confirmed = new Set(keys);
      emit();
    },
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
