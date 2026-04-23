/**
 * Bridge protocol between a Cesium host (parent app) and an iframe guest (child app).
 *
 * Design:
 *  - Single `BRIDGE_CHANNEL` envelope with a discriminated `kind`.
 *  - Request / response with correlation IDs → promise-friendly on the child.
 *  - Events (`kind: 'event'`) flow parent → child when the child has an
 *    **active subscription** to a topic AND the subscription capability is in policy.
 *  - Capability-based permissions: every action is a named capability
 *    (e.g. `cesium.polygons.add`). The host has a policy allowlist; requests
 *    for capabilities outside the policy fail with `CAPABILITY_DENIED`.
 *
 * Versioning:
 *  - `PROTOCOL_VERSION` uses semver-ish MAJOR.MINOR.PATCH.
 *  - Breaking changes to envelope / capability names / payloads ⇒ bump MAJOR.
 *  - Adding new capabilities (safe, optional) ⇒ bump MINOR.
 *  - Bug fixes ⇒ bump PATCH.
 */

export const PROTOCOL_VERSION = '1.1.0';
export const BRIDGE_CHANNEL = 'poc.bridge';

// ---------------------------------------------------------------------------
// Common payload primitives
// ---------------------------------------------------------------------------

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** `[longitude, latitude, height?]` — matches GeoJSON/Cesium conventions. */
export type LngLatAlt = [number, number, number?];

/** Axis-aligned geographic bounding box. */
export interface ViewportBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface CameraState extends LatLng {
  /** Height above ellipsoid in meters. */
  height: number;
  /** Radians. */
  heading?: number;
  /** Radians. */
  pitch?: number;
  /** Radians. */
  roll?: number;
}

/** Optional free-form metadata that rides along with entities. Host may
 *  choose to redact or strip this (e.g. to avoid leaking PII to tooltips). */
export type EntityMetadata = Record<string, unknown>;

// ---------------------------------------------------------------------------
// Capability-specific payloads
// ---------------------------------------------------------------------------

export interface FlyToPayload extends LatLng {
  /** Target camera height above ellipsoid. Default: pick from `distance`. */
  height?: number;
  /** Camera distance from target (meters). Default: 2000. */
  distance?: number;
  /** Animation duration (seconds). Default: 2. */
  duration?: number;
  /** Radians. Optional. */
  heading?: number;
  /** Radians. Optional. */
  pitch?: number;
}

export interface SetViewPayload extends LatLng {
  height: number;
  heading?: number;
  pitch?: number;
  roll?: number;
}

export interface ZoomPayload {
  /** Zoom step in meters. Default: 1000. */
  amount?: number;
}

// --- pins
export interface AddPinPayload extends LatLng {
  id: string;
  height?: number;
  color?: string;
  label?: string;
  metadata?: EntityMetadata;
}

export interface RemoveByIdPayload {
  id: string;
}

// --- polygons
export interface AddPolygonPayload {
  id: string;
  /** Outer ring, [lng, lat, height?]. */
  positions: LngLatAlt[];
  /** Optional holes, each a closed ring of [lng, lat, height?]. */
  holes?: LngLatAlt[][];
  /** Ground height (meters). */
  height?: number;
  /** Extruded top height (meters) — makes a 3D box. */
  extrudedHeight?: number;
  /** Fill color. */
  color?: string;
  outlineColor?: string;
  outlineWidth?: number;
  name?: string;
  metadata?: EntityMetadata;
}

// --- polylines
export interface AddPolylinePayload {
  id: string;
  positions: LngLatAlt[];
  color?: string;
  /** Line width in pixels. Default: 2. */
  width?: number;
  /** Clamp to terrain. Default: true. */
  clampToGround?: boolean;
  metadata?: EntityMetadata;
}

// --- circles (= ground-clamped ellipse with equal axes + outline ring)
export interface AddCirclePayload extends LatLng {
  id: string;
  radiusMeters: number;
  color?: string;
  outlineColor?: string;
  outlineWidth?: number;
  metadata?: EntityMetadata;
}

export interface UpdateCircleRadiusPayload {
  id: string;
  radiusMeters: number;
}

// --- picking
export interface PickAtScreenPayload {
  screenX: number;
  screenY: number;
}

export interface PickCoordinateResult extends LatLng {
  height?: number;
}

