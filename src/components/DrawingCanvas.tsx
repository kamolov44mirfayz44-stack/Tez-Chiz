import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent,
} from "react";

export type DrawTool = "pen" | "eraser";

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  tool: DrawTool;
  size: number;
  points: Point[];
}

export interface DrawingCanvasHandle {
  clear: () => void;
  undo: () => void;
  hasInk: () => boolean;
  exportImage: (maxSize?: number, format?: "image/png" | "image/jpeg") => string;
}

interface DrawingCanvasProps {
  tool: DrawTool;
  disabled?: boolean;
  onStrokeComplete: (strokeCount: number) => void;
  onStrokeProgress?: () => void;
  onEmptyChange?: (isEmpty: boolean) => void;
}

const PEN_COLOR = "#18181b";
const PEN_SIZE = 7;
const ERASER_SIZE = 28;

export const DrawingCanvas = forwardRef<DrawingCanvasHandle, DrawingCanvasProps>(
  function DrawingCanvas(
    { tool, disabled = false, onStrokeComplete, onStrokeProgress, onEmptyChange },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const strokesRef = useRef<Stroke[]>([]);
    const activeStrokeRef = useRef<Stroke | null>(null);
    const isDrawingRef = useRef(false);
    const [canvasReady, setCanvasReady] = useState(false);

    const drawStroke = useCallback((ctx: CanvasRenderingContext2D, stroke: Stroke) => {
      if (stroke.points.length === 0) return;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = stroke.size;
      ctx.strokeStyle = stroke.tool === "eraser" ? "#ffffff" : PEN_COLOR;
      ctx.fillStyle = stroke.tool === "eraser" ? "#ffffff" : PEN_COLOR;

      if (stroke.points.length === 1) {
        const pt = stroke.points[0];
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, stroke.size / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length - 1; i++) {
        const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
        const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, midX, midY);
      }
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      ctx.restore();
    }, []);

    const redrawAll = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      for (const stroke of strokesRef.current) {
        drawStroke(ctx, stroke);
      }
      if (activeStrokeRef.current) {
        drawStroke(ctx, activeStrokeRef.current);
      }
      ctx.restore();
    }, [drawStroke]);

    const resizeCanvas = useCallback(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const prevWidth = canvas.width / dpr;
      const prevHeight = canvas.height / dpr;

      if (prevWidth > 0 && prevHeight > 0 && (Math.abs(rect.width - prevWidth) > 1 || Math.abs(rect.height - prevHeight) > 1)) {
        const scaleX = rect.width / prevWidth;
        const scaleY = rect.height / prevHeight;
        for (const stroke of strokesRef.current) {
          stroke.points = stroke.points.map((pt) => ({
            x: pt.x * scaleX,
            y: pt.y * scaleY,
          }));
        }
      }

      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      setCanvasReady(true);
      redrawAll();
    }, [redrawAll]);

    useEffect(() => {
      resizeCanvas();
      const observer = new ResizeObserver(() => resizeCanvas());
      if (containerRef.current) {
        observer.observe(containerRef.current);
      }
      return () => observer.disconnect();
    }, [resizeCanvas]);

    const hasInk = useCallback(() => {
      const committed = strokesRef.current.some(
        (s) => s.tool === "pen" && s.points.length > 0
      );
      const active =
        activeStrokeRef.current !== null &&
        activeStrokeRef.current.tool === "pen" &&
        activeStrokeRef.current.points.length > 0;
      return committed || active;
    }, []);

    const clear = useCallback(() => {
      strokesRef.current = [];
      activeStrokeRef.current = null;
      isDrawingRef.current = false;
      redrawAll();
      onEmptyChange?.(true);
    }, [onEmptyChange, redrawAll]);

    const undo = useCallback(() => {
      if (strokesRef.current.length === 0) return;
      strokesRef.current = strokesRef.current.slice(0, -1);
      redrawAll();
      onEmptyChange?.(!hasInk());
      if (hasInk()) {
        onStrokeComplete(strokesRef.current.length);
      }
    }, [hasInk, onEmptyChange, onStrokeComplete, redrawAll]);

    const exportImage = useCallback(
      (maxSize = 384, format: "image/png" | "image/jpeg" = "image/png"): string => {
        const canvas = canvasRef.current;
        if (!canvas || canvas.width === 0 || canvas.height === 0) {
          return "";
        }

        const penStrokes = [
          ...strokesRef.current,
          ...(activeStrokeRef.current ? [activeStrokeRef.current] : []),
        ].filter((s) => s.points.length > 0);

        if (penStrokes.length === 0) {
          return "";
        }

        // Compute tight bounding box across all pen strokes in CSS pixels
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        let hasPen = false;

        for (const stroke of penStrokes) {
          if (stroke.tool !== "pen") continue;
          hasPen = true;
          for (const pt of stroke.points) {
            if (pt.x < minX) minX = pt.x;
            if (pt.y < minY) minY = pt.y;
            if (pt.x > maxX) maxX = pt.x;
            if (pt.y > maxY) maxY = pt.y;
          }
        }

        if (!hasPen || !Number.isFinite(minX)) {
          return "";
        }

        const out = document.createElement("canvas");
        out.width = maxSize;
        out.height = maxSize;
        const ctx = out.getContext("2d");
        if (!ctx) return "";

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, maxSize, maxSize);

        const rawW = Math.max(20, maxX - minX);
        const rawH = Math.max(20, maxY - minY);
        const paddingRatio = 0.16;
        const drawArea = maxSize * (1 - paddingRatio * 2);
        const scale = Math.min(drawArea / rawW, drawArea / rawH);

        const offsetX = (maxSize - rawW * scale) / 2 - minX * scale;
        const offsetY = (maxSize - rawH * scale) / 2 - minY * scale;

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (const stroke of penStrokes) {
          const isEraser = stroke.tool === "eraser";
          const boldWidth = isEraser
            ? Math.max(10, stroke.size * scale)
            : Math.max(5.5, Math.min(13, stroke.size * scale * 0.95));

          ctx.lineWidth = boldWidth;
          ctx.strokeStyle = isEraser ? "#ffffff" : "#000000";
          ctx.fillStyle = isEraser ? "#ffffff" : "#000000";

          const pts = stroke.points;
          if (pts.length === 1) {
            ctx.beginPath();
            ctx.arc(
              pts[0].x * scale + offsetX,
              pts[0].y * scale + offsetY,
              boldWidth / 2,
              0,
              Math.PI * 2
            );
            ctx.fill();
            continue;
          }

          ctx.beginPath();
          ctx.moveTo(pts[0].x * scale + offsetX, pts[0].y * scale + offsetY);
          for (let i = 1; i < pts.length - 1; i++) {
            const p0 = pts[i];
            const p1 = pts[i + 1];
            const midX = ((p0.x + p1.x) / 2) * scale + offsetX;
            const midY = ((p0.y + p1.y) / 2) * scale + offsetY;
            ctx.quadraticCurveTo(
              p0.x * scale + offsetX,
              p0.y * scale + offsetY,
              midX,
              midY
            );
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(last.x * scale + offsetX, last.y * scale + offsetY);
          ctx.stroke();
        }
        ctx.restore();

        return format === "image/jpeg"
          ? out.toDataURL("image/jpeg", 0.9)
          : out.toDataURL("image/png");
      },
      []
    );

    useImperativeHandle(
      ref,
      () => ({
        clear,
        undo,
        hasInk,
        exportImage,
      }),
      [clear, exportImage, hasInk, undo]
    );

    const getPointerPoint = (e: PointerEvent<HTMLCanvasElement>): Point => {
      const canvas = canvasRef.current!;
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
      if (disabled || !canvasReady) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.currentTarget.setPointerCapture(e.pointerId);

      const pt = getPointerPoint(e);
      const newStroke: Stroke = {
        tool,
        size: tool === "eraser" ? ERASER_SIZE : PEN_SIZE,
        points: [pt],
      };
      activeStrokeRef.current = newStroke;
      isDrawingRef.current = true;
      redrawAll();
    };

    const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current || !activeStrokeRef.current || disabled) return;
      const pt = getPointerPoint(e);
      const pts = activeStrokeRef.current.points;
      const prev = pts[pts.length - 1];
      if (Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.5) return;
      pts.push(pt);
      redrawAll();
      if (activeStrokeRef.current.tool === "pen" && pts.length > 3) {
        onEmptyChange?.(false);
        onStrokeProgress?.();
      }
    };

    const finishStroke = (e: PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current || !activeStrokeRef.current) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      strokesRef.current.push(activeStrokeRef.current);
      activeStrokeRef.current = null;
      isDrawingRef.current = false;
      redrawAll();

      const inkPresent = hasInk();
      onEmptyChange?.(!inkPresent);
      if (inkPresent) {
        onStrokeComplete(strokesRef.current.length);
      }
    };

    return (
      <div
        ref={containerRef}
        className="relative w-full h-full bg-white overflow-hidden select-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onPointerLeave={finishStroke}
          className={`block w-full h-full touch-none ${
            disabled
              ? "cursor-default"
              : tool === "eraser"
                ? "cursor-cell"
                : "cursor-crosshair"
          }`}
          aria-label="Rasm chizish maydoni"
        />
      </div>
    );
  }
);
