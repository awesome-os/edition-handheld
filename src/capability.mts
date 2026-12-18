/**
 * @file src/capability.mts
 * @description Native Capability entrypoint (`io.github.awesome-os.edition-handheld`).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildSessionConfig,
  computeTdpPolicy,
  getHandheldProfile,
  getStudioBridgeConfig,
  type SessionConfigOptions,
} from './index.mts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const capabilityManifest = JSON.parse(
  readFileSync(join(root, 'manifest.json'), 'utf8'),
) as Record<string, unknown>;

export function createHandheldEditionCapability() {
  return {
    'edition.profile': (device?: string) => getHandheldProfile(device),
    'edition.sessionConfig': (options: SessionConfigOptions) => buildSessionConfig(options),
    'edition.tdpPolicy': (mode?: string) => computeTdpPolicy(mode),
    'edition.studioBridge': (device?: string) => getStudioBridgeConfig(device),
  };
}