export interface PickEntityResult {
  entityId: string | null;
  metadata?: EntityMetadata;
}

// --- scene
export interface SetTimePayload {
  /** ISO-8601 string. */
  iso: string;
}

// --- layers (3D tiles + imagery — typically sensitive)
export interface LoadTilesetPayload {
  /** A tileset id to remove later. */
  id: string;
  /** Tileset URL. */
  url: string;
  /** Optional Cesium Ion asset id (number). */
  ionAssetId?: number;
}

export interface SetImageryPayload {
  /** URL template for an imagery provider, e.g. OSM-style `https://.../tiles/{z}/{x}/{y}.png`. */
  urlTemplate: string;
  /** Display label used in the attribution line. */
  attribution?: string;
}

// --- interactive drawing (state machine — host owns the UX)
export interface StartRectangleDrawPayload {
  /** Color of the preview rectangle. */
  color?: string;
}
export interface StartPolygonDrawPayload {
  color?: string;
  minPoints?: number;
}
export interface StartRadiusDrawPayload {
  /** Initial preview radius in meters. Default: 500. */
  radiusMeters?: number;
  color?: string;
}

/** Result of an interactive draw. The child does not receive this as the
 *  request-response result — instead it subscribes to `cesium.events.drawComplete`.
 *  The sync capability result is just `{ ok: true }` meaning the UI mode was
 *  entered, not that drawing finished. */
export interface DrawCompleteEvent {
  kind: 'rectangle' | 'polygon' | 'radius';
  rectangle?: { ne: LatLng; sw: LatLng };
  polygon?: { positions: LatLng[] };
  radius?: { center: LatLng; radiusMeters: number };
}

export interface GlobeClickEvent extends LatLng {
  height?: number;
  screenX?: number;
  screenY?: number;
  entityId?: string;
  entityMetadata?: EntityMetadata;
}

export interface CameraMoveEndEvent {
  state: CameraState;
  bounds: ViewportBounds;
}

// ---------------------------------------------------------------------------
// Capability catalog
// ---------------------------------------------------------------------------

export const CESIUM_CAPABILITIES = [
  // camera
  'cesium.camera.flyTo',
  'cesium.camera.zoomIn',
  'cesium.camera.zoomOut',
  'cesium.camera.reset',
  'cesium.camera.setView',
  'cesium.camera.getState',

  // pins
  'cesium.pins.add',
  'cesium.pins.remove',
  'cesium.pins.clear',

  // polygons
  'cesium.polygons.add',
  'cesium.polygons.remove',
  'cesium.polygons.clear',

  // polylines
  'cesium.polylines.add',
  'cesium.polylines.remove',
  'cesium.polylines.clear',

  // circles (ellipse + outline ring)
  'cesium.circles.add',
  'cesium.circles.remove',
  'cesium.circles.clear',
  'cesium.circles.updateRadius',

  // picking
  'cesium.picking.pickCoordinate',
  'cesium.picking.pickEntity',

  // scene
  'cesium.scene.requestRender',
  'cesium.scene.setTime',
  'cesium.scene.getViewportBounds',

  // layers (sensitive — network / supply chain)
  'cesium.layers.tiles3d.load',
  'cesium.layers.tiles3d.unload',
  'cesium.layers.imagery.setBase',

  // interactive drawing
  'cesium.drawing.startRectangle',
  'cesium.drawing.startPolygon',
  'cesium.drawing.startRadius',
  'cesium.drawing.cancel',

  // event subscriptions
  'cesium.events.globeClick.subscribe',
  'cesium.events.globeClick.unsubscribe',
  'cesium.events.cameraMoveEnd.subscribe',
  'cesium.events.cameraMoveEnd.unsubscribe',
  'cesium.events.drawComplete.subscribe',
  'cesium.events.drawComplete.unsubscribe',
] as const;

export type CesiumCapability = (typeof CESIUM_CAPABILITIES)[number];

export interface CapabilityDescriptor {
  name: CesiumCapability;
  title: string;
  description: string;
  group:
    | 'camera'
    | 'pins'
    | 'polygons'
    | 'polylines'
    | 'circles'
    | 'picking'
    | 'scene'
    | 'layers'
    | 'drawing'
    | 'events';
  /** Whether this capability is considered safe-by-default for a typical guest. */
  safe: boolean;
  /** Whether this capability emits events back to the child (subscription). */
  isSubscription?: boolean;
}

