# awesome-os/edition-handheld

**Awesome-OS Handheld, Gaming & 3D Studio Edition Native Capability** (`io.github.awesome-os.edition-handheld`) adapting CachyOS `CachyOS-Handheld`, `gamescope-session`, and `proton-cachyos` for Compositor Osmium HDR, 120/240Hz frame pacing, and `osmium-studio` 3D GPU-accelerated workflows.

## Device Profiles

| Device ID | Hardware / Target | Native Display | TDP Envelope |
| --- | --- | --- | --- |
| `steamdeck` | Valve Steam Deck (OLED / LCD) | 1280x800 @ 90Hz HDR | 3W - 15W |
| `ally` | ASUS ROG Ally / Ally X | 1920x1080 @ 120Hz VRR HDR | 7W - 30W |
| `legion-go` | Lenovo Legion Go | 2560x1600 @ 144Hz HDR | 8W - 30W |
| `studio-3d` | Awesome-OS 3D Studio GPU Workstation | 3840x2160 @ 240Hz VRR HDR | 35W - 150W |

## Capability Interface

- `edition.profile`: Resolves a handheld or 3D Studio device profile (`steamdeck`, `ally`, `legion-go`, `studio-3d`).
- `edition.sessionConfig`: Generates a deterministic Compositor Osmium + `gamescope-session` + `proton-cachyos` configuration with HDR and 120/240Hz frame pacing.
- `edition.tdpPolicy`: Computes TDP wattage, GPU clock, EPP, and `scx_lavd` scheduler flags (`battery`, `balanced`, `performance`, `studio-boost`).
- `edition.studioBridge`: Exposes the `osmium-studio` 3D `GPU_SURFACE_EXPORT` (DMA-BUF explicit sync) and global shortcut configuration.

## Build & Test

Zero external npm dependencies, native Node.js `.mts` TypeScript (`erasableSyntaxOnly`):

```bash
npm run build:prebuilt
npm test
```

## License

Apache-2.0 — Copyright 2027 AwesomeOs contributors.
