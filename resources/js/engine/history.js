/**
 * Snapshot-based undo/redo. Snapshots are serialized documents (strings), which makes
 * them immutable and cheap to compare.
 */
export class History {
    constructor(limit = 100) {
        this.limit = limit;
        this.past = [];
        this.future = [];
    }

    /** Record the state *before* a change. Any redo branch is discarded. */
    push(snapshot) {
        this.past.push(snapshot);
        if (this.past.length > this.limit) this.past.shift();
        this.future = [];
    }

    /** @returns the snapshot to restore, or null when there is nothing to undo. */
    undo(current) {
        if (!this.past.length) return null;
        this.future.push(current);
        return this.past.pop();
    }

    redo(current) {
        if (!this.future.length) return null;
        this.past.push(current);
        return this.future.pop();
    }

    get canUndo() {
        return this.past.length > 0;
    }

    get canRedo() {
        return this.future.length > 0;
    }

    clear() {
        this.past = [];
        this.future = [];
    }
}
