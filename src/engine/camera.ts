import { STAGE_HEIGHT, STAGE_WIDTH } from '../types/document';

export interface Camera {
  x: number; // stage-space offset X of viewport center or top-left in screen pixels
  y: number;
  zoom: number;
}

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4.0;

/**
 * Computes a camera transform that centers the 1920x1080 16:9 slide stage
 * cleanly inside the given viewport dimensions with optional padding.
 */
export function fitStageToViewport(
  viewportWidth: number,
  viewportHeight: number,
  padding = 24
): Camera {
  const availW = Math.max(100, viewportWidth - padding * 2);
  const availH = Math.max(100, viewportHeight - padding * 2);
  const zoom = Math.min(availW / STAGE_WIDTH, availH / STAGE_HEIGHT);
  const stagePixelW = STAGE_WIDTH * zoom;
  const stagePixelH = STAGE_HEIGHT * zoom;

  return {
    x: (viewportWidth - stagePixelW) / 2,
    y: (viewportHeight - stagePixelH) / 2,
    zoom,
  };
}

export function screenToStage(
  screenX: number,
  screenY: number,
  camera: Camera
): { x: number; y: number } {
  return {
    x: (screenX - camera.x) / camera.zoom,
    y: (screenY - camera.y) / camera.zoom,
  };
}

export function stageToScreen(
  stageX: number,
  stageY: number,
  camera: Camera
): { x: number; y: number } {
  return {
    x: stageX * camera.zoom + camera.x,
    y: stageY * camera.zoom + camera.y,
  };
}

export function zoomAtScreenPoint(
  camera: Camera,
  screenX: number,
  screenY: number,
  factor: number
): Camera {
  const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom * factor));
  const stagePt = screenToStage(screenX, screenY, camera);
  return {
    zoom: nextZoom,
    x: screenX - stagePt.x * nextZoom,
    y: screenY - stagePt.y * nextZoom,
  };
}
