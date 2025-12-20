import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { 
  CharacterCard, 
  Connection, 
  ThemeType, 
  DragItem, 
  Position, 
  AnchorPos,
  FieldLabels,
  Drawing,
  BoardMetadata
} from './types';
import { 
  INITIAL_CARDS, 
  INITIAL_CONNECTIONS, 
  GATSBY_CARDS,
  GATSBY_CONNECTIONS,
  THEME_STYLES, 
  THEME_BG_COLORS, 
  THEME_SIZES, 
  CARD_DIMENSIONS, 
  getTagHighlightStyles,
  PLACEHOLDER_PAIRS
} from './constants';
import { Card } from './components/Card';
import ConnectionLine, { getAnchorPos, getBestConnectionAnchors } from './components/ConnectionLine';
import { analyzeBoard, generateCharacterDetails, generateFromTopic } from './services/geminiService';
import { 
  Plus, 
  Sparkles, 
  ZoomIn, 
  ZoomOut, 
  Maximize,
  Layout,
  Book, 
  Library, 
  Folder,
  ChevronDown,
  Trash2,
  X as XIconLucide,
  Link as LinkIcon,
  Tags,
  Check,
  Spline,
  Waypoints,
  GitCommitVertical,
  PenTool,
  Eraser,
  Search,
  ArrowRight,
  HelpCircle,
  Settings2,
  Globe,
  FileText,
  Loader2 as Loader2Lucide,
  Trash
} from 'lucide-react';

const Loader2 = ({ size, className }: { size: number, className?: string }) => <Loader2Lucide size={size} className={`animate-spin ${className || ''}`} />;

const BOARD_ICONS: Record<string, React.ElementType> = {
  'Book': Book,
  'Books': Library,
  'Case Study': Folder,
};

const DEFAULT_LABELS: FieldLabels = {
  name: 'NAME',
  age: 'AGE',
  sex: 'SEX',
  location: 'LOCATION',
  description: 'SHORT DESCRIPTION',
  notes: 'PRIVATE NOTES',
  importance: 'IMPORTANCE'
};

const BOARD_CENTER = 10000;

const CURSOR_MARKER = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='%233b82f6' stroke='white' stroke-width='1.5' stroke-linejoin='round'%3E%3Cpath d='M0 0 L6 0 L8 2 L21 15 L15 21 L2 8 L0 6 Z M2 8 L8 2' /%3E%3C/svg%3E") 0 0, auto`;
const CURSOR_CHALK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='white' stroke='%23555' stroke-width='1'%3E%3Cpath d='M0 0 L6 0 L22 16 L16 22 L0 6 Z'/%3E%3C/svg%3E") 0 0, auto`;
const CURSOR_ERASER_WHITEBOARD = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='32' viewBox='0 0 24 32' fill='%231f2937' stroke='white' stroke-width='1'%3E%3Crect x='1' y='1' width='14' height='30' rx='2'/%3E%3Crect x='4' y='5' width='8' height='22' fill='%23d1d5db' rx='1'/%3E%3C/svg%3E") 0 0, auto`;
const CURSOR_ERASER_CHALKBOARD = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='32' viewBox='0 0 24 32' fill='%23000' stroke='white' stroke-width='1'%3E%3Crect x='1' y='1' width='14' height='30' rx='2'/%3E%3Crect x='3' y='3' width='10' height='26' fill='%23333' rx='1'/%3E%3C/svg%3E") 0 0, auto`;

// Fixed getBezierPoint to correctly calculate both coordinates and return a full Position object
const getBezierPoint = (t: number, p0: Position, p1: Position, p2: Position): Position => {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * p0.x + 2 * mt * t * p1.x + t2 * p2.x,
    y: mt2 * p0.y + 2 * mt * t * p1.y + t2 * p2.y
  };
};

const findNearestT = (pos: Position, p0: Position, p1: Position, p2: Position) => {
  let bestT = 0.5;
  let minDist = Infinity;
  for(let t=0; t<=1; t+=0.01) {
    const p = getBezierPoint(t, p0, p1, p2);
    const d = Math.pow(p.x - pos.x, 2) + Math.pow(p.y - pos.y, 2);
    if(d < minDist) {
      minDist = d;
      bestT = t;
    }
  }
  return bestT;
};

const distanceToSegment = (p: Position, v: Position, w: Position) => {
  const l2 = (v.x - w.x)**2 + (v.y - w.y)**2;
  if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
};

const getOrthogonalPath = (start: Position, end: Position, connId: string) => {
    const seed = connId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const laneOffset = (seed % 60) - 30; 
    const xOffset = (seed % 40) - 20;    
    const midY = ((start.y + end.y) / 2) + laneOffset;
    
    return [
        start,
        { x: start.x + xOffset, y: start.y }, 
        { x: start.x + xOffset, y: midY },    
        { x: end.x + xOffset, y: midY },      
        { x: end.x + xOffset, y: end.y },      
        end                                   
    ];
};

const getPolylineLength = (points: Position[]) => {
    let len = 0;
    for (let i = 0; i < points.length - 1; i++) {
        len += Math.hypot(points[i+1].x - points[i].x, points[i+1].y - points[i].y);
    }
    return len;
};

const getPointOnPolyline = (points: Position[], t: number) => {
    const totalLen = getPolylineLength(points);
    let target = t * totalLen;
    for (let i = 1; i < points.length; i++) {
        const segLen = Math.hypot(points[i].x - points[i-1].x, points[i].y - points[i-1].y);
        if (target <= segLen) {
             const segT = segLen === 0 ? 0 : target / segLen;
             return {
                 x: points[i-1].x + (points[i].x - points[i-1].x) * segT,
                 y: points[i-1].y + (points[i].y - points[i-1].y) * segT
             };
        }
        target -= segLen;
    }
    return points[points.length - 1];
};

const getNearestTOnPolyline = (points: Position[], p: Position) => {
     let bestDist = Infinity;
     let bestT = 0;
     const totalLen = getPolylineLength(points);
     let currentLen = 0;
     for (let i = 0; i < points.length - 1; i++) {
         const p1 = points[i];
         const p2 = points[i+1];
         const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
         let tSeg = 0;
         if (segLen > 0) {
             const dx = p2.x - p1.x;
             const dy = p2.y - p1.y;
             tSeg = ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / (segLen * segLen);
             tSeg = Math.max(0, Math.min(1, tSeg));
         }
         const projX = p1.x + tSeg * (p2.x - p1.x);
         const projY = p1.y + tSeg * (p2.y - p1.y);
         const dist = Math.hypot(p.x - projX, p.y - projY);
         if (dist < bestDist) {
             bestDist = dist;
             bestT = (currentLen + tSeg * segLen) / totalLen;
         }
         currentLen += segLen;
     }
     return bestT;
};

const getConnectionGeometry = (conn: Connection, cards: CharacterCard[], theme: ThemeType, layoutMode: string) => {
    const c1 = cards.find(c => c.id === conn.fromId);
    const c2 = cards.find(c => c.id === conn.toId);
    if (!c1 || !c2) return null;
    const best = getBestConnectionAnchors(c1, c2, theme);
    const start = best.start;
    const end = best.end;
    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;
    const dist = Math.hypot(end.x - start.x, end.y - start.y);
    let droop = layoutMode === 'catenary' ? dist * 0.4 + 20 : Math.min(50, dist * 0.2);
    const control = { x: midX, y: midY + droop };
    return { start, control, end };
};

const getCardDims = (theme: ThemeType, card: CharacterCard) => {
    if (card.isFlipped) return CARD_DIMENSIONS.BACK;
    const dim = theme === ThemeType.WHITEBOARD ? CARD_DIMENSIONS.WHITEBOARD : CARD_DIMENSIONS.FRONT;
    if (!card.imageUrl) return { width: dim.width, height: dim.height * 0.5 };
    return dim;
};

const pointsToPath = (points: Position[]) => {
    if (points.length === 0) return '';
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) path += ` L ${points[i].x} ${points[i].y}`;
    return path;
};

