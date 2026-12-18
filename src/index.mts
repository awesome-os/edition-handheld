/**
 * @file src/index.mts
 * @description Awesome-OS Handheld, Gaming & 3D Studio Edition helpers.
 * Adapts CachyOS-Handheld, gamescope-session, and proton-cachyos for
 * Compositor Osmium HDR, 120/240Hz frame pacing, and osmium-studio 3D.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type HandheldDeviceId = 'steamdeck' | 'ally' | 'legion-go' | 'studio-3d';

export type TdpMode = 'battery' | 'balanced' | 'performance' | 'studio-boost';

export interface DisplayProfile {
  readonly width: number;
  readonly height: number;
  readonly refreshHz: number;
  readonly supportedRefreshHz: readonly number[];
  readonly hdr: boolean;
  readonly vrr: boolean;
  readonly peakNits: number;
}

export interface DeviceTdpBounds {
  readonly minWatts: number;
  readonly defaultWatts: number;
  readonly maxWatts: number;
  readonly boostWatts: number;
}

export interface HandheldDeviceProfile {
  readonly id: HandheldDeviceId;
  readonly name: string;
  readonly formFactor: 'handheld' | 'workstation-3d';
  readonly vendor: string;
  readonly gpuFamily: string;
  readonly display: DisplayProfile;
  readonly tdp: DeviceTdpBounds;
  readonly scheduler: string;
  readonly session: string;
  readonly protonRuntime: string;
  readonly studio3dEnabled: boolean;
  readonly osCaps: readonly string[];
}

export interface TdpPolicy {
  readonly mode: TdpMode;
  readonly description: string;
  readonly watts: number;
  readonly fastBoostWatts: number;
  readonly gpuClockMhz: number;
  readonly cpuBoost: boolean;
  readonly epp: 'power' | 'balance_performance' | 'performance';
  readonly scheduler: string;
  readonly schedulerFlags: readonly string[];
  readonly framePacingCapHz: number;
}

export interface StudioBridgeConfig {
  readonly runtime: string;
  readonly compositor: string;
  readonly surfaceExportProtocol: string;
  readonly hdrColorSpace: string;
  readonly sdrColorSpace: string;
  readonly preferredFramePacingHz: readonly number[];
  readonly protonLayer: string;
  readonly globalShortcuts: Readonly<Record<string, string>>;
}

export interface EditionConfig {
  readonly schemaVersion: number;
  readonly edition: string;
  readonly defaultDevice: HandheldDeviceId;
  readonly defaultTdpMode: TdpMode;
  readonly upstreamAdaptation: {
    readonly base: string;
    readonly sessionManager: string;
    readonly compatibilityLayer: string;
    readonly compositor: string;
    readonly studioRuntime: string;
  };
  readonly capabilities: readonly string[];
  readonly devices: Readonly<Record<HandheldDeviceId, HandheldDeviceProfile>>;
  readonly tdpPolicies: Readonly<Record<TdpMode, TdpPolicy>>;
  readonly studioBridge: StudioBridgeConfig;
}

export interface SessionConfigOptions {
  readonly width: number;
  readonly height: number;
  readonly refreshHz: number;
  readonly hdr?: boolean;
  readonly vrr?: boolean;
  readonly studio3d?: boolean;
}

export interface SessionConfig {
  readonly compositor: string;
  readonly sessionManager: string;
  readonly protonRuntime: string;
  readonly width: number;
  readonly height: number;
  readonly refreshHz: number;
  readonly frameBudgetMs: number;
  readonly hdr: boolean;
  readonly colorSpace: string;
  readonly vrr: boolean;
  readonly framePacingMode: 'standard' | 'high-refresh-120' | 'ultra-240';
  readonly studioBridgeActive: boolean;
  readonly gamescopeArgs: readonly string[];
  readonly env: Readonly<Record<string, string>>;
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const EDITION_CONFIG: EditionConfig = JSON.parse(
  readFileSync(join(root, 'edition.json'), 'utf8'),
) as EditionConfig;

const DEVICE_ALIASES: Readonly<Record<string, HandheldDeviceId>> = {
  'steam-deck': 'steamdeck',
  'steam_deck': 'steamdeck',
  deck: 'steamdeck',
  'rog-ally': 'ally',
  'rog_ally': 'ally',
  'ally-x': 'ally',
  legion: 'legion-go',
  'legion_go': 'legion-go',
  studio: 'studio-3d',
  'studio_3d': 'studio-3d',
  'osmium-studio': 'studio-3d',
};

const TDP_ALIASES: Readonly<Record<string, TdpMode>> = {
  'low-power': 'battery',
  powersave: 'battery',
  eco: 'battery',
  default: 'balanced',
  auto: 'balanced',
  gaming: 'performance',
  turbo: 'performance',
  studio: 'studio-boost',
  'studio-3d': 'studio-boost',
  max: 'studio-boost',
};

/**
 * Resolves a handheld or 3D Studio device profile by id or alias.
 * Defaults to `EDITION_CONFIG.defaultDevice` when omitted.
 */
