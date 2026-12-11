import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrayGridElement,
  ArrowElement,
  CanvasElement,
  createId,
  ImageElement,
  ShapeElement,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  StrokeElement,
  TextElement,
} from '../types/document';
import { useDeckStore } from '../store/useDeckStore';
import {
  Camera,
  fitStageToViewport,
  screenToStage,
  zoomAtScreenPoint,
} from '../engine/camera';
import {
  computeCurvedControlPoint,
  hitTestElement,
  translateElement,
} from '../engine/geometry';
import { drawLaserTrail, LaserPoint, pruneLaserPoints } from '../engine/laser';
import { preloadAssetImage, renderSlideToContext } from '../engine/renderer';
import { TextEditorOverlay } from './TextEditorOverlay';
import { ArrayEditorModal } from './ArrayEditorModal';

interface StageViewportProps {
  onImportPdfFile?: (file: File) => void;
  resetCameraSignal: number;
}

export const StageViewport: React.FC<StageViewportProps> = ({
  onImportPdfFile,
  resetCameraSignal,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const doc = useDeckStore((s) => s.doc);
  const activeSlideIndex = useDeckStore((s) => s.activeSlideIndex);
  const tool = useDeckStore((s) => s.tool);
  const color = useDeckStore((s) => s.color);
  const strokeSize = useDeckStore((s) => s.strokeSize);
  const activeLayer = useDeckStore((s) => s.activeLayer);
  const selectedElementId = useDeckStore((s) => s.selectedElementId);
  const editingTextId = useDeckStore((s) => s.editingTextId);
  const zenMode = useDeckStore((s) => s.zenMode);
  const showSlidePanel = useDeckStore((s) => s.showSlidePanel);

  const addElement = useDeckStore((s) => s.addElement);
  const updateElement = useDeckStore((s) => s.updateElement);
  const removeElements = useDeckStore((s) => s.removeElements);
  const setSelectedElementId = useDeckStore((s) => s.setSelectedElementId);
  const setEditingTextId = useDeckStore((s) => s.setEditingTextId);
  const pushHistorySnapshot = useDeckStore((s) => s.pushHistorySnapshot);
  const registerAsset = useDeckStore((s) => s.registerAsset);
  const showToast = useDeckStore((s) => s.showToast);

  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 0.65 });
  const [viewportSize, setViewportSize] = useState({ width: 1280, height: 720 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [editingArrayId, setEditingArrayId] = useState<string | null>(null);
  const [renderTick, setRenderTick] = useState(0);

  // Refs for ultra-low-latency 60-120fps pointer interaction without React re-render overhead
  const activeElRef = useRef<CanvasElement | null>(null);
  const laserPointsRef = useRef<LaserPoint[]>([]);
  const isDrawingRef = useRef(false);
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, camX: 0, camY: 0 });
  const dragElRef = useRef<{ id: string; lastX: number; lastY: number; moved: boolean } | null>(null);
  const erasedDuringSwipeRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number | null>(null);

  const currentSlide = doc.slides[activeSlideIndex];

  // Preload all embedded assets and trigger canvas repaint once images decode
  useEffect(() => {
    const assets = Object.values(doc.assets);
    if (assets.length === 0) return;
    let cancelled = false;
    Promise.allSettled(assets.map((a) => preloadAssetImage(a))).then(() => {
      if (!cancelled) setRenderTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [doc.assets]);

  // Fit 16:9 stage cleanly whenever container resizes, slide panel toggles, or Zen mode toggles
  const refitCamera = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setViewportSize({ width: rect.width, height: rect.height });
    const pad = zenMode ? 0 : 28;
    setCamera(fitStageToViewport(rect.width, rect.height, pad));
  }, [zenMode]);

  useEffect(() => {
    refitCamera();
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => refitCamera());
    ro.observe(el);
    return () => ro.disconnect();
  }, [refitCamera, showSlidePanel, zenMode, resetCameraSignal]);

  // Spacebar temporary hand pan
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        setSpacePressed(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Main render pass
  const paintCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.floor(viewportSize.width * dpr));
    const targetH = Math.max(1, Math.floor(viewportSize.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Outer studio surround
    ctx.fillStyle = zenMode ? '#090a0d' : '#0e1013';
    ctx.fillRect(0, 0, viewportSize.width, viewportSize.height);

    // Drop shadow behind 16:9 stage when not in edge-to-edge Zen mode
    if (!zenMode) {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 44;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = '#14161a';
      ctx.fillRect(camera.x, camera.y, STAGE_WIDTH * camera.zoom, STAGE_HEIGHT * camera.zoom);
      ctx.restore();
    }

    // Clip and transform into 1920x1080 stage coordinates
    ctx.save();
    ctx.beginPath();
    ctx.rect(camera.x, camera.y, STAGE_WIDTH * camera.zoom, STAGE_HEIGHT * camera.zoom);
    ctx.clip();
    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.zoom, camera.zoom);

    renderSlideToContext(ctx, {
      doc,
      slideIndex: activeSlideIndex,
      activeElement: activeElRef.current,
      selectedId: zenMode ? null : selectedElementId,
      editingTextId,
    });

    // Draw fading laser trail on top
    const now = performance.now();
    if (laserPointsRef.current.length > 0) {
      laserPointsRef.current = pruneLaserPoints(laserPointsRef.current, now);
      drawLaserTrail(ctx, laserPointsRef.current, now);
    }

    ctx.restore();

    // Subtle 1px crisp stage border outside Zen mode
    if (!zenMode) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        camera.x + 0.5,
        camera.y + 0.5,
        STAGE_WIDTH * camera.zoom - 1,
        STAGE_HEIGHT * camera.zoom - 1
      );
    }

    ctx.restore();
  }, [
    doc,
    activeSlideIndex,
    camera,
    viewportSize,
    selectedElementId,
    editingTextId,
    zenMode,
    renderTick,
  ]);

  // Repaint on state change
  useEffect(() => {
    paintCanvas();
  }, [paintCanvas]);

  // Continuous RAF loop while laser points are fading out
  const ensureLaserLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    const step = () => {
      paintCanvas();
      if (laserPointsRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, [paintCanvas]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const getLocalScreenPoint = (e: React.PointerEvent | React.WheelEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const pt = getLocalScreenPoint(e);
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const factor = e.deltaY < 0 ? 1.09 : 1 / 1.09;
      setCamera((c) => zoomAtScreenPoint(c, pt.x, pt.y, factor));
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editingTextId || editingArrayId) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    const screenPt = getLocalScreenPoint(e);
    const stagePt = screenToStage(screenPt.x, screenPt.y, camera);

    // Middle mouse, Spacebar, or Hand tool => Pan
    if (e.button === 1 || spacePressed || tool === 'hand') {
      isPanningRef.current = true;
      panStartRef.current = { x: screenPt.x, y: screenPt.y, camX: camera.x, camY: camera.y };
      return;
    }

    if (e.button !== 0 && e.button !== 5) return;

    // Stylus barrel eraser button (button 5) or Eraser tool
    const effectiveTool = e.button === 5 ? 'eraser' : tool;

    if (effectiveTool === 'laser') {
      isDrawingRef.current = true;
      laserPointsRef.current.push({ x: stagePt.x, y: stagePt.y, time: performance.now() });
      ensureLaserLoop();
      return;
    }

    if (effectiveTool === 'eraser') {
      isDrawingRef.current = true;
      erasedDuringSwipeRef.current = new Set();
      if (currentSlide) {
        for (let i = currentSlide.elements.length - 1; i >= 0; i--) {
          const el = currentSlide.elements[i];
          if (hitTestElement(el, stagePt.x, stagePt.y, Math.max(16, strokeSize * 2))) {
            erasedDuringSwipeRef.current.add(el.id);
            removeElements([el.id]);
            break;
          }
        }
      }
      return;
    }

    if (effectiveTool === 'select') {
      if (!currentSlide) return;
      for (let i = currentSlide.elements.length - 1; i >= 0; i--) {
        const el = currentSlide.elements[i];
        if (hitTestElement(el, stagePt.x, stagePt.y, 16)) {
          setSelectedElementId(el.id);
          pushHistorySnapshot();
          dragElRef.current = { id: el.id, lastX: stagePt.x, lastY: stagePt.y, moved: false };
          return;
        }
      }
      setSelectedElementId(null);
      return;
    }

    if (effectiveTool === 'text') {
      // Check if clicking an existing text element to edit
      if (currentSlide) {
        for (let i = currentSlide.elements.length - 1; i >= 0; i--) {
          const el = currentSlide.elements[i];
          if (el.type === 'text' && hitTestElement(el, stagePt.x, stagePt.y, 12)) {
            setEditingTextId(el.id);
            return;
          }
        }
      }
      const newText: TextElement = {
        id: createId('txt'),
        type: 'text',
        layer: 'base',
        x: Math.max(60, Math.min(STAGE_WIDTH - 420, stagePt.x)),
        y: Math.max(80, Math.min(STAGE_HEIGHT - 160, stagePt.y - 20)),
        width: 820,
        fontSize: 38,
        lineHeight: 1.45,
        fontFamily: 'sans',
        lines: [{ spans: [{ text: 'New slide note', color }] }],
      };
      addElement(newText);
      setEditingTextId(newText.id);
      return;
    }

    if (effectiveTool === 'array') {
      const newArr: ArrayGridElement = {
        id: createId('arr'),
        type: 'array',
        layer: 'base',
        x: Math.max(60, Math.min(STAGE_WIDTH - 640, stagePt.x - 180)),
        y: Math.max(90, Math.min(STAGE_HEIGHT - 180, stagePt.y - 40)),
        rows: 1,
        cols: 6,
        cellWidth: 92,
        cellHeight: 80,
        values: ['-1', '-1', '-1', '-1', '-1', '-1'],
        showIndices: true,
        strokeColor: doc.theme === 'whiteboard' ? '#181A1F' : '#F5F7FA',
        textColor: '#F5B942',
        indexColor: doc.theme === 'whiteboard' ? '#4B5563' : '#C8CFD8',
        label: 'dp',
      };
      addElement(newArr);
      setSelectedElementId(newArr.id);
      setEditingArrayId(newArr.id);
      return;
    }

    // Freehand pen / chalk / highlighter
    if (effectiveTool === 'pen' || effectiveTool === 'chalk' || effectiveTool === 'highlighter') {
      isDrawingRef.current = true;
      const pressure = e.pointerType === 'pen' ? Math.max(0.1, e.pressure) : 0.5;
      const stroke: StrokeElement = {
        id: createId('stk'),
        type: 'stroke',
        layer: activeLayer,
        tool: effectiveTool,
        color,
        size: strokeSize,
        points: [{ x: stagePt.x, y: stagePt.y, pressure, t: performance.now() }],
      };
      activeElRef.current = stroke;
      paintCanvas();
      return;
    }

    // Arrows
    if (effectiveTool === 'arrow' || effectiveTool === 'curved-arrow') {
      isDrawingRef.current = true;
      const arrow: ArrowElement = {
        id: createId('arw'),
        type: 'arrow',
        layer: activeLayer,
        x1: stagePt.x,
        y1: stagePt.y,
        x2: stagePt.x,
        y2: stagePt.y,
        cx: stagePt.x,
        cy: stagePt.y,
        curved: effectiveTool === 'curved-arrow',
        strokeColor: color,
        strokeWidth: Math.max(3, strokeSize * 0.85),
      };
      activeElRef.current = arrow;
      paintCanvas();
      return;
    }

    // Shapes (rect / ellipse / line)
    if (effectiveTool === 'rect' || effectiveTool === 'ellipse' || effectiveTool === 'line') {
      isDrawingRef.current = true;
      const shape: ShapeElement = {
        id: createId(effectiveTool),
        type: effectiveTool,
        layer: activeLayer,
        x: stagePt.x,
        y: stagePt.y,
        width: 0,
        height: 0,
        strokeColor: color,
        strokeWidth: Math.max(3, strokeSize * 0.85),
      };
      activeElRef.current = shape;
      paintCanvas();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screenPt = getLocalScreenPoint(e);

    if (isPanningRef.current) {
      const dx = screenPt.x - panStartRef.current.x;
      const dy = screenPt.y - panStartRef.current.y;
      setCamera((c) => ({
        ...c,
        x: panStartRef.current.camX + dx,
        y: panStartRef.current.camY + dy,
      }));
      return;
    }

    const stagePt = screenToStage(screenPt.x, screenPt.y, camera);

    // Dragging selected element
    if (dragElRef.current) {
      const dx = stagePt.x - dragElRef.current.lastX;
      const dy = stagePt.y - dragElRef.current.lastY;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        dragElRef.current.lastX = stagePt.x;
        dragElRef.current.lastY = stagePt.y;
        dragElRef.current.moved = true;
        updateElement(dragElRef.current.id, (el) => translateElement(el, dx, dy), false);
      }
      return;
    }

    if (!isDrawingRef.current) return;

    const effectiveTool = e.buttons === 32 ? 'eraser' : tool;

    if (effectiveTool === 'laser') {
      laserPointsRef.current.push({ x: stagePt.x, y: stagePt.y, time: performance.now() });
      ensureLaserLoop();
      return;
    }

    if (effectiveTool === 'eraser') {
      if (currentSlide) {
        const toDelete: string[] = [];
        for (const el of currentSlide.elements) {
          if (
            !erasedDuringSwipeRef.current.has(el.id) &&
            hitTestElement(el, stagePt.x, stagePt.y, Math.max(18, strokeSize * 2.2))
          ) {
            erasedDuringSwipeRef.current.add(el.id);
            toDelete.push(el.id);
          }
        }
        if (toDelete.length > 0) removeElements(toDelete);
      }
      return;
    }

    const active = activeElRef.current;
    if (!active) return;

    if (active.type === 'stroke') {
      // Use coalesced events when available for silky stylus ink!
      const nativeEv = e.nativeEvent as PointerEvent;
      const coalesced =
        typeof nativeEv.getCoalescedEvents === 'function' ? nativeEv.getCoalescedEvents() : [nativeEv];
      const rect = canvasRef.current!.getBoundingClientRect();
      for (const ce of coalesced) {
        const pt = screenToStage(ce.clientX - rect.left, ce.clientY - rect.top, camera);
        const last = active.points[active.points.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
          active.points.push({
            x: pt.x,
            y: pt.y,
            pressure: ce.pointerType === 'pen' ? Math.max(0.1, ce.pressure) : 0.5,
            t: performance.now(),
          });
        }
      }
      paintCanvas();
    } else if (active.type === 'arrow') {
      active.x2 = stagePt.x;
      active.y2 = stagePt.y;
      if (active.curved) {
        const ctrl = computeCurvedControlPoint(active.x1, active.y1, active.x2, active.y2, e.shiftKey ? -0.26 : 0.26);
        active.cx = ctrl.cx;
        active.cy = ctrl.cy;
      } else {
        active.cx = (active.x1 + active.x2) / 2;
        active.cy = (active.y1 + active.y2) / 2;
      }
      paintCanvas();
    } else if (active.type === 'rect' || active.type === 'ellipse' || active.type === 'line') {
      let w = stagePt.x - active.x;
      let h = stagePt.y - active.y;
      if (e.shiftKey) {
        if (active.type === 'line') {
          const angle = Math.round(Math.atan2(h, w) / (Math.PI / 12)) * (Math.PI / 12);
          const len = Math.hypot(w, h);
          w = Math.cos(angle) * len;
          h = Math.sin(angle) * len;
        } else {
          const side = Math.max(Math.abs(w), Math.abs(h));
          w = Math.sign(w || 1) * side;
          h = Math.sign(h || 1) * side;
        }
      }
      active.width = w;
      active.height = h;
      paintCanvas();
    }
  };

  const handlePointerUp = () => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      return;
    }
    if (dragElRef.current) {
      dragElRef.current = null;
      return;
    }
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    const active = activeElRef.current;
    activeElRef.current = null;
    if (!active) return;

    if (active.type === 'stroke') {
      if (active.points.length >= 1) addElement(active);
    } else if (active.type === 'arrow') {
      if (Math.hypot(active.x2 - active.x1, active.y2 - active.y1) > 8) {
        addElement(active);
      }
    } else if (active.type === 'rect' || active.type === 'ellipse' || active.type === 'line') {
      if (Math.hypot(active.width, active.height) > 6) {
        addElement(active);
      }
    }
    paintCanvas();
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!currentSlide) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const stagePt = screenToStage(e.clientX - rect.left, e.clientY - rect.top, camera);
    for (let i = currentSlide.elements.length - 1; i >= 0; i--) {
      const el = currentSlide.elements[i];
      if (el.type === 'text' && hitTestElement(el, stagePt.x, stagePt.y, 12)) {
        setEditingTextId(el.id);
        return;
      }
      if (el.type === 'array' && hitTestElement(el, stagePt.x, stagePt.y, 12)) {
        setEditingArrayId(el.id);
        return;
      }
    }
  };

  // Drag-and-drop image or PDF directly onto the chalkboard
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      onImportPdfFile?.(file);
      return;
    }

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const img = new Image();
        img.onload = () => {
          const assetId = createId('img');
          registerAsset({
            id: assetId,
            mimeType: file.type,
            dataUrl,
            width: img.naturalWidth,
            height: img.naturalHeight,
            name: file.name,
          });
          const maxW = 920;
          const maxH = 620;
          const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
          const w = img.naturalWidth * scale;
          const h = img.naturalHeight * scale;
          const el: ImageElement = {
            id: createId('imgel'),
            type: 'image',
            layer: 'base',
            assetId,
            x: (STAGE_WIDTH - w) / 2,
            y: (STAGE_HEIGHT - h) / 2,
            width: w,
            height: h,
          };
          addElement(el);
          showToast(`Added image: ${file.name}`);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    }
  };

  const editingTextEl =
    editingTextId && currentSlide
      ? (currentSlide.elements.find((e) => e.id === editingTextId && e.type === 'text') as
          | TextElement
          | undefined)
      : undefined;

  const editingArrayEl =
    editingArrayId && currentSlide
      ? (currentSlide.elements.find((e) => e.id === editingArrayId && e.type === 'array') as
          | ArrayGridElement
          | undefined)
      : undefined;

  const canvasCursorStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (spacePressed || tool === 'hand' || tool === 'select' || tool === 'text') {
      return undefined;
    }

    if (tool === 'pen' || tool === 'chalk') {
      const r = Math.max(4, Math.min(13, Math.round(strokeSize * 0.72 + 2)));
      const box = (r + 3) * 2;
      const c = box / 2;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}"><circle cx="${c}" cy="${c}" r="${r}" fill="${color}" stroke="#0e1013" stroke-width="1.5"/></svg>`;
      return { cursor: `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${c} ${c}, pointer` };
    }

    if (tool === 'highlighter') {
      const r = Math.max(7, Math.min(15, Math.round(strokeSize + 4)));
      const box = (r + 3) * 2;
      const c = box / 2;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}"><circle cx="${c}" cy="${c}" r="${r}" fill="${color}" fill-opacity="0.45" stroke="${color}" stroke-width="1.4"/></svg>`;
      return { cursor: `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${c} ${c}, pointer` };
    }

    if (tool === 'eraser') {
      const r = Math.max(7, Math.min(15, Math.round(strokeSize + 4)));
      const box = (r + 3) * 2;
      const c = box / 2;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}"><circle cx="${c}" cy="${c}" r="${r}" fill="rgba(255,255,255,0.12)" stroke="#F5F7FA" stroke-width="1.6"/></svg>`;
      return { cursor: `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${c} ${c}, pointer` };
    }

    if (tool === 'laser') {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="8" fill="#FF4D4D" fill-opacity="0.35"/><circle cx="11" cy="11" r="4" fill="#FF4D4D" stroke="#FFFFFF" stroke-width="1.2"/></svg>`;
      return { cursor: `url("data:image/svg+xml,${encodeURIComponent(svg)}") 11 11, pointer` };
    }

    // Crisp small dot point for arrows/shapes/array instead of a '+' crosshair
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="4" fill="${color}" stroke="#0e1013" stroke-width="1.4"/></svg>`;
    return { cursor: `url("data:image/svg+xml,${encodeURIComponent(svg)}") 8 8, pointer` };
  }, [spacePressed, tool, color, strokeSize]);

  const cursorClass =
    spacePressed || tool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : tool === 'select'
      ? 'cursor-default'
      : tool === 'text'
      ? 'cursor-text'
      : '';

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-full overflow-hidden touch-none"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <canvas
        ref={canvasRef}
        className={`w-full h-full block ${cursorClass}`}
        style={canvasCursorStyle}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
      />

      {/* Subtle zoom pill in non-Zen mode */}
      {!zenMode && (
        <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1.5 studio-glass rounded-lg px-2.5 py-1 text-[11px] font-mono text-zinc-300">
          <button
            type="button"
            onClick={() => refitCamera()}
            className="hover:text-amber-300 transition cursor-pointer"
            title="Fit 16:9 slide to screen (Ctrl+0)"
          >
            {Math.round(camera.zoom * 100)}% · Fit
          </button>
        </div>
      )}

      {/* Rich In-Place Text Editor */}
      {editingTextEl && (
        <TextEditorOverlay
          element={editingTextEl}
          camera={camera}
          onSave={(updated) => updateElement(updated.id, () => updated, true)}
          onDelete={(id) => removeElements([id])}
          onClose={() => setEditingTextId(null)}
        />
      )}

      {/* DP / Array Table Editor Modal */}
      {editingArrayEl && (
        <ArrayEditorModal
          element={editingArrayEl}
          onSave={(updated) => updateElement(updated.id, () => updated, true)}
          onDelete={(id) => removeElements([id])}
          onClose={() => setEditingArrayId(null)}
        />
      )}
    </div>
  );
};
