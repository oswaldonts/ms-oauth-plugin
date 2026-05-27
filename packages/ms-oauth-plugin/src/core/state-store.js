export function createMemoryStateStore() {
  const states = new Map()

  return {
    async set(key, value, ttlMs) {
      states.set(key, {
        value,
        expiresAt: Date.now() + ttlMs,
      })
    },

    async get(key) {
      const entry = states.get(key)

      if (!entry) return null

      if (Date.now() > entry.expiresAt) {
        states.delete(key)
        return null
      }

      return entry.value
    },

    async delete(key) {
      states.delete(key)
    },

    async prune() {
      const now = Date.now()

      for (const [key, entry] of states) {
        if (now > entry.expiresAt) states.delete(key)
      }
    },
  }
}
