const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** Short random id like `p_k3j9x0aq2m`. Matches the server's [A-Za-z0-9_-]{1,40}. */
export function uid(prefix) {
    const bytes = new Uint8Array(10);
    globalThis.crypto.getRandomValues(bytes);
    let out = '';
    for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length];
    return `${prefix}_${out}`;
}

/** UUID for scenarios (the server stores them as their primary key). */
export function uuid() {
    return globalThis.crypto.randomUUID();
}