export const CAPABILITY_CATALOG: Record<CesiumCapability, CapabilityDescriptor> = {
  // --- camera
  'cesium.camera.flyTo': {
    name: 'cesium.camera.flyTo',
    title: 'Fly camera to coordinate',
    description: 'Animate the camera to a lat/lng with optional heading/pitch/distance.',
    group: 'camera',
    safe: true,
  },
  'cesium.camera.zoomIn': {
    name: 'cesium.camera.zoomIn',
    title: 'Zoom in',
    description: 'Move the camera closer to its current target.',
    group: 'camera',
    safe: true,
  },
  'cesium.camera.zoomOut': {
    name: 'cesium.camera.zoomOut',
    title: 'Zoom out',
    description: 'Move the camera away from its current target.',
    group: 'camera',
    safe: true,
  },
  'cesium.camera.reset': {
    name: 'cesium.camera.reset',
    title: 'Reset camera',
    description: 'Reset the camera to the host-defined home view.',
    group: 'camera',
    safe: true,
  },
  'cesium.camera.setView': {
    name: 'cesium.camera.setView',
    title: 'Set view (low level)',
    description: 'Low-level setView with exact lat/lng/height/heading/pitch/roll.',
    group: 'camera',
    safe: false,
  },
  'cesium.camera.getState': {
    name: 'cesium.camera.getState',
    title: 'Read camera state',
    description: 'Read current camera position + orientation. May leak exact user view.',
    group: 'camera',
    safe: false,
  },

  // --- pins
  'cesium.pins.add': {
    name: 'cesium.pins.add',
    title: 'Add pin',
    description: 'Render a billboard pin at a coordinate.',
    group: 'pins',
    safe: true,
  },
  'cesium.pins.remove': {
    name: 'cesium.pins.remove',
    title: 'Remove pin',
    description: 'Remove a single pin by id.',
    group: 'pins',
    safe: true,
  },
  'cesium.pins.clear': {
    name: 'cesium.pins.clear',
    title: 'Clear all pins',
    description: 'Destroy every pin currently rendered. Potentially destructive.',
    group: 'pins',
    safe: false,
  },

  // --- polygons
  'cesium.polygons.add': {
    name: 'cesium.polygons.add',
    title: 'Add polygon',
    description: 'Render a polygon (optionally extruded) from a ring of [lng,lat] points.',
    group: 'polygons',
    safe: true,
  },
  'cesium.polygons.remove': {
    name: 'cesium.polygons.remove',
    title: 'Remove polygon',
    description: 'Remove a polygon by id.',
    group: 'polygons',
    safe: true,
  },
  'cesium.polygons.clear': {
    name: 'cesium.polygons.clear',
    title: 'Clear all polygons',
    description: 'Destroy every polygon entity rendered by the bridge.',
    group: 'polygons',
    safe: false,
  },

  // --- polylines
  'cesium.polylines.add': {
    name: 'cesium.polylines.add',
    title: 'Add polyline',
    description: 'Render a polyline from [lng,lat] points, optionally clamped to ground.',
    group: 'polylines',
    safe: true,
  },
  'cesium.polylines.remove': {
    name: 'cesium.polylines.remove',
    title: 'Remove polyline',
    description: 'Remove a polyline by id.',
    group: 'polylines',
    safe: true,
  },
  'cesium.polylines.clear': {
    name: 'cesium.polylines.clear',
    title: 'Clear all polylines',
    description: 'Destroy every polyline entity rendered by the bridge.',
    group: 'polylines',
    safe: false,
  },

  // --- circles
  'cesium.circles.add': {
    name: 'cesium.circles.add',
    title: 'Add circle',
    description: 'Render a filled circle + outline ring at a lat/lng.',
    group: 'circles',
    safe: true,
  },
  'cesium.circles.remove': {
    name: 'cesium.circles.remove',
    title: 'Remove circle',
    description: 'Remove a circle by id (also removes its outline).',
    group: 'circles',
    safe: true,
  },
  'cesium.circles.clear': {
    name: 'cesium.circles.clear',
    title: 'Clear all circles',
    description: 'Destroy every circle rendered by the bridge.',
    group: 'circles',
    safe: false,
  },
  'cesium.circles.updateRadius': {
    name: 'cesium.circles.updateRadius',
    title: 'Update circle radius',
    description: 'Change the radius of an existing circle (and its outline).',
    group: 'circles',
    safe: true,
  },

  // --- picking
  'cesium.picking.pickCoordinate': {
    name: 'cesium.picking.pickCoordinate',
    title: 'Screen → world coordinate',
    description: 'Resolve a screen pixel (x,y) to a lat/lng on the globe.',
    group: 'picking',
    safe: true,
  },
  'cesium.picking.pickEntity': {
    name: 'cesium.picking.pickEntity',
    title: 'Screen → entity id',
    description: 'Return the id + metadata of the entity under a screen pixel.',
    group: 'picking',
    safe: true,
  },

  // --- scene
  'cesium.scene.requestRender': {
    name: 'cesium.scene.requestRender',
    title: 'Request render',
    description: 'Force a render frame (useful after bulk updates).',
    group: 'scene',
    safe: true,
  },
  'cesium.scene.setTime': {
    name: 'cesium.scene.setTime',
    title: 'Set scene time',
    description: 'Change the Cesium scene clock (affects time-dynamic data).',
    group: 'scene',
    safe: false,
  },
  'cesium.scene.getViewportBounds': {
    name: 'cesium.scene.getViewportBounds',
    title: 'Read viewport bounds',
    description: 'Return the current viewport as a geographic bounding box.',
    group: 'scene',
    safe: true,
  },

  // --- layers
  'cesium.layers.tiles3d.load': {
    name: 'cesium.layers.tiles3d.load',
    title: 'Load 3D tileset',
    description: 'Load an external Cesium3DTileset by URL or Ion asset id. Network/cost risk.',
    group: 'layers',
    safe: false,
  },
  'cesium.layers.tiles3d.unload': {
    name: 'cesium.layers.tiles3d.unload',
    title: 'Unload 3D tileset',
    description: 'Remove a previously loaded tileset by id.',
    group: 'layers',
    safe: false,
  },
  'cesium.layers.imagery.setBase': {
    name: 'cesium.layers.imagery.setBase',
    title: 'Set base imagery',
    description: 'Replace the base imagery provider. Supply-chain + attribution risk.',
    group: 'layers',
    safe: false,
  },

  // --- drawing
  'cesium.drawing.startRectangle': {
    name: 'cesium.drawing.startRectangle',
    title: 'Start rectangle draw',
    description: 'Enter interactive rectangle-drawing mode.',
    group: 'drawing',
    safe: true,
  },
  'cesium.drawing.startPolygon': {
    name: 'cesium.drawing.startPolygon',
    title: 'Start polygon draw',
    description: 'Enter interactive polygon-drawing mode.',
    group: 'drawing',
    safe: true,
  },
  'cesium.drawing.startRadius': {
    name: 'cesium.drawing.startRadius',
    title: 'Start radius draw',
    description: 'Enter interactive radius picker.',
    group: 'drawing',
    safe: true,
  },
  'cesium.drawing.cancel': {
    name: 'cesium.drawing.cancel',
    title: 'Cancel drawing',
    description: 'Abort the current drawing mode, if any.',
    group: 'drawing',
    safe: true,
  },

  // --- events (subscriptions)
  'cesium.events.globeClick.subscribe': {
    name: 'cesium.events.globeClick.subscribe',
    title: 'Subscribe: globe click',
    description: 'Receive an event every time the user clicks the globe.',
    group: 'events',
    safe: true,
    isSubscription: true,
  },
  'cesium.events.globeClick.unsubscribe': {
    name: 'cesium.events.globeClick.unsubscribe',
    title: 'Unsubscribe: globe click',
    description: 'Stop receiving globe-click events.',
    group: 'events',
    safe: true,
  },
  'cesium.events.cameraMoveEnd.subscribe': {
    name: 'cesium.events.cameraMoveEnd.subscribe',
    title: 'Subscribe: camera moveEnd',
    description: 'Receive an event whenever the camera finishes moving.',
    group: 'events',
    safe: true,
    isSubscription: true,
  },
  'cesium.events.cameraMoveEnd.unsubscribe': {
    name: 'cesium.events.cameraMoveEnd.unsubscribe',
    title: 'Unsubscribe: camera moveEnd',
    description: 'Stop receiving camera-moveEnd events.',
    group: 'events',
    safe: true,
  },
  'cesium.events.drawComplete.subscribe': {
    name: 'cesium.events.drawComplete.subscribe',
    title: 'Subscribe: draw complete',
    description: 'Receive an event when an interactive drawing finishes.',
    group: 'events',
    safe: true,
    isSubscription: true,
  },
  'cesium.events.drawComplete.unsubscribe': {
    name: 'cesium.events.drawComplete.unsubscribe',
    title: 'Unsubscribe: draw complete',
    description: 'Stop receiving draw-complete events.',
    group: 'events',
    safe: true,
  },
};

