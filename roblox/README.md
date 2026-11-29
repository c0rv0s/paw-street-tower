# Paw Street Tower — Roblox Edition

A full multiplayer Roblox port of **Paw Street Tower** with up to **6 player-owned 20-floor skyscrapers around Paw Park**, a **shared live commodity market**, **60 FPS client-rendered working & courier cats**, **walkable Twin Glass Elevators**, **Quant (T1) & Oracle (T2) AI Autopilot**, and **DataStore cloud saves**.

## Quick Start (Zero Extra Tools Needed!)

1. Install **Roblox Studio** (free at https://create.roblox.com/).
2. Double-click **`PawStreetTower.rbxlx`** in this folder (or open it via `File → Open from File...` in Roblox Studio).
3. Press **Play (F5)**!
4. Click **`LOT 01 (+ BUILD)`** to place your first Ore Loading Dock—or hit **`⚡ QUICK START`** in the top bar to launch the starter Alloy pipeline immediately.
5. Press **`Tab`** (or click **`🎥 ISO VIEW` / `🚶 WALK MODE`**) anytime to switch between classic **Isometric Tycoon Camera** and **Walkable Roblox Avatar Mode** so you can explore your floors, ride the Twin Glass Elevators, and visit friends across Paw Park!

## Enabling Cloud Saves, Monetization & Publishing
- In Roblox Studio, go to **Game Settings → Security → Enable Studio Access to API Services** to test `DataStoreService` cloud saves locally (works safely without it too—gracefully starts fresh in Studio).
- Click **File → Publish to Roblox...** to make it live for multiplayer servers (recommended Max Players: `6`).
- **Activating Gamepasses & Developer Products (2 minutes):**
  1. Open your published experience on https://create.roblox.com/ → **Monetization**.
  2. Create the 4 **Passes** (`2x Profit Boost`, `Turbo Couriers`, `VIP CEO Club`, `Golden Cat Staff`) and 4 **Developer Products** (`Server Bull Market (2m)`, `+$2,500 Cash Pack`, `+$15,000 Tycoon Vault`, `+$75,000 Megacorp Grant`).
  3. Paste each numeric ID into `src/shared/MonetizationConfig.luau` (replacing `id = 0`).
  4. Run `node roblox/build-rbxlx.mjs`, re-open `PawStreetTower.rbxlx` in Studio, and **Publish to Roblox to...** your experience!
  - *Tip:* While `id = 0` inside Roblox Studio, clicking Buy in the `🛒 SHOP` modal runs **Studio Test Mode** so you can preview every perk & Server Bull Market immediately.
- Ready-to-upload **Roblox Icon (`512×512`)** and **Thumbnail (`1920×1080`)** PNGs are in `assets/`.

## Editing & Rebuilding `.rbxlx` (or Using Rojo)
- Source files live in:
  - `src/shared/` — `Catalog.luau`, `Market.luau`, `Layout.luau`, `MonetizationConfig.luau`, `SimEngine.luau`
  - `src/server/` — `Main.server.luau`, `WorldBuilder.luau`, `TowerPhysicalBuilder.luau`, `DataService.luau`, `MonetizationService.luau`
  - `src/client/` — `ClientState.luau`, `CatAnimator.client.luau`, `CameraController.client.luau`, `HudController.client.luau`
- Rebuild `PawStreetTower.rbxlx` after any edit:
  ```bash
  node roblox/build-rbxlx.mjs
  ```
- Or sync live with **Rojo**:
  ```bash
  cd roblox && rojo serve
  ```
