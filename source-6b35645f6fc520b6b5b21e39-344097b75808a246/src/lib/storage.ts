const PREFIX = 'monopoly-banker.'

export function read(key: string) {
  try {
    return localStorage.getItem(PREFIX + key)
  } catch {
    return null
  }
}

/** Returns false when the browser won't store anything, for example in some private windows. */
export function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, value)
    return true
  } catch {
    return false
  }
}

export const LAST_ROOM = 'last-room'

let deviceKey: string | null = null

/**
 * The secret that proves this browser is the one that picked a player (or hosts the game).
 * It is never shown or shared; losing it means the host has to free the seat.
 */
export function getDeviceKey() {
  deviceKey ??= read('device-key')
  if (!deviceKey) {
    deviceKey = crypto.randomUUID()
    write('device-key', deviceKey)
  }
  return deviceKey
}