// ---------------------------------------------------------------------------
// I/O map — payload + result per capability
// ---------------------------------------------------------------------------

type Empty = Record<string, never>;
type Ok = { ok: true };

export interface CapabilityIO {
  // camera
  'cesium.camera.flyTo': { payload: FlyToPayload; result: Ok };
  'cesium.camera.zoomIn': { payload: ZoomPayload; result: Ok };
  'cesium.camera.zoomOut': { payload: ZoomPayload; result: Ok };
  'cesium.camera.reset': { payload: Empty; result: Ok };
  'cesium.camera.setView': { payload: SetViewPayload; result: Ok };
  'cesium.camera.getState': { payload: Empty; result: CameraState };

  // pins
  'cesium.pins.add': { payload: AddPinPayload; result: Ok & { id: string } };
  'cesium.pins.remove': { payload: RemoveByIdPayload; result: Ok & { removed: boolean } };
  'cesium.pins.clear': { payload: Empty; result: Ok & { cleared: number } };

  // polygons
  'cesium.polygons.add': { payload: AddPolygonPayload; result: Ok & { id: string } };
  'cesium.polygons.remove': { payload: RemoveByIdPayload; result: Ok & { removed: boolean } };
  'cesium.polygons.clear': { payload: Empty; result: Ok & { cleared: number } };

