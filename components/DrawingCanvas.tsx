import React, { useRef, useState, useEffect } from 'react';
import { Point, COLORS, BrushStyle, CanvasElement, PathElement, ImageElement } from '../types';
import { Icon } from './Icon';

interface DrawingCanvasProps {
  width: number;
  height: number;
  onSave: (imageData: string) => void;
  onCancel: () => void;
}

const BRUSH_STYLES: { id: BrushStyle; name: string; icon: string }[] = [
  { id: 'round', name: 'Redondo', icon: 'pentool' },
  { id: 'square', name: 'Quadrado', icon: 'square' },
  { id: 'marker', name: 'Marca-texto', icon: 'highlighter' },
  { id: 'neon', name: 'Neon', icon: 'zap' },
];

type ResizeHandle = 'tl' | 'tr' | 'bl' | 'br' | null;

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({ width, height, onSave, onCancel }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageCache = useRef<Map<string, HTMLImageElement>>(new Map());

  // State
  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  
  const [isDrawing, setIsDrawing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState<ResizeHandle>(null);
  const [dragStartPos, setDragStartPos] = useState<Point | null>(null);
  const [initialElementState, setInitialElementState] = useState<CanvasElement | null>(null);

  // Tools and Styles
  const [currentTool, setCurrentTool] = useState<'pen' | 'eraser' | 'select'>('pen');
  const [currentBrushStyle, setCurrentBrushStyle] = useState<BrushStyle>('round');
  const [currentColor, setCurrentColor] = useState('#000000');
  const [brushSize, setBrushSize] = useState(5);
  
  const [currentPath, setCurrentPath] = useState<Point[]>([]);
  const [scale, setScale] = useState(1);

  // Helper: Load image for canvas drawing
  const loadImage = (src: string): Promise<HTMLImageElement> => {
    if (imageCache.current.has(src)) {
      return Promise.resolve(imageCache.current.get(src)!);
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.src = src;
      img.onload = () => {
        imageCache.current.set(src, img);
        resolve(img);
      };
      img.onerror = reject;
    });
  };

  // Initialize Canvas Background
  const initBackground = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  };

  // Initialize Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set physical canvas size
    canvas.width = width;
    canvas.height = height;

    initBackground(ctx);
    redraw();

    // Calculate initial fit scale
    if (containerRef.current) {
      const container = containerRef.current;
      const padding = 40;
      const availWidth = container.clientWidth - padding;
      const availHeight = container.clientHeight - padding;
      const scaleX = availWidth / width;
      const scaleY = availHeight / height;
      const initialScale = Math.min(scaleX, scaleY, 1);
      setScale(initialScale);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]); 

  // Helper to configure context based on style
  const configureContextForPath = (ctx: CanvasRenderingContext2D, path: PathElement | { tool: string, color: string, size: number, brushStyle: BrushStyle }, scaleX = 1, scaleY = 1) => {
    ctx.beginPath();
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.globalAlpha = 1.0;
    
    // Scale the stroke width slightly with the object, but not linearly to avoid huge strokes
    const avgScale = (scaleX + scaleY) / 2;
    const adjustedSize = path.size / avgScale; 

    if (path.tool === 'eraser') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = adjustedSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      return;
    }

    ctx.strokeStyle = path.color;
    ctx.lineWidth = adjustedSize;

    switch (path.brushStyle) {
      case 'square':
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        break;
      case 'marker':
        ctx.lineCap = 'square';
        ctx.lineJoin = 'bevel';
        ctx.globalAlpha = 0.5;
        break;
      case 'neon':
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowBlur = 10 / avgScale;
        ctx.shadowColor = path.color;
        break;
      case 'round':
      default:
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        break;
    }
  };

  // Draw Resize Handles
  const drawHandles = (ctx: CanvasRenderingContext2D, el: CanvasElement) => {
    const handleSize = 10 / scale; // Keep handles consistent visual size
    const half = handleSize / 2;
    
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 1 / scale;

    // TL, TR, BR, BL
    const coords = [
      { x: el.x - half, y: el.y - half },
      { x: el.x + el.width - half, y: el.y - half },
      { x: el.x + el.width - half, y: el.y + el.height - half },
      { x: el.x - half, y: el.y + el.height - half }
    ];

    coords.forEach(c => {
      ctx.fillRect(c.x, c.y, handleSize, handleSize);
      ctx.strokeRect(c.x, c.y, handleSize, handleSize);
    });

    // Bounding Box
    ctx.strokeRect(el.x, el.y, el.width, el.height);
  };

  // Main Redraw Function
  const redraw = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform
    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;
    initBackground(ctx);
    
    // Draw Elements
    for (const el of elements) {
      ctx.save();
      
      if (el.type === 'image') {
        const imgEl = el as ImageElement;
        try {
          const img = await loadImage(imgEl.data);
          ctx.drawImage(img, imgEl.x, imgEl.y, imgEl.width, imgEl.height);
        } catch (e) {
          console.error("Failed to load image", e);
        }
      } else if (el.type === 'path') {
        const pathEl = el as PathElement;
        if (pathEl.points.length >= 2) {
          // Move to element position
          ctx.translate(pathEl.x, pathEl.y);
          
          // Apply scaling based on current width vs original width
          const scaleX = pathEl.width / pathEl.originalWidth;
          const scaleY = pathEl.height / pathEl.originalHeight;
          ctx.scale(scaleX, scaleY);

          configureContextForPath(ctx, pathEl, scaleX, scaleY);
          
          ctx.moveTo(pathEl.points[0].x, pathEl.points[0].y);
          for (let i = 1; i < pathEl.points.length; i++) {
            ctx.lineTo(pathEl.points[i].x, pathEl.points[i].y);
          }
          ctx.stroke();
        }
      }

      ctx.restore();

      // Selection Highlight & Handles
      if (selectedElementId === el.id) {
         drawHandles(ctx, el);
      }
    }
  };

  // Watch elements for changes
  useEffect(() => {
    redraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elements, selectedElementId]);

  // --- Interaction Logic ---

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale
    };
  };

  // Check if clicking a handle
  const getHandleAtPosition = (pos: Point, el: CanvasElement): ResizeHandle => {
    const handleSize = 15 / scale; // Hit area slightly larger
    const half = handleSize / 2;
    
    const handles = {
      tl: { x: el.x, y: el.y },
      tr: { x: el.x + el.width, y: el.y },
      br: { x: el.x + el.width, y: el.y + el.height },
      bl: { x: el.x, y: el.y + el.height }
    };

    if (Math.abs(pos.x - handles.tl.x) < half && Math.abs(pos.y - handles.tl.y) < half) return 'tl';
    if (Math.abs(pos.x - handles.tr.x) < half && Math.abs(pos.y - handles.tr.y) < half) return 'tr';
    if (Math.abs(pos.x - handles.br.x) < half && Math.abs(pos.y - handles.br.y) < half) return 'br';
    if (Math.abs(pos.x - handles.bl.x) < half && Math.abs(pos.y - handles.bl.y) < half) return 'bl';

    return null;
  };

  // Hit Test for Selection
  const findElementAtPosition = (pos: Point): string | null => {
    // Search backwards (top to bottom z-index)
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (pos.x >= el.x && pos.x <= el.x + el.width &&
          pos.y >= el.y && pos.y <= el.y + el.height) {
        return el.id;
      }
    }
    return null;
  };

  const startInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.type === 'touchstart') e.preventDefault();
    const pos = getCoordinates(e);
    if (!pos) return;

    if (currentTool === 'select') {
      // 1. Check if clicking a handle of the currently selected element
      if (selectedElementId) {
        const selectedEl = elements.find(el => el.id === selectedElementId);
        if (selectedEl) {
          const handle = getHandleAtPosition(pos, selectedEl);
          if (handle) {
            setIsResizing(handle);
            setDragStartPos(pos);
            setInitialElementState({ ...selectedEl });
            return;
          }
        }
      }

      // 2. Check if clicking an element
      const clickedId = findElementAtPosition(pos);
      if (clickedId) {
        setSelectedElementId(clickedId);
        setIsDragging(true);
        setDragStartPos(pos);
      } else {
        setSelectedElementId(null);
      }
    } else {
      // Drawing
      setIsDrawing(true);
      setCurrentPath([pos]);
      setSelectedElementId(null);
    }
  };

  const moveInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.type === 'touchmove') e.preventDefault();
    const pos = getCoordinates(e);
    if (!pos) return;

    if (currentTool === 'select') {
      if (isResizing && selectedElementId && dragStartPos && initialElementState) {
        // Resizing Logic
        const dx = pos.x - dragStartPos.x;
        const dy = pos.y - dragStartPos.y;
        
        const init = initialElementState;
        let newX = init.x;
        let newY = init.y;
        let newW = init.width;
        let newH = init.height;

        if (isResizing === 'br') {
          newW = Math.max(10, init.width + dx);
          newH = Math.max(10, init.height + dy);
        } else if (isResizing === 'bl') {
          newX = Math.min(init.x + init.width - 10, init.x + dx);
          newW = Math.max(10, init.width - dx);
          newH = Math.max(10, init.height + dy);
        } else if (isResizing === 'tr') {
          newY = Math.min(init.y + init.height - 10, init.y + dy);
          newW = Math.max(10, init.width + dx);
          newH = Math.max(10, init.height - dy);
        } else if (isResizing === 'tl') {
          newX = Math.min(init.x + init.width - 10, init.x + dx);
          newY = Math.min(init.y + init.height - 10, init.y + dy);
          newW = Math.max(10, init.width - dx);
          newH = Math.max(10, init.height - dy);
        }

        setElements(prev => prev.map(el => {
          if (el.id === selectedElementId) {
            return { ...el, x: newX, y: newY, width: newW, height: newH };
          }
          return el;
        }));

      } else if (isDragging && selectedElementId && dragStartPos) {
        // Moving Logic
        const dx = pos.x - dragStartPos.x;
        const dy = pos.y - dragStartPos.y;
        
        setElements(prev => prev.map(el => {
          if (el.id === selectedElementId) {
            return { ...el, x: el.x + dx, y: el.y + dy };
          }
          return el;
        }));
        setDragStartPos(pos);
      }
    } else if (isDrawing) {
      // Drawing Logic
      setCurrentPath(prev => {
        const newPath = [...prev, pos];
        // Live Render
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx && newPath.length >= 2) {
          // Need to reset transform for live drawing
          ctx.setTransform(1, 0, 0, 1, 0, 0); 
          configureContextForPath(ctx, {
            tool: currentTool,
            color: currentColor,
            size: brushSize,
            brushStyle: currentBrushStyle
          });
          const lastPoint = newPath[newPath.length - 2];
          ctx.moveTo(lastPoint.x, lastPoint.y);
          ctx.lineTo(pos.x, pos.y);
          ctx.stroke();
        }
        return newPath;
      });
    }
  };

  const endInteraction = () => {
    if (isResizing) {
      setIsResizing(null);
      setDragStartPos(null);
      setInitialElementState(null);
    } else if (isDragging) {
      setIsDragging(false);
      setDragStartPos(null);
    } else if (isDrawing) {
      setIsDrawing(false);
      if (currentPath.length > 0) {
        // Calculate bounding box for the path
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        currentPath.forEach(p => {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        });

        // Add some padding to bounds
        const padding = brushSize / 2;
        minX -= padding;
        minY -= padding;
        maxX += padding;
        maxY += padding;

        const width = Math.max(1, maxX - minX);
        const height = Math.max(1, maxY - minY);

        // Normalize points to be relative to the top-left (0,0 of the bounding box)
        const normalizedPoints = currentPath.map(p => ({
          x: p.x - minX,
          y: p.y - minY
        }));

        const newPathElement: PathElement = {
          id: Date.now().toString(),
          type: 'path',
          x: minX, 
          y: minY,
          width: width,
          height: height,
          originalWidth: width,
          originalHeight: height,
          points: normalizedPoints,
          color: currentColor,
          size: brushSize,
          tool: currentTool as 'pen' | 'eraser',
          brushStyle: currentBrushStyle
        };
        setElements(prev => [...prev, newPathElement]);
      }
      setCurrentPath([]);
      redraw(); // Force clear live drawing artifacts
    }
  };

  // --- Features ---

  const handleUndo = () => {
    setElements(prev => prev.slice(0, -1));
  };

  const handleClear = () => {
    if (window.confirm("Tem certeza que deseja limpar tudo?")) {
      setElements([]);
    }
  };

  const handleDeleteSelected = () => {
    if (selectedElementId) {
      setElements(prev => prev.filter(el => el.id !== selectedElementId));
      setSelectedElementId(null);
    }
  };

  const handleCopySelected = () => {
    if (!selectedElementId) return;
    const el = elements.find(e => e.id === selectedElementId);
    if (el) {
      const newEl = { 
        ...el, 
        id: Date.now().toString(), 
        x: el.x + 20, // Offset copy slightly
        y: el.y + 20 
      };
      setElements(prev => [...prev, newEl]);
      setSelectedElementId(newEl.id);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          const img = new Image();
          img.onload = () => {
            // Scale down if huge
            let w = img.width;
            let h = img.height;
            const maxSize = 500;
            if (w > maxSize || h > maxSize) {
              const ratio = Math.min(maxSize / w, maxSize / h);
              w *= ratio;
              h *= ratio;
            }

            const newImg: ImageElement = {
              id: Date.now().toString(),
              type: 'image',
              x: (width - w) / 2,
              y: (height - h) / 2,
              width: w,
              height: h,
              data: result
            };
            setElements(prev => [...prev, newImg]);
          };
          img.src = result;
        }
      };
      reader.readAsDataURL(file);
    }
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExport = () => {
    if (canvasRef.current) {
      // Ensure everything is drawn before export (clears selection handles)
      setSelectedElementId(null);
      // We need to wait for state update to trigger effect? No, effect is async.
      // We can just call redraw manually without selection.
      setTimeout(() => {
          redraw().then(() => {
              if (canvasRef.current) {
                onSave(canvasRef.current.toDataURL('image/png'));
              }
          });
      }, 0);
    }
  };

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Hidden File Input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleImageUpload} 
        accept="image/*" 
        className="hidden" 
      />

      {/* Toolbar */}
      <div className="bg-surface p-3 rounded-xl border border-white/5 shadow-lg z-10 flex flex-col gap-3">
        
        {/* Top Row: Tools & Brushes */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          
          {/* Main Tools */}
          <div className="flex items-center bg-dark/50 rounded-lg p-1">
             <button
              onClick={() => setCurrentTool('select')}
              className={`p-2 rounded-lg transition-colors ${currentTool === 'select' ? 'bg-white text-black shadow' : 'text-gray-400 hover:text-white'}`}
              title="Selecionar, Mover e Redimensionar"
            >
              <Icon name="mouse-pointer" />
            </button>
            <div className="w-px h-6 bg-white/10 mx-1"></div>
            <button
              onClick={() => setCurrentTool('pen')}
              className={`p-2 rounded-lg transition-colors ${currentTool === 'pen' ? 'bg-primary text-white shadow' : 'text-gray-400 hover:text-white'}`}
              title="Lápis"
            >
              <Icon name="pencil" />
            </button>
            <button
              onClick={() => setCurrentTool('eraser')}
              className={`p-2 rounded-lg transition-colors ${currentTool === 'eraser' ? 'bg-secondary text-white shadow' : 'text-gray-400 hover:text-white'}`}
              title="Borracha"
            >
              <Icon name="eraser" />
            </button>
          </div>

          <div className="h-6 w-px bg-white/10" />
            
          {/* Add Image */}
          <button
             onClick={() => fileInputRef.current?.click()}
             className="p-2 bg-dark/50 rounded-lg text-gray-400 hover:text-white hover:bg-white/10"
             title="Adicionar Imagem"
          >
             <Icon name="image" />
          </button>

          {/* Brush Styles (Only if Pen) */}
          {currentTool === 'pen' && (
             <>
             <div className="h-6 w-px bg-white/10" />
             <div className="flex items-center gap-1 bg-dark/50 rounded-lg p-1 overflow-x-auto">
                {BRUSH_STYLES.map(style => (
                  <button
                    key={style.id}
                    onClick={() => setCurrentBrushStyle(style.id)}
                    className={`p-2 rounded-lg transition-all flex items-center gap-2 ${currentBrushStyle === style.id ? 'bg-white text-black' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
                    title={style.name}
                  >
                    <Icon name={style.icon} size={18} />
                  </button>
                ))}
              </div>
              </>
          )}

          <div className="h-6 w-px bg-white/10 hidden sm:block" />

          {/* Size Slider */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Tamanho</span>
            <input 
              type="range" 
              min="1" 
              max="50" 
              value={brushSize} 
              onChange={(e) => setBrushSize(parseInt(e.target.value))}
              className="w-24 accent-primary"
            />
          </div>
        </div>

        {/* Bottom Row: Colors & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/5">
          
          {/* Color Palette */}
          <div className="flex items-center gap-2 overflow-x-auto max-w-full md:max-w-[40%] pb-1">
            <div className="relative group flex-shrink-0">
               <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-500 via-green-500 to-blue-500 p-[2px] cursor-pointer hover:scale-110 transition-transform">
                 <div className="w-full h-full rounded-full bg-dark flex items-center justify-center">
                   <Icon name="palette" size={14} className="text-white" />
                 </div>
               </div>
               <input 
                  type="color" 
                  value={currentColor}
                  onChange={(e) => {
                    setCurrentColor(e.target.value);
                    setCurrentTool('pen');
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
               />
            </div>
            {COLORS.map(color => (
              <button
                key={color}
                onClick={() => {
                  setCurrentColor(color);
                  setCurrentTool('pen');
                }}
                className={`w-6 h-6 rounded-full border-2 flex-shrink-0 transition-transform hover:scale-110 ${currentColor === color && currentTool === 'pen' ? 'border-white scale-125 shadow-lg' : 'border-transparent'}`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>

          {/* Context Actions (Copy/Delete) */}
          {selectedElementId && (
            <div className="flex items-center gap-2 bg-blue-500/10 px-3 py-1 rounded-lg border border-blue-500/20">
              <span className="text-xs text-blue-400 font-bold uppercase mr-2">Selecionado</span>
              <button onClick={handleCopySelected} className="p-1 hover:bg-blue-500/20 rounded text-blue-300" title="Copiar">
                <Icon name="copy" size={16} />
              </button>
              <button onClick={handleDeleteSelected} className="p-1 hover:bg-red-500/20 rounded text-red-300" title="Deletar">
                <Icon name="trash" size={16} />
              </button>
            </div>
          )}

          {/* Zoom and History Actions */}
          <div className="flex items-center gap-2 ml-auto">
            <button 
               onClick={() => setScale(s => Math.max(0.1, s - 0.1))} 
               className="text-gray-400 hover:text-white px-2 text-xs bg-dark/30 rounded"
            >-</button>
            <span className="text-xs text-gray-400 w-10 text-center">{Math.round(scale * 100)}%</span>
            <button 
               onClick={() => setScale(s => Math.min(3, s + 0.1))} 
               className="text-gray-400 hover:text-white px-2 text-xs bg-dark/30 rounded"
            >+</button>

            <div className="h-6 w-px bg-white/10 mx-2" />

            <button onClick={handleUndo} className="p-2 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white" title="Desfazer">
              <Icon name="undo" />
            </button>
            <button onClick={handleClear} className="p-2 hover:bg-red-500/20 rounded-lg text-red-400 hover:text-red-500" title="Limpar">
              <Icon name="trash" />
            </button>
            
            <div className="h-6 w-px bg-white/10 mx-2" />
            
            <button 
              onClick={handleExport}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white text-sm font-semibold flex items-center gap-2 shadow shadow-primary/20"
            >
              <Icon name="arrow-right" size={16} />
              <span className="hidden sm:inline">Avançar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Area Container */}
      <div 
        ref={containerRef}
        className="flex-1 bg-dark/50 rounded-xl overflow-auto border border-white/5 shadow-inner relative flex items-center justify-center p-8"
      >
        <div 
          style={{ 
            width: width * scale, 
            height: height * scale,
            boxShadow: '0 0 40px rgba(0,0,0,0.5)'
          }} 
          className={`transition-all duration-75 relative bg-white ${currentTool === 'select' ? 'cursor-default' : 'cursor-crosshair'}`}
        >
          <canvas
            ref={canvasRef}
            onMouseDown={startInteraction}
            onMouseMove={moveInteraction}
            onMouseUp={endInteraction}
            onMouseLeave={endInteraction}
            onTouchStart={startInteraction}
            onTouchMove={moveInteraction}
            onTouchEnd={endInteraction}
            style={{ width: '100%', height: '100%', touchAction: 'none' }}
            className="block"
          />
        </div>
        
        {elements.length === 0 && !isDrawing && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 text-gray-500 text-xs pointer-events-none bg-black/50 px-2 py-1 rounded">
               Tamanho: {width}x{height}px
            </div>
        )}
      </div>
    </div>
  );
};