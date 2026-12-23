export class IdempotencyStore {
  #results = new Map();

  async run(scope, key, operation) {
    const id = `${scope}:${key}`;
    if (this.#results.has(id)) return this.#results.get(id);
    const result = await operation();
    this.#results.set(id, result);
    return result;
  }
}
