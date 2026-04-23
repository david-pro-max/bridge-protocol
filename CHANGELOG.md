# Changelog

All notable changes to `@pro-max-max/bridge-protocol` are documented here.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning: [Semantic Versioning](https://semver.org/).

---

## [1.1.0] — 2026-04-23

### Added

- **Event subscription model** — new `kind: 'event'` message envelope.  
  Guests can subscribe to globe events via the `*.subscribe` / `*.unsubscribe` capabilities.
- New event topics: `cesium.events.globeClick`, `cesium.events.cameraMoveEnd`, `cesium.events.drawComplete`.
- New capabilities (23 new total):
  - `cesium.camera.setView`, `cesium.camera.getState`
  - `cesium.polygons.add / remove / clear`
  - `cesium.polylines.add / remove / clear`
  - `cesium.circles.add / remove / clear / updateRadius`
  - `cesium.picking.pickCoordinate`, `cesium.picking.pickEntity`
  - `cesium.scene.requestRender`, `cesium.scene.getViewportBounds`
  - `cesium.layers.tiles3d.load / unload`, `cesium.layers.imagery.setBase`
  - `cesium.drawing.startRectangle / startPolygon / startRadius / cancel`
  - All 6 `cesium.events.*.subscribe / unsubscribe` capabilities
- New shared types: `LngLatAlt`, `ViewportBounds`, `CameraState`, `AddPolygonPayload` (with `holes`, `extrudedHeight`), `AddPolylinePayload`, `AddCirclePayload`, `UpdateCircleRadiusPayload`, `PickAtScreenPayload`, `PickCoordinateResult`, `PickEntityResult`, `LoadTilesetPayload`, `SetImageryPayload`, `StartRectangleDrawPayload`, `StartPolygonDrawPayload`, `StartRadiusDrawPayload`, `DrawCompleteEvent`, `GlobeClickEvent`, `CameraMoveEndEvent`, `EventTopicIO`, `EventTopic`, `EventPayload<T>`.
- `EVENT_TOPICS` constant array.
- `CAPABILITY_CATALOG` entries for all new capabilities.
- Full `CAPABILITY_CATALOG` documentation in `README.md`.

### Changed

- `PROTOCOL_VERSION` bumped from `1.0.0` → `1.1.0`.
- `CAPABILITY_CATALOG` descriptor now includes `isSubscription?: boolean`.
- `BridgeHelloMessage` — no breaking changes; payload fields unchanged.

---

## [1.0.0] — 2026-04-22

### Initial release

Capabilities (8):

- `cesium.camera.flyTo`
- `cesium.camera.zoomIn`
- `cesium.camera.zoomOut`
- `cesium.camera.reset`
- `cesium.pins.add`
- `cesium.pins.remove`
- `cesium.pins.clear`
- `cesium.scene.setTime`

Message kinds: `hello`, `ready`, `auth-update`, `policy-update`, `request`, `response`.

Types: `FlyToPayload`, `ZoomPayload`, `AddPinPayload`, `RemoveByIdPayload`, `SetTimePayload`, `CapabilityIO`, `BridgeErrorCode`, `BridgeErrorBody`, `SessionUser`, `BridgeMessage` union + all envelope interfaces.
