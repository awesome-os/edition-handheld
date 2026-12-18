import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildSessionConfig,
  computeTdpPolicy,
  EDITION_CONFIG,
  getHandheldProfile,
  getStudioBridgeConfig,
} from '../src/index.mts';
import {
  capabilityManifest,
  createHandheldEditionCapability,
} from '../src/capability.mts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('getHandheldProfile resolves steamdeck, ally, legion-go, and studio-3d profiles', () => {
  const steamdeck = getHandheldProfile('steamdeck');
  assert.equal(steamdeck.id, 'steamdeck');
  assert.equal(steamdeck.display.width, 1280);
  assert.equal(steamdeck.display.height, 800);
  assert.equal(steamdeck.display.hdr, true);
  assert.equal(steamdeck.protonRuntime, 'proton-cachyos');
  assert.equal(steamdeck.scheduler, 'scx_lavd');

  const ally = getHandheldProfile('ally');
  assert.equal(ally.id, 'ally');
  assert.equal(ally.display.refreshHz, 120);
  assert.equal(ally.display.vrr, true);

  const legionGo = getHandheldProfile('legion-go');
  assert.equal(legionGo.id, 'legion-go');
  assert.equal(legionGo.display.width, 2560);
  assert.equal(legionGo.display.height, 1600);
  assert.equal(legionGo.display.refreshHz, 144);

  const studio3d = getHandheldProfile('studio-3d');
  assert.equal(studio3d.id, 'studio-3d');
  assert.equal(studio3d.formFactor, 'workstation-3d');
  assert.equal(studio3d.display.refreshHz, 240);
  assert.equal(studio3d.studio3dEnabled, true);
  assert.equal(studio3d.session, 'osmium-studio-session');

  // Default fallback & alias resolution
  assert.equal(getHandheldProfile().id, 'steamdeck');
  assert.equal(getHandheldProfile('rog-ally').id, 'ally');
  assert.equal(getHandheldProfile('osmium-studio').id, 'studio-3d');

  assert.throws(() => getHandheldProfile('unknown-device'), RangeError);
});

test('buildSessionConfig configures Compositor Osmium HDR and 120/240Hz frame pacing', () => {
  const hdr240 = buildSessionConfig({
    width: 3840,
    height: 2160,
    refreshHz: 240,
    hdr: true,
    vrr: true,
    studio3d: true,
  });

  assert.equal(hdr240.compositor, 'osmium');
  assert.equal(hdr240.sessionManager, 'gamescope-session');
  assert.equal(hdr240.protonRuntime, 'proton-cachyos');
  assert.equal(hdr240.hdr, true);
  assert.equal(hdr240.colorSpace, 'BT2020_PQ');
  assert.equal(hdr240.framePacingMode, 'ultra-240');
  assert.equal(hdr240.frameBudgetMs, 4.167);
  assert.equal(hdr240.studioBridgeActive, true);
  assert.ok(hdr240.gamescopeArgs.includes('--hdr-enabled'));
  assert.ok(hdr240.gamescopeArgs.includes('--adaptive-sync'));
  assert.ok(hdr240.gamescopeArgs.includes('--expose-wayland'));
  assert.equal(hdr240.env.PROTON_ENABLE_HDR, '1');
  assert.equal(hdr240.env.OSMIUM_FRAME_PACING_HZ, '240');
  assert.equal(hdr240.env.OSMIUM_STUDIO_BRIDGE, '1');

  const sdr120 = buildSessionConfig({
    width: 1920,
    height: 1080,
    refreshHz: 120,
    hdr: false,
  });
  assert.equal(sdr120.hdr, false);
  assert.equal(sdr120.colorSpace, 'SRGB');
  assert.equal(sdr120.framePacingMode, 'high-refresh-120');
  assert.equal(sdr120.frameBudgetMs, 8.333);
  assert.ok(!sdr120.gamescopeArgs.includes('--hdr-enabled'));
  assert.equal(sdr120.env.OSMIUM_HDR_ENABLED, '0');

  assert.throws(
    () => buildSessionConfig({ width: 0, height: 800, refreshHz: 60, hdr: false }),
    RangeError,
  );
  assert.throws(
    () => buildSessionConfig({ width: 1280, height: 800, refreshHz: 10, hdr: false }),
    RangeError,
  );
});