  // polylines
  'cesium.polylines.add': { payload: AddPolylinePayload; result: Ok & { id: string } };
  'cesium.polylines.remove': { payload: RemoveByIdPayload; result: Ok & { removed: boolean } };
  'cesium.polylines.clear': { payload: Empty; result: Ok & { cleared: number } };

  // circles
  'cesium.circles.add': { payload: AddCirclePayload; result: Ok & { id: string } };
  'cesium.circles.remove': { payload: RemoveByIdPayload; result: Ok & { removed: boolean } };
  'cesium.circles.clear': { payload: Empty; result: Ok & { cleared: number } };
  'cesium.circles.updateRadius': { payload: UpdateCircleRadiusPayload; result: Ok };

  // picking
  'cesium.picking.pickCoordinate': { payload: PickAtScreenPayload; result: PickCoordinateResult | null };
  'cesium.picking.pickEntity': { payload: PickAtScreenPayload; result: PickEntityResult };

  // scene
  'cesium.scene.requestRender': { payload: Empty; result: Ok };
  'cesium.scene.setTime': { payload: SetTimePayload; result: Ok & { iso: string } };
  'cesium.scene.getViewportBounds': { payload: Empty; result: ViewportBounds };

  // layers
  'cesium.layers.tiles3d.load': { payload: LoadTilesetPayload; result: Ok & { id: string } };
  'cesium.layers.tiles3d.unload': { payload: RemoveByIdPayload; result: Ok & { removed: boolean } };
  'cesium.layers.imagery.setBase': { payload: SetImageryPayload; result: Ok };

  // drawing
  'cesium.drawing.startRectangle': { payload: StartRectangleDrawPayload; result: Ok };
  'cesium.drawing.startPolygon': { payload: StartPolygonDrawPayload; result: Ok };
  'cesium.drawing.startRadius': { payload: StartRadiusDrawPayload; result: Ok };
  'cesium.drawing.cancel': { payload: Empty; result: Ok };

  // event subscriptions
  'cesium.events.globeClick.subscribe': { payload: Empty; result: Ok };
  'cesium.events.globeClick.unsubscribe': { payload: Empty; result: Ok };
  'cesium.events.cameraMoveEnd.subscribe': { payload: Empty; result: Ok };
  'cesium.events.cameraMoveEnd.unsubscribe': { payload: Empty; result: Ok };
  'cesium.events.drawComplete.subscribe': { payload: Empty; result: Ok };
  'cesium.events.drawComplete.unsubscribe': { payload: Empty; result: Ok };
}