export function getHandheldProfile(device?: string): HandheldDeviceProfile {
  if (!device || device.trim() === '') {
    return EDITION_CONFIG.devices[EDITION_CONFIG.defaultDevice];
  }

  const normalized = device.trim().toLowerCase();
  const resolvedId = (DEVICE_ALIASES[normalized] ?? normalized) as HandheldDeviceId;
  const profile = EDITION_CONFIG.devices[resolvedId];
  if (!profile) {
    const valid = Object.keys(EDITION_CONFIG.devices).join(', ');
    throw new RangeError(`Unknown handheld device "${device}". Expected one of: ${valid}`);
  }
  return profile;
}

/**
 * Builds a deterministic Compositor Osmium + gamescope-session configuration
 * for the requested display geometry, refresh rate, and HDR state.
 */
export function buildSessionConfig(options: SessionConfigOptions): SessionConfig {
  const { width, height, refreshHz, hdr = false, vrr = false, studio3d = false } = options;

  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
    throw new RangeError(`Invalid session dimensions: ${String(width)}x${String(height)}`);
  }
  if (!Number.isFinite(refreshHz) || refreshHz < 30 || refreshHz > 480) {
    throw new RangeError(`Invalid refresh rate: ${String(refreshHz)}Hz (expected 30-480Hz)`);
  }

  const roundedWidth = Math.round(width);
  const roundedHeight = Math.round(height);
  const roundedHz = Math.round(refreshHz);
  const frameBudgetMs = Number((1000 / roundedHz).toFixed(3));
  const framePacingMode =
    roundedHz >= 240 ? 'ultra-240' : roundedHz >= 120 ? 'high-refresh-120' : 'standard';

  const gamescopeArgs: string[] = [
    '-W',
    String(roundedWidth),
    '-H',
    String(roundedHeight),
    '-r',
    String(roundedHz),
    '--backend',
    'osmium',
    '--immediate-flips',
  ];

  if (hdr) {
    gamescopeArgs.push('--hdr-enabled', '--hdr-itm-enable');
  }
  if (vrr) {
    gamescopeArgs.push('--adaptive-sync');
  }
  if (studio3d) {
    gamescopeArgs.push('--expose-wayland', '--force-composition');
  }

  const env: Record<string, string> = {
    OSMIUM_COMPOSITOR: EDITION_CONFIG.upstreamAdaptation.compositor,
    OSMIUM_FRAME_PACING_HZ: String(roundedHz),
    OSMIUM_HDR_ENABLED: hdr ? '1' : '0',
    PROTON_RUNTIME: EDITION_CONFIG.upstreamAdaptation.compatibilityLayer,
    PROTON_ENABLE_WAYLAND: '1',
    PROTON_ENABLE_HDR: hdr ? '1' : '0',
    DXVK_HDR: hdr ? '1' : '0',
    ENABLE_HDR_WSI: hdr ? '1' : '0',
    OSMIUM_STUDIO_BRIDGE: studio3d ? '1' : '0',
  };

  return {
    compositor: EDITION_CONFIG.upstreamAdaptation.compositor,
    sessionManager: EDITION_CONFIG.upstreamAdaptation.sessionManager,
    protonRuntime: EDITION_CONFIG.upstreamAdaptation.compatibilityLayer,
    width: roundedWidth,
    height: roundedHeight,
    refreshHz: roundedHz,
    frameBudgetMs,
    hdr,
    colorSpace: hdr
      ? EDITION_CONFIG.studioBridge.hdrColorSpace
      : EDITION_CONFIG.studioBridge.sdrColorSpace,
    vrr,
    framePacingMode,
    studioBridgeActive: studio3d,
    gamescopeArgs,
    env,
  };
}

/**
 * Computes the TDP & sched_ext (`scx_lavd`) power policy for the requested mode.
 * Defaults to `EDITION_CONFIG.defaultTdpMode` when omitted.
 */
export function computeTdpPolicy(mode?: string): TdpPolicy {
  if (!mode || mode.trim() === '') {
    return EDITION_CONFIG.tdpPolicies[EDITION_CONFIG.defaultTdpMode];
  }

  const normalized = mode.trim().toLowerCase();
  const resolvedMode = (TDP_ALIASES[normalized] ?? normalized) as TdpMode;
  const policy = EDITION_CONFIG.tdpPolicies[resolvedMode];
  if (!policy) {
    const valid = Object.keys(EDITION_CONFIG.tdpPolicies).join(', ');
    throw new RangeError(`Unknown TDP mode "${mode}". Expected one of: ${valid}`);
  }
  return policy;
}

/**
 * Returns the `osmium-studio` 3D GPU surface-export bridge configuration,
 * optionally tailored to a target device profile.
 */
export function getStudioBridgeConfig(device?: string): StudioBridgeConfig & {
  readonly deviceId: HandheldDeviceId;
  readonly gpuSurfaceExport: boolean;
  readonly targetRefreshHz: number;
} {
  const profile = getHandheldProfile(device);
  return {
    ...EDITION_CONFIG.studioBridge,
    deviceId: profile.id,
    gpuSurfaceExport: profile.osCaps.includes('GPU_SURFACE_EXPORT'),
    targetRefreshHz: profile.display.refreshHz,
  };
}