test('computeTdpPolicy resolves battery, balanced, performance, and studio-boost modes', () => {
  const battery = computeTdpPolicy('battery');
  assert.equal(battery.mode, 'battery');
  assert.equal(battery.watts, 8);
  assert.equal(battery.cpuBoost, false);
  assert.equal(battery.epp, 'power');

  const balanced = computeTdpPolicy('balanced');
  assert.equal(balanced.mode, 'balanced');
  assert.equal(balanced.watts, 15);
  assert.equal(balanced.framePacingCapHz, 120);

  const performance = computeTdpPolicy('performance');
  assert.equal(performance.mode, 'performance');
  assert.equal(performance.watts, 25);
  assert.equal(performance.fastBoostWatts, 30);
  assert.equal(performance.framePacingCapHz, 240);

  const studioBoost = computeTdpPolicy('studio-boost');
  assert.equal(studioBoost.mode, 'studio-boost');
  assert.equal(studioBoost.watts, 125);
  assert.equal(studioBoost.scheduler, 'scx_lavd');

  // Default & alias checks
  assert.equal(computeTdpPolicy().mode, 'balanced');
  assert.equal(computeTdpPolicy('gaming').mode, 'performance');
  assert.equal(computeTdpPolicy('low-power').mode, 'battery');

  assert.throws(() => computeTdpPolicy('invalid-mode'), RangeError);
});

test('Native Capability facade, manifest.json, and prebuilt/manifest conform to SemVer-Triplet Algebra', () => {
  assert.equal(EDITION_CONFIG.upstreamAdaptation.base, 'CachyOS-Handheld');
  assert.equal(capabilityManifest.id, 'io.github.awesome-os.edition-handheld');
  assert.equal(capabilityManifest.license, 'Apache-2.0');
  assert.equal(capabilityManifest.isolation, 'section');
  assert.deepEqual(capabilityManifest.kinds, ['service']);
  assert.deepEqual(capabilityManifest.osCaps, [
    'OUTPUTS',
    'OUTPUT_HDR',
    'GPU_SURFACE_EXPORT',
    'GLOBAL_SHORTCUTS',
  ]);
  assert.deepEqual(capabilityManifest.provides, [
    'edition.profile',
    'edition.sessionConfig',
    'edition.tdpPolicy',
    'edition.studioBridge',
  ]);
  assert.match(
    String(capabilityManifest.version),
    /^0\.0\.0-t[a-f0-9]{8}\.[a-f0-9]{8}\.[a-f0-9]{8}\.0$/,
  );

  const cap = createHandheldEditionCapability();
  assert.equal(cap['edition.profile']('ally').id, 'ally');
  assert.equal(
    cap['edition.sessionConfig']({ width: 1280, height: 800, refreshHz: 90, hdr: true }).hdr,
    true,
  );
  assert.equal(cap['edition.tdpPolicy']('performance').watts, 25);

  const bridge = cap['edition.studioBridge']('studio-3d');
  assert.equal(bridge.runtime, 'osmium-studio');
  assert.equal(bridge.gpuSurfaceExport, true);
  assert.equal(bridge.targetRefreshHz, 240);
  assert.deepEqual(bridge, getStudioBridgeConfig('studio-3d'));

  const prebuiltText = readFileSync(join(root, 'prebuilt', 'manifest'), 'utf8');
  assert.match(prebuiltText, /^abi=[a-f0-9]{8}$/m);
  assert.match(prebuiltText, /^signature=[a-f0-9]{8}$/m);
  assert.match(prebuiltText, /^impl=[a-f0-9]{8}$/m);
});