export type CapabilityPayload<C extends CesiumCapability> = CapabilityIO[C]['payload'];
export type CapabilityResult<C extends CesiumCapability> = CapabilityIO[C]['result'];

// ---------------------------------------------------------------------------
// Event topics
// ---------------------------------------------------------------------------

/**
 * Topic → payload map for events the host may emit to the child (kind: 'event').
 * A child only receives a topic after it has successfully called the matching
 * `*.subscribe` capability.
 */
export interface EventTopicIO {
  'cesium.events.globeClick': GlobeClickEvent;
  'cesium.events.cameraMoveEnd': CameraMoveEndEvent;
  'cesium.events.drawComplete': DrawCompleteEvent;
}
export type EventTopic = keyof EventTopicIO;
export type EventPayload<T extends EventTopic> = EventTopicIO[T];

export const EVENT_TOPICS: readonly EventTopic[] = [
  'cesium.events.globeClick',
  'cesium.events.cameraMoveEnd',
  'cesium.events.drawComplete',
] as const;

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

export const BridgeErrorCode = {
  UNKNOWN_CAPABILITY: 'UNKNOWN_CAPABILITY',
  CAPABILITY_DENIED: 'CAPABILITY_DENIED',
  HANDLER_MISSING: 'HANDLER_MISSING',
  INVALID_PAYLOAD: 'INVALID_PAYLOAD',
  HANDLER_FAILED: 'HANDLER_FAILED',
  NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
  TIMEOUT: 'TIMEOUT',
} as const;
export type BridgeErrorCode = (typeof BridgeErrorCode)[keyof typeof BridgeErrorCode];

export interface BridgeErrorBody {
  code: BridgeErrorCode;
  message: string;
}

// ---------------------------------------------------------------------------
// Envelope
// ---------------------------------------------------------------------------

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export interface BridgeHelloMessage {
  channel: typeof BRIDGE_CHANNEL;
  kind: 'hello';
  protocolVersion: string;
  session: {
    accessToken: string;
    user: SessionUser;
    authServerUrl: string;
  };
  capabilities: CesiumCapability[];
}

export interface BridgeReadyMessage {
  channel: typeof BRIDGE_CHANNEL;
  kind: 'ready';
  protocolVersion: string;
}

export interface BridgeAuthUpdateMessage {
  channel: typeof BRIDGE_CHANNEL;
  kind: 'auth-update';
  accessToken: string;
}

export interface BridgePolicyUpdateMessage {
  channel: typeof BRIDGE_CHANNEL;
  kind: 'policy-update';
  capabilities: CesiumCapability[];
}

export interface BridgeRequestMessage<C extends CesiumCapability = CesiumCapability> {
  channel: typeof BRIDGE_CHANNEL;
  kind: 'request';
  id: string;
  capability: C;
  payload: CapabilityPayload<C>;
}

export interface BridgeResponseMessage<C extends CesiumCapability = CesiumCapability> {
  channel: typeof BRIDGE_CHANNEL;
  kind: 'response';
  id: string;
  capability: C;
  ok: boolean;
  result?: CapabilityResult<C>;
  error?: BridgeErrorBody;
}

/** Parent → child event broadcast. Only sent for topics the child is subscribed to. */
export interface BridgeEventMessage<T extends EventTopic = EventTopic> {
  channel: typeof BRIDGE_CHANNEL;
  kind: 'event';
  topic: T;
  payload: EventPayload<T>;
}

export type ParentToChildMessage =
  | BridgeHelloMessage
  | BridgeAuthUpdateMessage
  | BridgePolicyUpdateMessage
  | BridgeResponseMessage
  | BridgeEventMessage;

export type ChildToParentMessage = BridgeReadyMessage | BridgeRequestMessage;

export type BridgeMessage = ParentToChildMessage | ChildToParentMessage;

export function isBridgeMessage(value: unknown): value is BridgeMessage {
  if (!value || typeof value !== 'object') return false;
  const msg = value as { channel?: unknown; kind?: unknown };
  return msg.channel === BRIDGE_CHANNEL && typeof msg.kind === 'string';
}