export default function App() {
  const [view, setView] = useState<'intro' | 'board'>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('threadmap-view') : null;
    return (saved as any) || 'intro';
  });

  const [activeBoardId, setActiveBoardId] = useState<string>(() => {
    return (typeof window !== 'undefined' ? localStorage.getItem('threadmap-active-id') : null) || `board-${Date.now()}`;
  });

  const [savedBoards, setSavedBoards] = useState<BoardMetadata[]>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('threadmap-index') : null;
    return saved ? JSON.parse(saved) : [];
  });

  const [cards, setCards] = useState<CharacterCard[]>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(`threadmap-cards-${activeBoardId}`) : null;
    return saved ? JSON.parse(saved) : [];
  });
  const [connections, setConnections] = useState<Connection[]>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(`threadmap-connections-${activeBoardId}`) : null;
    return saved ? JSON.parse(saved) : [];
  });
  const [theme, setTheme] = useState<ThemeType>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(`threadmap-theme-${activeBoardId}`) : null;
    return (saved as ThemeType) || ThemeType.CORKBOARD;
  });
  const [boardTitle, setBoardTitle] = useState(() => (typeof window !== 'undefined' ? localStorage.getItem(`threadmap-title-${activeBoardId}`) : null) || "");
  const [boardIconKey, setBoardIconKey] = useState<string>(() => (typeof window !== 'undefined' ? localStorage.getItem(`threadmap-icon-${activeBoardId}`) : null) || 'Book');
  const [globalLabels, setGlobalLabels] = useState<FieldLabels>(() => {
     const saved = typeof window !== 'undefined' ? localStorage.getItem(`threadmap-labels-${activeBoardId}`) : null;
     return saved ? JSON.parse(saved) : DEFAULT_LABELS;
  });
  const [drawings, setDrawings] = useState<Drawing[]>(() => {
      const saved = typeof window !== 'undefined' ? localStorage.getItem(`threadmap-drawings-${activeBoardId}`) : null;
      return saved ? JSON.parse(saved) : [];
  });
  
  const [toolMode, setToolMode] = useState<'none' | 'draw' | 'erase'>('none');
  const [currentPath, setCurrentPath] = useState<Position[]>([]);
  const [isErasing, setIsErasing] = useState(false);
  const [showClearDrawingsConfirm, setShowClearDrawingsConfirm] = useState(false);
  const [showBoardDropdown, setShowBoardDropdown] = useState(false);
  const [showGroupMenu, setShowGroupMenu] = useState(false);
  const [activeGroupTags, setActiveGroupTags] = useState<string[]>([]);
  const [draftGroupTags, setDraftGroupTags] = useState<string[]>([]);
  
  const [scale, setScale] = useState(0.6);
  const [pan, setPan] = useState<Position>({ x: 0, y: 0 });
  const [layoutMode, setLayoutMode] = useState<'default' | 'hierarchy' | 'catenary'>('catenary');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [focusedCardId, setFocusedCardId] = useState<string | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [editingConnectionId, setEditingConnectionId] = useState<string | null>(null);
  const [dragItem, setDragItem] = useState<DragItem>(null);
  const [connectingFrom, setConnectingFrom] = useState<{id: string, anchor: AnchorPos} | null>(null);
  const [mousePos, setMousePos] = useState<Position>({ x: 0, y: 0 });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  
  const [placeholderIndex, setPlaceholderIndex] = useState(() => Math.floor(Math.random() * PLACEHOLDER_PAIRS.length));

  const [isEditingZoom, setIsEditingZoom] = useState(false);
  const [zoomInputValue, setZoomInputValue] = useState("");
  const zoomInputRef = useRef<HTMLInputElement>(null);

  const boardRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const setScaleDirectly = useCallback((newScale: number) => {
    if (!containerRef.current || cards.length === 0) {
        setScale(Math.max(0.05, Math.min(newScale, 4)));
        return;
    }
    
    const clampedScale = Math.max(0.05, Math.min(newScale, 4));
    const containerW = containerRef.current.clientWidth;
    const containerH = containerRef.current.clientHeight;

    const focusId = selectedCardId || focusedCardId;
    const focusCard = cards.find(c => c.id === focusId) || cards.find(c => c.importance === 1) || cards[0];
    
    if (focusCard) {
        const dims = getCardDims(theme, focusCard);
        const centerX = focusCard.position.x + dims.width / 2;
        const centerY = focusCard.position.y + dims.height / 2;

        const newPanX = (containerW / 2) - (centerX * clampedScale);
        const newPanY = (containerH / 2) - (centerY * clampedScale);

        setScale(clampedScale);
        setPan({ x: newPanX, y: newPanY });
    } else {
        setScale(clampedScale);
    }
  }, [cards, selectedCardId, focusedCardId, theme]);

  useEffect(() => {
    if (activeBoardId) {
      localStorage.setItem('threadmap-view', view);
      localStorage.setItem('threadmap-active-id', activeBoardId);
      localStorage.setItem(`threadmap-cards-${activeBoardId}`, JSON.stringify(cards));
      localStorage.setItem(`threadmap-connections-${activeBoardId}`, JSON.stringify(connections));
      localStorage.setItem(`threadmap-theme-${activeBoardId}`, theme);
      localStorage.setItem(`threadmap-title-${activeBoardId}`, boardTitle);
      localStorage.setItem(`threadmap-icon-${activeBoardId}`, boardIconKey);
      localStorage.setItem(`threadmap-labels-${activeBoardId}`, JSON.stringify(globalLabels));
      localStorage.setItem(`threadmap-drawings-${activeBoardId}`, JSON.stringify(drawings));

      setSavedBoards(prev => {
        const exists = prev.find(b => b.id === activeBoardId);
        const newTitle = boardTitle || "Untitled ThreadMap";
        if (exists) {
          if (exists.title === newTitle && exists.iconKey === boardIconKey) return prev;
          return prev.map(b => b.id === activeBoardId ? { ...b, title: newTitle, iconKey: boardIconKey } : b);
        }
        return [...prev, { id: activeBoardId, title: newTitle, iconKey: boardIconKey }];
      });
    }
  }, [view, activeBoardId, cards, connections, theme, boardTitle, boardIconKey, globalLabels, drawings]);

  useEffect(() => {
    localStorage.setItem('threadmap-index', JSON.stringify(savedBoards));
  }, [savedBoards]);

  useEffect(() => {
      if (theme !== ThemeType.WHITEBOARD && theme !== ThemeType.CHALKBOARD) setToolMode('none');
      if (theme === ThemeType.WHITEBOARD) setDrawings(prev => prev.map(d => ({ ...d, color: '#3b82f6', type: 'marker', width: 10 })));
      else if (theme === ThemeType.CHALKBOARD) setDrawings(prev => prev.map(d => ({ ...d, color: 'rgba(255,255,255,0.85)', type: 'chalk', width: 10 })));
  }, [theme]);

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    cards.forEach(c => c.tags?.forEach(t => tags.add(t)));
    return Array.from(tags).sort();
  }, [cards]);

  const labelPositions = useMemo(() => {
    const positions: Record<string, Position> = {};
    const labelDim = { w: 450, h: 120 }; 

    connections.forEach(conn => {
      if (!conn.label) return;
      const geom = getConnectionGeometry(conn, cards, theme, layoutMode);
      if (geom) {
        const ratio = conn.labelRatio ?? 0.5;
        if (layoutMode === 'hierarchy') {
          const path = getOrthogonalPath(geom.start, geom.end, conn.id);
          positions[conn.id] = getPointOnPolyline(path, ratio);
        } else {
          positions[conn.id] = getBezierPoint(ratio, geom.start, geom.control, geom.end);
        }
      }
    });

    const keys = Object.keys(positions);
    for (let iter = 0; iter < 15; iter++) {
      let moved = false;
      for (let i = 0; i < keys.length; i++) {
        for (let j = i + 1; j < keys.length; j++) {
          const id1 = keys[i], id2 = keys[j];
          const p1 = positions[id1], p2 = positions[id2];
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const absDx = Math.abs(dx);
          const absDy = Math.abs(dy);

          if (absDx < labelDim.w && absDy < labelDim.h) {
            moved = true;
            const overlapX = labelDim.w - absDx;
            const overlapY = labelDim.h - absDy;
            
            if (overlapX < overlapY) {
              const pushX = (overlapX / 2) * (dx >= 0 ? 1 : -1);
              positions[id1].x += pushX;
              positions[id2].x -= pushX;
            } else {
              const pushY = (overlapY / 2) * (dy >= 0 ? 1 : -1);
              positions[id1].y += pushY;
              positions[id2].y -= pushY;
            }
          }
        }
      }
      if (!moved) break;
    }

    return positions;
  }, [connections, cards, theme, layoutMode]);

  const resolveOverlaps = useCallback((currentCards: CharacterCard[]): CharacterCard[] => {
    const MIN_GAP = 60; 
    let cardsCopy = currentCards.map(c => ({ ...c, position: { ...c.position } }));
    
    for (let iter = 0; iter < 50; iter++) {
      let moved = false;
      for (let i = 0; i < cardsCopy.length; i++) {
        for (let j = 0; j < cardsCopy.length; j++) {
          if (i === j) continue;
          
          const c1 = cardsCopy[i];
          const c2 = cardsCopy[j];
          const d1 = getCardDims(theme, c1);
          const d2 = getCardDims(theme, c2);
          
          const centerX1 = c1.position.x + d1.width / 2;
          const centerY1 = c1.position.y + d1.height / 2;
          const centerX2 = c2.position.x + d2.width / 2;
          const centerY2 = c2.position.y + d2.height / 2;

          const dx = centerX2 - centerX1;
          const dy = centerY2 - centerY1;
          
          const dist = Math.hypot(dx, dy) || 1;
          const minDist = (Math.max(d1.width, d1.height) + Math.max(d2.width, d2.height)) / 2.5 + MIN_GAP;

          if (dist < minDist) {
             moved = true;
             const force = (minDist - dist) / dist * 0.3;
             const pushX = dx * force;
             const pushY = dy * force;
             
             const weight1 = c1.importance === 1 ? 0.05 : 1;
             const weight2 = c2.importance === 1 ? 0.05 : 1;
             
             cardsCopy[i].position.x -= pushX * weight1;
             cardsCopy[i].position.y -= pushY * weight1;
             cardsCopy[j].position.x += pushX * weight2;
             cardsCopy[j].position.y += pushY * weight2;
          }
        }
      }
      if (!moved) break;
    }
    return cardsCopy;
  }, [theme]);

  const organizeByImportance = useCallback((currentCards: CharacterCard[]) => {
    if (currentCards.length === 0) return currentCards;
    
    const sortedCards = [...currentCards].sort((a, b) => a.importance - b.importance);
    const groups: Record<number, CharacterCard[]> = {};
    
    sortedCards.forEach(c => { 
      const imp = Math.max(1, Math.min(10, Math.round(c.importance))); 
      if (!groups[imp]) groups[imp] = []; 
      groups[imp].push(c); 
    });

    const protagonist = sortedCards.find(c => c.importance === 1) || sortedCards[0];
    
    const nextCards = currentCards.map(card => {
        const imp = Math.max(1, Math.min(10, Math.round(card.importance)));
        const ringCards = groups[imp];
        const cardIndex = ringCards.indexOf(card);
        const dims = getCardDims(theme, card);
        
        if (card.id === protagonist.id) {
            return { ...card, position: { x: BOARD_CENTER - dims.width / 2, y: BOARD_CENTER - dims.height / 2 } };
        }
        
        const ringSpacing = 700; 
        const radius = (imp - 1) * ringSpacing;
        
        const totalInRing = ringCards.length;
        const rotationOffset = (imp * Math.PI) / 4;
        const angle = ((cardIndex / totalInRing) * (2 * Math.PI)) + rotationOffset - (Math.PI / 2);
        
        return { 
          ...card, 
          position: { 
            x: BOARD_CENTER + radius * Math.cos(angle) - dims.width / 2, 
            y: BOARD_CENTER + radius * Math.sin(angle) - dims.height / 2
          } 
        };
    });

    return resolveOverlaps(nextCards);
  }, [theme, resolveOverlaps]);

  const fitToScreen = useCallback((cardsList: CharacterCard[] = cards, preserveScale: boolean = false) => {
    if (cardsList.length === 0 || !containerRef.current) return;
    
    const containerW = containerRef.current.clientWidth;
    const containerH = containerRef.current.clientHeight;
    if (!containerW || !containerH) return;

    // margin = 50 ensures content is moved 25 pixels in from all sides (25 left + 25 right = 50 total)
    const margin = 50; 
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    
    cardsList.forEach(card => { 
        const d = getCardDims(theme, card); 
        minX = Math.min(minX, card.position.x); 
        minY = Math.min(minY, card.position.y); 
        maxX = Math.max(maxX, card.position.x + d.width); 
        maxY = Math.max(maxY, card.position.y + d.height); 
    });
    
    const contentW = maxX - minX;
    const contentH = maxY - minY;
    
    const centerX = minX + contentW / 2;
    const centerY = minY + contentH / 2;

    let finalScale = scale;
    if (!preserveScale) {
        const scaleW = (containerW - margin) / contentW;
        const scaleH = (containerH - margin) / contentH;
        // Adjusted minimum scale to 0.05 to ensure even very large boards fit with 25px margin
        finalScale = Math.max(0.05, Math.min(1.0, scaleW, scaleH));
        setScale(finalScale);
    }

    setPan({ 
        x: (containerW / 2) - (centerX * finalScale), 
        y: (containerH / 2) - (centerY * finalScale) 
    });
  }, [cards, theme, scale]);

  const handleLayoutConcentric = () => { 
    setLayoutMode('default'); 
    const organized = organizeByImportance(cards);
    setCards(organized); 
    setTimeout(() => fitToScreen(organized), 150); 
  };
  
  const handleLayoutCatenary = () => { 
    setLayoutMode('catenary'); 
    const organized = organizeByImportance(cards);
    setCards(organized); 
    setTimeout(() => fitToScreen(organized), 150); 
  };
  
  const handleLayoutHierarchy = () => {
    setLayoutMode('hierarchy');
    const groups: Record<number, CharacterCard[]> = {};
    cards.forEach(c => { 
        const imp = Math.max(1, Math.min(10, Math.round(c.importance))); 
        if (!groups[imp]) groups[imp] = []; 
        groups[imp].push(c); 
    });
    
    const levels = Object.keys(groups).map(Number).sort((a,b) => a-b);
    const startY = BOARD_CENTER, newCards = [...cards];
    
    const colGap = 400; 
    const rowGap = 600; 
    
    levels.forEach((level, rowIndex) => {
        const levelCards = groups[level];
        const cardW = CARD_DIMENSIONS.FRONT.width;
        const cardH = CARD_DIMENSIONS.FRONT.height;
        
        const rowWidth = levelCards.length * cardW + (levelCards.length - 1) * colGap;
        const startX = BOARD_CENTER - rowWidth / 2;
        
        levelCards.forEach((card, colIndex) => {
             const idx = newCards.findIndex(c => c.id === card.id);
             if (idx !== -1) {
                 newCards[idx] = { 
                    ...newCards[idx], 
                    position: { 
                        x: startX + colIndex * (cardW + colGap), 
                        y: startY + rowIndex * (cardH + rowGap) 
                    } 
                };
             }
        });
    });
    
    const spaced = resolveOverlaps(newCards); 
    setCards(spaced); 
    setTimeout(() => fitToScreen(spaced), 200);
  };

  const handleLayoutAuto = () => { 
    const organized = organizeByImportance(cards);
    setCards(organized); 
    setTimeout(() => fitToScreen(organized), 150); 
  };
  
  const handleFitToScreenOrganized = () => {
    const organized = organizeByImportance(cards);
    setCards(organized);
    fitToScreen(organized, true);
  };
  
  useEffect(() => {
    if (view === 'board' && !hasLoaded && containerRef.current?.clientWidth) {
      if (cards.length > 0) {
          const organized = organizeByImportance(cards);
          setCards(organized);
          setTimeout(() => fitToScreen(organized), 300);
      } else {
          setPan({ 
            x: containerRef.current.clientWidth / 2 - BOARD_CENTER * 0.6, 
            y: containerRef.current.clientHeight / 2 - BOARD_CENTER * 0.6 
          });
      }
      setHasLoaded(true);
    }
  }, [hasLoaded, view, organizeByImportance, fitToScreen]);

  const addCard = () => {
    const id = `char-${Date.now()}`, cardWidth = CARD_DIMENSIONS.FRONT.width, cardHeight = CARD_DIMENSIONS.FRONT.height;
    const x = containerRef.current ? (containerRef.current.clientWidth / 2 - pan.x) / scale - cardWidth/2 : BOARD_CENTER;
    const y = containerRef.current ? (containerRef.current.clientHeight / 2 - pan.y) / scale - cardHeight/2 : BOARD_CENTER;
    const newCard: CharacterCard = { id, name: "New Character", age: "", sex: "", location: "", description: "", notes: "", imageUrl: "", importance: 5, pinColor: '#ef4444', position: { x, y }, isFlipped: true, tags: [], customFields: [] };
    setCards(prev => [...prev, newCard]);
    setFocusedCardId(id);
    setTimeout(() => focusOnCard(newCard), 100);
  };

  const deleteCard = (id: string) => { setCards(cards.filter(c => c.id !== id)); setConnections(connections.filter(c => c.fromId !== id && c.toId !== id)); if (focusedCardId === id) setFocusedCardId(null); };
  const deleteConnection = (id: string) => { setConnections(prev => prev.filter(c => c.id !== id)); if (selectedConnectionId === id) setSelectedConnectionId(null); if (editingConnectionId === id) setEditingConnectionId(null); };
  const updateConnection = (id: string, updates: Partial<Connection>) => setConnections(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
  
  const focusOnCard = (card: CharacterCard) => {
    const headerOffset = 64, padding = 100, avH = window.innerHeight - headerOffset - padding, avW = window.innerWidth - padding;
    const cW = CARD_DIMENSIONS.BACK.width, cH = CARD_DIMENSIONS.BACK.height;
    let ts = Math.min(avH / cH, avW / cW, 1.2);
    setScale(ts);
    setPan({ x: window.innerWidth / 2 - (card.position.x + cW / 2) * ts, y: headerOffset + avH / 2 - (card.position.y + cH / 2) * ts });
  };
  
  const handleCardDoubleClick = (id: string) => { setFocusedCardId(id); const card = cards.find(c => c.id === id); if (card) focusOnCard(card); };
  const updateCard = (id: string, updates: Partial<CharacterCard>) => {
    setCards(prev => {
        const nc = prev.map(c => c.id === id ? { ...c, ...updates } : c);
        if (updates.isFlipped === true) { const card = nc.find(c => c.id === id); if (card) setTimeout(() => focusOnCard(card), 10); }
        return nc;
    });
  };
  const handleCardClose = useCallback(() => { setFocusedCardId(null); setTimeout(() => fitToScreen(), 200); }, [fitToScreen]);
  const handleConnectStart = (id: string, anchor: AnchorPos) => { setConnectingFrom({ id, anchor }); setSelectedCardId(null); setEditingConnectionId(null); };
  const handleConnectEnd = (toId: string, toAnchor: AnchorPos) => {
    if (connectingFrom && connectingFrom.id !== toId && !connections.some(c => (c.fromId === connectingFrom.id && c.toId === toId) || (c.fromId === toId && c.toId === connectingFrom.id))) {
      setConnections([...connections, { id: `conn-${Date.now()}`, fromId: connectingFrom.id, toId, fromAnchor: connectingFrom.anchor, toAnchor, color: '#ef4444', strength: 1 }]);
    }
    setConnectingFrom(null);
  };
  
  const eraseDrawingsAt = useCallback((pos: Position) => {
      const radius = 20 / scale;
      setDrawings(prev => prev.filter(d => d.points.length === 1 ? Math.hypot(d.points[0].x - pos.x, d.points[0].y - pos.y) > radius : !d.points.some((p, i) => i < d.points.length - 1 && distanceToSegment(pos, p, d.points[i+1]) <= radius)));
  }, [scale]);

  const handleBoardMouseDown = (e: React.MouseEvent) => {
    setShowBoardDropdown(false); setShowGroupMenu(false);
    if (toolMode === 'draw') { if (boardRef.current) { const rect = boardRef.current.getBoundingClientRect(); setCurrentPath([{ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale }]); } return; }
    if (toolMode === 'erase') { setIsErasing(true); if (boardRef.current) { const rect = boardRef.current.getBoundingClientRect(); eraseDrawingsAt({ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale }); } return; }
    if (e.target === boardRef.current || e.target === containerRef.current || (e.target as HTMLElement).id === 'board-overlay') {
      if (cards.some(c => c.isFlipped)) { setCards(prev => prev.map(c => ({ ...c, isFlipped: false }))); handleCardClose(); return; }
      if (focusedCardId) { handleCardClose(); return; }
      setSelectedCardId(null); setSelectedConnectionId(null); setEditingConnectionId(null);
      setDragItem({ type: 'BOARD', startX: e.clientX, startY: e.clientY, initialPan: { ...pan } });
    }
  };
  
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (boardRef.current) {
      const rect = boardRef.current.getBoundingClientRect(), mx = (e.clientX - rect.left) / scale, my = (e.clientY - rect.top) / scale;
      setMousePos({ x: mx, y: my });
      if (toolMode === 'draw' && currentPath.length > 0) { setCurrentPath(p => [...p, { x: mx, y: my }]); return; }
      if (toolMode === 'erase' && isErasing) { eraseDrawingsAt({ x: mx, y: my }); return; }
    }
    if (!dragItem) return;
    if (dragItem.type === 'BOARD') setPan({ x: dragItem.initialPan.x + e.clientX - dragItem.startX, y: dragItem.initialPan.y + e.clientY - dragItem.startY });
    else if (dragItem.type === 'CARD') {
      const rect = boardRef.current!.getBoundingClientRect();
      const x = (e.clientX - rect.left) / scale - dragItem.offsetX;
      let y = (e.clientY - rect.top) / scale - dragItem.offsetY;
      setCards(prev => prev.map(c => c.id === dragItem.id ? { ...c, position: { x, y: Math.max((70 - pan.y) / scale, y) } } : c));
    } else if (dragItem.type === 'LABEL') {
        const rect = boardRef.current!.getBoundingClientRect(), mx = (e.clientX - rect.left) / scale, my = (e.clientY - rect.top) / scale;
        const conn = connections.find(c => c.id === dragItem.connectionId);
        if (conn) {
             const geom = getConnectionGeometry(conn, cards, theme, layoutMode);
             if (geom) {
                 const t = layoutMode === 'hierarchy' ? getNearestTOnPolyline(getOrthogonalPath(geom.start, geom.end, conn.id), { x: mx, y: my }) : findNearestT({ x: mx, y: my }, geom.start, geom.control, geom.end);
                 setConnections(prev => prev.map(c => c.id === dragItem.connectionId ? { ...c, labelRatio: t } : c));
             }
        }
    }
  }, [dragItem, scale, pan, cards, connections, theme, toolMode, currentPath, isErasing, eraseDrawingsAt, layoutMode]);

  const handleMouseUp = () => {
    if (toolMode === 'draw' && currentPath.length > 1) setDrawings(prev => [...prev, { id: `draw-${Date.now()}`, points: currentPath, color: theme === ThemeType.WHITEBOARD ? '#3b82f6' : 'rgba(255,255,255,0.85)', width: 10, type: theme === ThemeType.WHITEBOARD ? 'marker' : 'chalk' }]);
    setCurrentPath([]); setIsErasing(false); setDragItem(null); setConnectingFrom(null);
  };

  const handleZoomCommit = () => {
    const val = parseFloat(zoomInputValue);
    if (!isNaN(val)) setScaleDirectly(val / 100);
    setIsEditingZoom(false);
  };

  const handleAnalyze = async () => { setIsAnalyzing(true); setAiAnalysis(await analyzeBoard(cards, connections)); setIsAnalyzing(false); };
  
  const handleSwitchBoard = (boardId: string) => {
    setActiveBoardId(boardId); setShowBoardDropdown(false);
    const c = localStorage.getItem(`threadmap-cards-${boardId}`),
          con = localStorage.getItem(`threadmap-connections-${boardId}`),
          th = localStorage.getItem(`threadmap-theme-${boardId}`),
          ti = localStorage.getItem(`threadmap-title-${boardId}`),
          ic = localStorage.getItem(`threadmap-icon-${boardId}`),
          lab = localStorage.getItem(`threadmap-labels-${boardId}`),
          dr = localStorage.getItem(`threadmap-drawings-${boardId}`);
    
    setCards(c ? JSON.parse(c) : []); 
    setConnections(con ? JSON.parse(con) : []); 
    setTheme((th as ThemeType) || ThemeType.CORKBOARD); 
    setBoardTitle(ti || ""); 
    setBoardIconKey(ic || "Book"); 
    setGlobalLabels(lab ? JSON.parse(lab) : DEFAULT_LABELS); 
    setDrawings(dr ? JSON.parse(dr) : []); 
    setHasLoaded(false);
  };

  const handleDeleteBoard = (e: React.MouseEvent, boardId: string) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this ThreadMap?")) {
      setSavedBoards(prev => prev.filter(b => b.id !== boardId));
      localStorage.removeItem(`threadmap-cards-${boardId}`);
      localStorage.removeItem(`threadmap-connections-${boardId}`);
      localStorage.removeItem(`threadmap-theme-${boardId}`);
      localStorage.removeItem(`threadmap-title-${boardId}`);
      localStorage.removeItem(`threadmap-icon-${boardId}`);
      localStorage.removeItem(`threadmap-labels-${boardId}`);
      localStorage.removeItem(`threadmap-drawings-${boardId}`);
      if (activeBoardId === boardId) {
        setView('intro');
      }
    }
  };

  const handleCreateNewBoard = async () => {
    const finalTitle = boardTitle.trim() || "Untitled ThreadMap";
    setBoardTitle(finalTitle);

    if (importUrl.trim()) {
      setIsImporting(true);
      try {
        const data = await generateFromTopic(importUrl);
        if (data) {
          const newId = `board-import-${Date.now()}`;
          setActiveBoardId(newId);
          const organized = organizeByImportance(data.cards);
          setCards(organized);
          setConnections(data.connections);
          setDrawings([]);
          setView('board');
          setHasLoaded(false);
          setLayoutMode('catenary');
          setTimeout(() => fitToScreen(organized), 350);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsImporting(false);
      }
    } else {
      const newId = `board-${Date.now()}`;
      setActiveBoardId(newId);
      setCards([]);
      setConnections([]);
      setDrawings([]);
      setView('board');
      setHasLoaded(false);
      setShowHelpModal(true);
    }
  };

  const handleStartMonteCristoExample = () => { 
    const newId = `board-example-mc-${Date.now()}`;
    const organized = organizeByImportance(INITIAL_CARDS); 
    setActiveBoardId(newId); 
    setCards(organized); 
    setConnections(INITIAL_CONNECTIONS); 
    setDrawings([]); 
    setBoardTitle("The Count of Monte Cristo"); 
    setBoardIconKey("Book"); 
    setTheme(ThemeType.CORKBOARD); 
    setView('board'); 
    setHasLoaded(false); 
    setLayoutMode('catenary');
    setTimeout(() => fitToScreen(organized), 300); 
  };

  const handleStartGatsbyExample = () => {
    const newId = `board-example-gatsby-${Date.now()}`;
    const organized = organizeByImportance(GATSBY_CARDS);
    setActiveBoardId(newId);
    setCards(organized);
    setConnections(GATSBY_CONNECTIONS);
    setDrawings([]);
    setBoardTitle("The Great Gatsby");
    setBoardIconKey("Books");
    setTheme(ThemeType.CORKBOARD);
    setView('board');
    setHasLoaded(false);
    setLayoutMode('catenary');
    setTimeout(() => fitToScreen(organized), 300);
  };
  
  const isPatternTheme = THEME_SIZES[theme] !== 'cover';
  const cursorStyle = toolMode === 'draw' ? (theme === ThemeType.WHITEBOARD ? CURSOR_MARKER : CURSOR_CHALK) : toolMode === 'erase' ? (theme === ThemeType.WHITEBOARD ? CURSOR_ERASER_WHITEBOARD : CURSOR_ERASER_CHALKBOARD) : undefined;

  const getToolBtnClass = (isActive: boolean) => {
      const isWhiteboardStyle = theme === ThemeType.WHITEBOARD || layoutMode === 'hierarchy';
      if (isWhiteboardStyle) return `p-3 rounded-lg shadow-lg border-2 transition-all ${isActive ? 'bg-blue-800 border-blue-900 text-white' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`;
      return `p-3 rounded-lg shadow-lg border-2 transition-all ${isActive ? 'bg-gray-700 border-white text-white' : 'bg-gray-800 border-gray-600 text-gray-400'}`;
  };

  const isEditingCard = useMemo(() => cards.some(c => c.isFlipped), [cards]);

  const visibleSavedBoards = useMemo(() => {
    // Strictly filter out "Untitled ThreadMap" and empty titles
    return savedBoards.filter(b => b.title && b.title !== "Untitled ThreadMap");
  }, [savedBoards]);

  if (view === 'intro') {
    return (
      <div className="h-screen w-screen bg-gray-900 flex flex-col items-center justify-start p-6 overflow-y-auto no-scrollbar font-sans text-white">
        <div className="max-w-4xl w-full py-12 space-y-16">
          <div className="text-center space-y-6">
            <div className="flex flex-col items-center gap-6">
                <div className="p-6 bg-red-600 rounded-3xl shadow-2xl shadow-red-900/30 ring-8 ring-red-500/10">
                    <Waypoints size={64} className="text-white" />
                </div>
                <h1 className="text-8xl font-black tracking-tighter text-white">ThreadMap</h1>
            </div>
            <p className="text-2xl text-gray-400 font-medium max-w-2xl mx-auto leading-relaxed italic">
              Connect the threads of your narrative. Visualize characters, plots, and complex relationships in a dynamic workspace.
            </p>
          </div>

          <div className="bg-white text-gray-900 rounded-[3rem] border border-gray-200 p-12 shadow-3xl space-y-10 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
              <Settings2 size={120} />
            </div>
            
            <h3 className="text-3xl font-black flex items-center gap-3 tracking-tight border-b pb-6 border-gray-100">
                <Settings2 className="text-red-500" size={32} /> Initialize Your ThreadMap
            </h3>
            
            <div className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div>
                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest block mb-3 px-1">BOARD TITLE</label>
                        <input 
                            value={boardTitle} 
                            onChange={e => setBoardTitle(e.target.value)} 
                            className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-5 py-4 focus:border-red-500 focus:bg-white outline-none transition-all text-lg font-bold" 
                            placeholder={PLACEHOLDER_PAIRS[placeholderIndex].title} 
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-black text-gray-400 uppercase tracking-widest block mb-3 px-1">ICON</label>
                            <div className="flex gap-2">
                                {Object.entries(BOARD_ICONS).map(([k, I]) => (
                                    <button 
                                        key={k} 
                                        onClick={() => setBoardIconKey(k)} 
                                        className={`flex-1 p-4 rounded-xl border-2 transition-all flex items-center justify-center ${boardIconKey === k ? 'bg-red-600 border-red-500 text-white shadow-lg' : 'bg-gray-50 border-gray-100 text-gray-400 hover:bg-gray-100'}`}
                                    >
                                        <I size={22} />
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <label className="text-xs font-black text-gray-400 uppercase tracking-widest block mb-3 px-1">THEME</label>
                            <select 
                                value={theme} 
                                onChange={e => setTheme(e.target.value as ThemeType)} 
                                className="w-full bg-gray-50 border-2 border-gray-100 rounded-xl px-4 py-4 outline-none text-sm font-bold focus:border-red-500 h-[58px]"
                            >
                                <option value={ThemeType.CORKBOARD}>Corkboard</option>
                                <option value={ThemeType.WHITEBOARD}>Whiteboard</option>
                                <option value={ThemeType.CHALKBOARD}>Chalkboard</option>
                            </select>
                        </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div>
                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest block mb-3 px-1">AI GENERATOR / URL IMPORT</label>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                                <Globe size={20} className="text-gray-400" />
                            </div>
                            <input 
                                value={importUrl} 
                                onChange={e => setImportUrl(e.target.value)} 
                                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl pl-12 pr-5 py-4 focus:border-blue-500 focus:bg-white outline-none transition-all font-medium text-sm h-[58px]" 
                                placeholder={PLACEHOLDER_PAIRS[placeholderIndex].topic} 
                            />
                        </div>
                        <p className="text-[11px] text-gray-400 mt-3 px-2 font-medium leading-tight">
                          Provide a topic or website to automatically populate your map with AI-generated connections. Aim for two-word relationship labels.
                        </p>
                    </div>

                    <button 
                        onClick={handleCreateNewBoard} 
                        disabled={isImporting} 
                        className="w-full py-5 bg-gray-900 text-white rounded-2xl font-black text-xl hover:bg-red-600 transition-all flex items-center justify-center gap-3 shadow-2xl active:scale-[0.98] disabled:opacity-50"
                    >
                        {isImporting ? <Loader2 size={24} /> : <FileText size={24} />}
                        {isImporting ? 'Constructing...' : 'Create ThreadMap'}
                    </button>
                  </div>
                </div>
            </div>
          </div>

          {visibleSavedBoards.length > 0 && (
            <div className="space-y-6">
              <label className="text-xs font-black text-gray-500 uppercase tracking-[0.3em] block text-center">My Saved ThreadMaps</label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleSavedBoards.map(board => {
                  const BoardIcon = BOARD_ICONS[board.iconKey || 'Case Study'] || Folder;
                  return (
                    <div key={board.id} className="group relative flex items-center gap-4 p-4 bg-gray-800/40 hover:bg-gray-800/60 border border-gray-700/50 rounded-2xl transition-all cursor-pointer" onClick={() => { handleSwitchBoard(board.id); setView('board'); }}>
                      <div className="p-3 bg-gray-700/50 rounded-xl text-gray-400 group-hover:text-red-500 group-hover:bg-red-500/10 transition-colors">
                        <BoardIcon size={20} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold truncate text-gray-200">{board.title}</div>
                      </div>
                      <button 
                        onClick={(e) => handleDeleteBoard(e, board.id)}
                        className="p-2 text-gray-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                        title="Delete board"
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-6">
              <label className="text-xs font-black text-gray-500 tracking-[0.3em] block text-center">EXAMPLES</label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <button onClick={handleStartMonteCristoExample} className="group p-6 bg-gray-800/80 hover:bg-gray-800 border border-gray-700 hover:border-red-500 rounded-[2rem] flex items-center gap-6 transition-all hover:scale-[1.03] active:scale-95 text-left shadow-xl">
                      <div className="w-16 h-16 rounded-2xl bg-red-600/20 flex items-center justify-center text-red-400 group-hover:bg-red-600 group-hover:text-white transition-all">
                          <Book size={32} />
                      </div>
                      <div className="flex-1">
                          <div className="font-black text-white text-xl">Monte Cristo</div>
                          <div className="text-sm text-gray-500 leading-relaxed mt-1">A classic tale of revenge and multiple identities.</div>
                      </div>
                      <ArrowRight className="text-gray-700 group-hover:text-white transition-colors" />
                  </button>

                  <button onClick={handleStartGatsbyExample} className="group p-6 bg-gray-800/80 hover:bg-gray-800 border border-gray-700 hover:border-yellow-500 rounded-[2rem] flex items-center gap-6 transition-all hover:scale-[1.03] active:scale-95 text-left shadow-xl">
                      <div className="w-16 h-16 rounded-2xl bg-yellow-600/20 flex items-center justify-center text-yellow-400 group-hover:bg-yellow-600 group-hover:text-white transition-all">
                          <Library size={32} />
                      </div>
                      <div className="flex-1">
                          <div className="font-black text-white text-xl">The Great Gatsby</div>
                          <div className="text-sm text-gray-500 leading-relaxed mt-1">A tragic Long Island mystery of obsession and status.</div>
                      </div>
                      <ArrowRight className="text-gray-700 group-hover:text-white transition-colors" />
                  </button>
              </div>
          </div>

          <footer className="text-center pt-12 pb-6 opacity-30 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
              © 2025 ThreadMap by Chris Adkins
          </footer>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-gray-900 text-white font-sans">
      <header className="h-14 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-4 z-50 shadow-md flex-none">
        <div className="flex items-center gap-4 relative">
          <div className="relative">
            <button onClick={() => setShowBoardDropdown(!showBoardDropdown)} className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-700 rounded-lg transition-colors group max-w-[600px]">
              <div className="flex flex-col items-start overflow-hidden">
                <span className="text-xs font-black text-red-500 uppercase tracking-widest leading-none mb-1">ThreadMap</span>
                <span className="text-lg font-bold truncate w-full text-left">{boardTitle || "Untitled ThreadMap"}</span>
              </div>
              <ChevronDown size={16} className={`text-gray-500 group-hover:text-white transition-transform ${showBoardDropdown ? 'rotate-180' : ''}`} />
            </button>
            {showBoardDropdown && (
              <div className="absolute top-14 left-0 w-80 bg-gray-800 border border-gray-700 rounded-xl shadow-2xl z-[100] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                <div className="p-2 border-b border-gray-700 bg-gray-900/80">
                  <button onClick={() => { setView('intro'); setBoardTitle(""); setShowBoardDropdown(false); setPlaceholderIndex(Math.floor(Math.random() * PLACEHOLDER_PAIRS.length)); }} className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-lg">
                    <Plus size={16} />Create New ThreadMap
                  </button>
                </div>
                <div className="p-3 border-b border-gray-700 bg-gray-800">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1.5 block">Title</label>
                  <input value={boardTitle} maxLength={160} onChange={(e) => setBoardTitle(e.target.value)} className="w-full bg-gray-900/50 text-sm font-bold outline-none border border-gray-600 focus:border-red-500 rounded px-2 py-1.5 transition-colors" placeholder="ThreadMap Title..." />
                </div>
                <div className="p-2 max-h-64 overflow-y-auto no-scrollbar bg-gray-800/50">
                  <div className="px-2 py-1 text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Switch ThreadMap</div>
                  {visibleSavedBoards.length === 0 ? (
                    <div className="p-2 text-xs text-gray-500 italic">No other ThreadMaps found.</div>
                  ) : (
                    visibleSavedBoards.map(b => {
                      const IconComp = (b.iconKey && BOARD_ICONS[b.iconKey]) ? BOARD_ICONS[b.iconKey] : Folder;
                      const isActive = b.id === activeBoardId;
                      return (
                        <div key={b.id} className="flex items-center group/item">
                          <button onClick={() => handleSwitchBoard(b.id)} className={`flex-1 text-left px-3 py-2 rounded-l-lg text-sm transition-colors flex items-center gap-2 ${isActive ? 'bg-gray-700 text-white' : 'text-gray-300 hover:bg-gray-700'}`}>
                            <IconComp size={14} className={`${isActive ? 'text-red-500' : 'text-gray-500'} group-hover/item:text-red-400`} />
                            <span className="truncate flex-1">{b.title}</span>
                            {isActive && <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-sm shadow-red-900/50" />}
                          </button>
                          <button onClick={(e) => handleDeleteBoard(e, b.id)} className="px-2 py-2 bg-gray-800 hover:bg-red-900/30 text-gray-600 hover:text-red-500 rounded-r-lg transition-colors border-l border-gray-700 opacity-0 group-hover/item:opacity-100">
                            <Trash size={14} />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
           <select value={theme} onChange={(e) => setTheme(e.target.value as ThemeType)} className="bg-gray-700 text-sm rounded px-2 py-1 outline-none"><option value={ThemeType.CORKBOARD}>Corkboard</option><option value={ThemeType.WHITEBOARD}>Whiteboard</option><option value={ThemeType.CHALKBOARD}>Chalkboard</option></select>
           <div className="h-6 w-px bg-gray-600 mx-2" />
           <div className="relative"><button onClick={() => setShowGroupMenu(!showGroupMenu)} className={`p-2 hover:bg-gray-700 rounded text-gray-400 hover:text-white flex items-center gap-1 ${showGroupMenu ? 'bg-gray-700 text-white' : ''}`}><Tags size={18} /><span className="text-xs font-medium hidden sm:inline">Tags</span><ChevronDown size={12} /></button>{showGroupMenu && <div className="absolute top-10 right-0 w-64 bg-white text-gray-900 rounded-lg shadow-xl border border-gray-200 z-[60] flex flex-col"><div className="p-3 border-b bg-gray-50 rounded-t-lg font-bold text-xs text-gray-500 uppercase">Select Tags</div><div className="p-2 max-h-60 overflow-y-auto">{availableTags.length === 0 ? <div className="text-sm text-gray-400 p-2 text-center">No tags</div> : availableTags.map(t => <div key={t} className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded cursor-pointer" onClick={() => setDraftGroupTags(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t])}><div className={`w-4 h-4 border rounded flex items-center justify-center shrink-0 ${draftGroupTags.includes(t) ? 'bg-blue-600 border-blue-600' : 'border-gray-300'}`}>{draftGroupTags.includes(t) && <Check size={10} className="text-white" />}</div><div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: getTagHighlightStyles(t).bg }} /><span className="text-sm font-medium">{t}</span></div>)}</div><div className="p-3 border-t bg-gray-50 flex justify-between"><button onClick={() => { setActiveGroupTags([]); setDraftGroupTags([]); setShowGroupMenu(false); }} className="text-xs text-gray-500">Clear</button><button onClick={() => { setActiveGroupTags(draftGroupTags); setShowGroupMenu(false); }} className="px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded">Apply</button></div></div>}</div>
           <button onClick={handleLayoutCatenary} className="p-2 hover:bg-gray-700 rounded text-gray-400 hover:text-white" title="Yarn View"><Spline size={18} /></button>
           <button onClick={handleLayoutConcentric} className="p-2 hover:bg-gray-700 rounded text-gray-400 hover:text-white" title="Mesh Layout"><Waypoints size={18} /></button>
           <button onClick={handleLayoutHierarchy} className="p-2 hover:bg-gray-700 rounded text-gray-400 hover:text-white" title="Hierarchy Layout"><GitCommitVertical size={18} /></button>
           <div className="h-6 w-px bg-gray-600 mx-2" />
           <button onClick={() => handleLayoutAuto()} className="p-2 hover:bg-gray-700 rounded text-gray-400 hover:text-white" title="Auto-Space"><Layout size={18} /></button>
           <button onClick={handleFitToScreenOrganized} className="p-2 hover:bg-gray-700 rounded text-gray-400 hover:text-white" title="Fit to Screen"><Maximize size={18} /></button>
           <div className="h-6 w-px bg-gray-600 mx-2" />
           <button onClick={() => setScaleDirectly(scale - 0.1)} className="p-2 hover:bg-gray-700 rounded"><ZoomOut size={18} /></button>
           {isEditingZoom ? (
             <input ref={zoomInputRef} value={zoomInputValue} onChange={(e) => setZoomInputValue(e.target.value)} onBlur={handleZoomCommit} onKeyDown={(e) => e.key === 'Enter' && handleZoomCommit()} className="bg-gray-700 text-xs text-white w-12 text-center rounded outline-none border border-blue-500" autoFocus />
           ) : (
             <button onClick={() => { setIsEditingZoom(true); setZoomInputValue(Math.round(scale * 100).toString()); }} className="text-xs text-gray-400 w-12 text-center hover:text-white">{Math.round(scale * 100)}%</button>
           )}
           <button onClick={() => setScaleDirectly(scale + 0.1)} className="p-2 hover:bg-gray-700 rounded"><ZoomIn size={18} /></button>
           <div className="h-6 w-px bg-gray-600 mx-2" />
           <button onClick={() => setShowHelpModal(true)} className="p-2 hover:bg-gray-700 rounded text-gray-400 hover:text-white" title="Help"><HelpCircle size={18} /></button>
           <button onClick={handleAnalyze} disabled={isAnalyzing} className={`flex items-center gap-2 px-3 py-1.5 rounded text-sm font-semibold ${isAnalyzing ? 'bg-purple-900 text-purple-300' : 'bg-purple-600 text-white'}`}><Sparkles size={16} />{isAnalyzing ? 'Analyzing...' : 'Assistant'}</button>
        </div>
      </header>
      <main ref={containerRef} className={`flex-1 relative overflow-hidden ${dragItem?.type === 'BOARD' ? 'cursor-grabbing' : 'cursor-grab'}`} onMouseDown={handleBoardMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} style={{ backgroundColor: THEME_BG_COLORS[theme], backgroundImage: theme !== ThemeType.CUSTOM ? THEME_STYLES[theme] : undefined, backgroundSize: isPatternTheme ? `${20 * scale}px ${20 * scale}px` : 'cover', backgroundPosition: isPatternTheme ? `${pan.x}px ${pan.y}px` : 'center', backgroundRepeat: isPatternTheme ? 'repeat' : 'no-repeat', cursor: cursorStyle }}>
        <div ref={boardRef} className="absolute inset-0 w-[20000px] h-[20000px] origin-top-left" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }}>
             {isEditingCard && (
               <div 
                 id="board-overlay"
                 className="absolute inset-0 bg-black/40 z-[1500] transition-opacity duration-300 pointer-events-auto" 
                 style={{ width: '20000px', height: '20000px' }}
               />
             )}
             
             <svg className="absolute top-0 left-0 w-full h-full pointer-events-none z-0">
               {connections.map(c => {
                 const from = cards.find(x => x.id === c.fromId), to = cards.find(x => x.id === c.toId);
                 return from && to ? <ConnectionLine key={c.id} connection={c} startCard={from} endCard={to} theme={theme} isSelected={selectedConnectionId === c.id} onSelect={setSelectedConnectionId} onDelete={deleteConnection} labelCenter={labelPositions[c.id]} onLabelMouseDown={(e, id) => { e.stopPropagation(); setSelectedConnectionId(id); setDragItem({ type: 'LABEL', connectionId: id }); }} onEdit={setEditingConnectionId} renderLabel={false} variant={layoutMode === 'hierarchy' ? 'straight' : (layoutMode === 'catenary' ? 'catenary' : 'default')} /> : null;
               })}
               {connectingFrom && (() => {
                 const card = cards.find(c => c.id === connectingFrom.id); if (!card) return null;
                 const d = getCardDims(theme, card), sp = { x: card.position.x + d.width / 2, y: connectingFrom.anchor === 'top' ? card.position.y + 4 : card.position.y + d.height - 4 };
                 return <path d={`M ${sp.x} ${sp.y} L ${mousePos.x} ${mousePos.y}`} stroke="rgba(239, 68, 68, 0.5)" strokeWidth="1" strokeDasharray="5,5" fill="none" />;
               })()}
            </svg>
            {cards.map(card => <Card key={card.id} card={card} connections={connections} theme={theme} activeGroupTags={activeGroupTags} globalLabels={globalLabels} onLabelUpdate={setGlobalLabels} isSelected={selectedCardId === card.id} isFocused={focusedCardId === card.id} onUpdate={updateCard} onDelete={deleteCard} onGenerate={generateCharacterDetails} onMouseDown={(e, id) => { e.stopPropagation(); setSelectedCardId(id); const rect = boardRef.current!.getBoundingClientRect(); setDragItem({ type: 'CARD', id, offsetX: (e.clientX - rect.left) / scale - card.position.x, offsetY: (e.clientY - rect.top) / scale - card.position.y }); }} onDoubleClick={handleCardDoubleClick} onConnectStart={handleConnectStart} onConnectEnd={handleConnectEnd} onClose={handleCardClose} scale={scale} />)}
            <svg className="absolute top-0 left-0 w-full h-full pointer-events-none z-[800]">
               {connections.map(c => {
                 const from = cards.find(x => x.id === c.fromId), to = cards.find(x => x.id === c.toId);
                 return from && to ? <ConnectionLine key={c.id} connection={c} startCard={from} endCard={to} theme={theme} isSelected={selectedConnectionId === c.id} onSelect={setSelectedConnectionId} onDelete={deleteConnection} labelCenter={labelPositions[c.id]} onLabelMouseDown={(e, id) => { e.stopPropagation(); setSelectedConnectionId(id); setDragItem({ type: 'LABEL', connectionId: id }); }} onEdit={setEditingConnectionId} renderLine={false} variant={layoutMode === 'hierarchy' ? 'straight' : (layoutMode === 'catenary' ? 'catenary' : 'default')} /> : null;
               })}
            </svg>
            <svg className="absolute top-0 left-0 w-full h-full pointer-events-none z-[9999]"><defs><filter id="chalk-filter" x="-50%" y="-50%" width="200%" height="200%"><feTurbulence type="fractalNoise" baseFrequency="1.5" numOctaves="3" result="noise" /><feDisplacementMap in="SourceGraphic" in2="noise" scale="2" xChannelSelector="R" yChannelSelector="G" result="displaced" /><feGaussianBlur in="displaced" stdDeviation="0.5" /></filter></defs>{drawings.map(d => <path key={d.id} d={pointsToPath(d.points)} stroke={d.color} strokeWidth={d.width} fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ filter: d.type === 'chalk' ? 'url(#chalk-filter) drop-shadow(0px 0px 2px rgba(255,255,255,0.4))' : 'none' }} />)}{currentPath.length > 0 && <path d={pointsToPath(currentPath)} stroke={theme === ThemeType.WHITEBOARD ? '#3b82f6' : 'rgba(255,255,255,0.85)'} strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ filter: theme === ThemeType.CHALKBOARD ? 'url(#chalk-filter) drop-shadow(0px 0px 2px rgba(255,255,255,0.4))' : 'none' }} />}</svg>
        </div>
        
        <div className="absolute bottom-6 right-6 flex gap-3 z-50">
            <button 
                onClick={addCard} 
                className="p-3 rounded-lg shadow-lg border-2 bg-red-600 border-red-700 text-white transition-all hover:bg-red-700 flex items-center justify-center"
                title="Add Card"
            >
                <Plus size={24} />
            </button>
            {(theme === ThemeType.WHITEBOARD || theme === ThemeType.CHALKBOARD) && (
              <>
                <button 
                  onClick={() => setToolMode(toolMode === 'draw' ? 'none' : 'draw')} 
                  className={getToolBtnClass(toolMode === 'draw')}
                >
                  {theme === ThemeType.CHALKBOARD && layoutMode !== 'hierarchy' ? (
                    <div className="w-8 h-8 flex items-center justify-center transform -rotate-45">
                      <div className="w-2 h-8 bg-white rounded-sm shadow-sm" />
                    </div>
                  ) : (
                    <PenTool size={24} className={(theme === ThemeType.WHITEBOARD || layoutMode === 'hierarchy') && toolMode === 'draw' ? 'text-white' : 'text-blue-500'} />
                  )}
                </button>
                <button 
                  onClick={() => { setToolMode(toolMode === 'erase' ? 'none' : 'erase'); setIsErasing(false); }} 
                  className={getToolBtnClass(toolMode === 'erase')}
                >
                  <Eraser size={24} className={(theme === ThemeType.WHITEBOARD || layoutMode === 'hierarchy') && toolMode === 'erase' ? 'text-white' : 'text-gray-500'} />
                </button>
                <button 
                  onClick={() => setShowClearDrawingsConfirm(true)} 
                  className={getToolBtnClass(false)}
                >
                  <Trash2 size={24} className="text-red-500" />
                </button>
              </>
            )}
        </div>

        {showClearDrawingsConfirm && <div className="absolute inset-0 z-[110] bg-black/50 flex items-center justify-center"><div className="bg-white p-6 rounded-lg text-gray-900"><h4 className="font-bold mb-2">Clear Drawings?</h4><div className="flex gap-3 mt-4"><button onClick={() => setShowClearDrawingsConfirm(false)} className="px-4 py-2 border rounded">Cancel</button><button onClick={() => { setDrawings([]); setShowClearDrawingsConfirm(false); }} className="px-4 py-2 bg-red-600 text-white rounded">Clear</button></div></div></div>}
        {editingConnectionId && (() => {
           const conn = connections.find(c => c.id === editingConnectionId); if (!conn) return null;
           return <div className="absolute top-20 right-6 w-80 bg-white text-gray-900 rounded-lg shadow-xl p-4 z-50"><div className="flex justify-between border-b pb-2 mb-4"><h3 className="font-bold">Edit Connection</h3><button onClick={() => setEditingConnectionId(null)}><XIconLucide size={16} /></button></div><div className="space-y-4"><div><label className="text-xs font-bold block mb-1">LABEL</label><input value={conn.label || ''} maxLength={20} onChange={e => updateConnection(conn.id, { label: e.target.value })} className="w-full border rounded p-2 text-sm" /></div><div className="flex gap-4"><div><label className="text-xs font-bold block mb-1">COLOR</label><input type="color" value={conn.color} onChange={e => updateConnection(conn.id, { color: e.target.value })} className="w-full h-8 cursor-pointer" /></div><div className="flex-1"><label className="text-xs font-bold block mb-1">STRENGTH</label>
           <input type="range" min="1" max="10" value={conn.strength} onChange={e => updateConnection(conn.id, { strength: parseInt(e.target.value) })} className="w-full" /></div></div><button onClick={() => deleteConnection(conn.id)} className="w-full py-2 border border-red-200 text-red-600 hover:bg-red-50 rounded text-sm font-medium">Remove</button></div></div>;
        })()}
        {aiAnalysis && <div className="absolute inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"><div className="bg-white text-gray-900 max-w-2xl w-full max-h-[80vh] rounded-lg shadow-2xl flex flex-col overflow-hidden"><div className="p-4 border-b flex justify-between items-center"><h2 className="font-bold flex items-center gap-2"><Sparkles className="text-purple-600" size={20} />Analysis</h2><button onClick={() => setAiAnalysis(null)}><XIconLucide /></button></div><div className="p-6 overflow-y-auto whitespace-pre-line font-serif">{aiAnalysis}</div><div className="p-4 border-t text-right"><button onClick={() => setAiAnalysis(null)} className="px-4 py-2 bg-gray-800 text-white rounded">Close</button></div></div></div>}
        
        {showHelpModal && (
          <div className="absolute inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
            <div className="bg-white text-gray-900 max-w-xl w-full rounded-3xl shadow-2xl flex flex-col overflow-hidden">
              <div className="p-6 border-b flex justify-between items-center">
                <h2 className="font-black text-2xl flex items-center gap-3">
                  <HelpCircle className="text-red-500" size={28} /> How to use ThreadMap
                </h2>
                <button onClick={() => setShowHelpModal(false)} className="text-gray-400 hover:text-gray-900 transition-colors">
                  <XIconLucide size={24} />
                </button>
              </div>
              <div className="p-8 space-y-8">
                <ul className="space-y-6">
                  <li className="flex gap-5">
                    <span className="w-8 h-8 bg-red-600/10 rounded-xl flex items-center justify-center text-sm font-black text-red-600 shrink-0 border border-red-200">1</span>
                    <div className="space-y-1">
                      <strong className="text-lg block">Pin Characters/Ideas</strong>
                      <span className="text-gray-500">Use the red <Plus size={14} className="inline mx-0.5" /> button in the bottom right to add to your board.</span>
                    </div>
                  </li>
                  <li className="flex gap-5">
                    <span className="w-8 h-8 bg-red-600/10 rounded-xl flex items-center justify-center text-sm font-black text-red-600 shrink-0 border border-red-200">2</span>
                    <div className="space-y-1">
                      <strong className="text-lg block">Thread Connections</strong>
                      <span className="text-gray-500">Drag between the top or bottom pins on cards to string them together. Double-click a connection to label it.</span>
                    </div>
                  </li>
                  <li className="flex gap-5">
                    <span className="w-8 h-8 bg-red-600/10 rounded-xl flex items-center justify-center text-sm font-black text-red-600 shrink-0 border border-red-200">3</span>
                    <div className="space-y-1">
                      <strong className="text-lg block">Reveal Insights</strong>
                      <span className="text-gray-500">Use the <strong>AI Assistant</strong> button in the header to analyze deep narrative conflicts and themes.</span>
                    </div>
                  </li>
                </ul>
              </div>
              <div className="p-6 border-t bg-gray-50 text-right">
                <button onClick={() => setShowHelpModal(false)} className="px-8 py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-red-600 transition-colors shadow-lg">
                  Got it!
                </button>
              </div>
            </div>
          </div>
        )}

        <div className={`absolute bottom-2 left-6 text-[10px] font-black uppercase tracking-[0.2em] pointer-events-none select-none z-50 transition-colors duration-300 ${
          theme === ThemeType.CORKBOARD ? 'text-stone-900/40' : 
          theme === ThemeType.WHITEBOARD ? 'text-slate-900/30' : 
          theme === ThemeType.CHALKBOARD ? 'text-gray-400/50' : 
          'text-white/20'
        }`}>
          © 2025 ThreadMap by Chris Adkins
        </div>
      </main>
    </div>
  );
}
