import { sequence } from '../public/story.js'
import { switchboard } from '../public/relay.js'
export function plugs(nonce) {
  const { sources, paths } = switchboard(nonce)
  return sequence(nonce).map((sound) => paths[sources.indexOf(sound)].at(-1))
}
