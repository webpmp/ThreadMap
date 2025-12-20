
import React, { useState } from 'react';
import { Connection, CharacterCard, AnchorPos, ThemeType, Position } from '../types';
import { CARD_DIMENSIONS } from '../constants';

interface ConnectionLineProps {
  connection: Connection;
  startCard: CharacterCard;
  endCard: CharacterCard;
  theme: ThemeType;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  labelCenter?: { x: number, y: number };
  onLabelMouseDown?: (e: React.MouseEvent, connectionId: string) => void;
  onEdit: (id: string) => void;
  renderLine?: boolean;
  renderLabel?: boolean;
  variant?: 'default' | 'straight' | 'catenary';
}

const getDimensions = (theme: ThemeType, card: CharacterCard) => {
  if (card.isFlipped) return CARD_DIMENSIONS.BACK;
  
  const dim = theme === ThemeType.WHITEBOARD ? CARD_DIMENSIONS.WHITEBOARD : CARD_DIMENSIONS.FRONT;
  
  // If showing front face and no image, reduce height by 50%
  if (!card.imageUrl) {
      return { width: dim.width, height: dim.height * 0.5 };
  }
  return dim;
};

// Export helper for external calculations
export const getAnchorPos = (card: CharacterCard, theme: ThemeType, anchor?: AnchorPos) => {
  const dim = getDimensions(theme, card);
  switch(anchor) {
    case 'top': return { x: card.position.x + dim.width / 2, y: card.position.y + 4 };
    case 'bottom': return { x: card.position.x + dim.width / 2, y: card.position.y + dim.height - 4 };
    default: return { x: card.position.x + dim.width / 2, y: card.position.y + 4 };
  }
};

// Calculate the best connection points (shortest distance) between two cards
export const getBestConnectionAnchors = (c1: CharacterCard, c2: CharacterCard, theme: ThemeType) => {
  const d1 = getDimensions(theme, c1);
  const d2 = getDimensions(theme, c2);

  const t1 = { x: c1.position.x + d1.width / 2, y: c1.position.y + 4 };
  const b1 = { x: c1.position.x + d1.width / 2, y: c1.position.y + d1.height - 4 };
  const t2 = { x: c2.position.x + d2.width / 2, y: c2.position.y + 4 };
  const b2 = { x: c2.position.x + d2.width / 2, y: c2.position.y + d2.height - 4 };

  const dist = (p1: Position, p2: Position) => Math.hypot(p2.x - p1.x, p2.y - p1.y);

  const options = [
    { start: t1, end: t2, dist: dist(t1, t2) },
    { start: t1, end: b2, dist: dist(t1, b2) },
    { start: b1, end: t2, dist: dist(b1, t2) },
    { start: b1, end: b2, dist: dist(b1, b2) }
  ];

  return options.reduce((min, curr) => curr.dist < min.dist ? curr : min, options[0]);
};

/**
 * Enhanced Orthogonal Path shared with App.tsx
 */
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

const ConnectionLine: React.FC<ConnectionLineProps> = ({ 
  connection, 
  startCard, 
  endCard, 
  theme,
  isSelected,
  onSelect,
  onDelete,
  labelCenter,
  onLabelMouseDown,
  onEdit,
  renderLine = true,
  renderLabel = true,
  variant = 'default'
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const bestPath = getBestConnectionAnchors(startCard, endCard, theme);
  const x1 = bestPath.start.x;
  const y1 = bestPath.start.y;
  const x2 = bestPath.end.x;
  const y2 = bestPath.end.y;

  let pathString = '';
  let labelX = 0;
  let labelY = 0;

  if (variant === 'straight') {
      const points = getOrthogonalPath(bestPath.start, bestPath.end, connection.id);
      pathString = `M ${points[0].x} ${points[0].y}`;
      for(let i=1; i<points.length; i++) pathString += ` L ${points[i].x} ${points[i].y}`;
      
      const midPoint = points[2]; // Approximately the middle horizontal bar
      labelX = labelCenter ? labelCenter.x : (midPoint.x + points[3].x) / 2;
      labelY = labelCenter ? labelCenter.y : midPoint.y;
  } else {
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      const distance = Math.hypot(x2 - x1, y2 - y1);
      
      let droop = variant === 'catenary' ? distance * 0.4 + 20 : Math.min(50, distance * 0.2);
      const cpY = midY + droop;
    
      pathString = `M ${x1} ${y1} Q ${midX} ${cpY} ${x2} ${y2}`;
      
      const defaultLabelX = 0.25 * x1 + 0.5 * midX + 0.25 * x2;
      const defaultLabelY = 0.25 * y1 + 0.5 * cpY + 0.25 * y2;
    
      labelX = labelCenter ? labelCenter.x : defaultLabelX;
      labelY = labelCenter ? labelCenter.y : defaultLabelY;
  }
  
  const labelWidth = 600;
  const labelHeight = 150;

  const isChalkboard = theme === ThemeType.CHALKBOARD;
  let strokeColor = connection.color;
  
  if (isChalkboard && (strokeColor === '#000000' || strokeColor === '#000')) {
      strokeColor = 'rgba(255, 255, 255, 0.85)'; 
  }

  if (isSelected) {
    strokeColor = isChalkboard ? '#93c5fd' : '#3b82f6';
  }

  // Increased thickness multiplier (from 0.75 back to a much larger 3.0 base)
  const strokeWidth = isSelected ? (connection.strength * 3.0) + 4.0 : (connection.strength * 3.0);

  return (
    <g 
      className="group" 
      onClick={(e) => { e.stopPropagation(); onSelect(connection.id); }}
      onDoubleClick={(e) => { e.stopPropagation(); onEdit(connection.id); }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onContextMenu={(e) => { e.preventDefault(); onDelete(connection.id); }}
    >
      {renderLine && (
        <>
            <path d={pathString} stroke="transparent" strokeWidth="30" fill="none" className="cursor-pointer pointer-events-auto" />
            <path 
                d={pathString} 
                stroke={strokeColor} 
                strokeWidth={strokeWidth} 
                fill="none" 
                strokeLinecap="round"
                strokeLinejoin="round"
                className="transition-all duration-300 pointer-events-none"
                style={{ 
                filter: isChalkboard 
                    ? 'drop-shadow(0px 0px 4px rgba(255,255,255,0.4)) brightness(1.3)' 
                    : 'drop-shadow(0px 2px 2px rgba(0,0,0,0.2))' 
                }}
            />
        </>
      )}
      
      {renderLabel && connection.label && (
        <foreignObject 
          x={labelX - (labelWidth / 2)} 
          y={labelY - (labelHeight / 2)} 
          width={labelWidth} 
          height={labelHeight} 
          className="overflow-visible"
        >
          <div 
            className="flex justify-center items-center h-full group/label cursor-grab active:cursor-grabbing"
            onMouseDown={(e) => onLabelMouseDown && onLabelMouseDown(e, connection.id)}
            onClick={(e) => e.stopPropagation()} 
            onDoubleClick={(e) => { e.stopPropagation(); onEdit(connection.id); }}
          >
            <span 
              className={`
                px-6 py-3 rounded-lg border shadow-md font-mono text-5xl whitespace-nowrap transition-colors duration-200 font-bold tracking-tight select-none pointer-events-auto
                ${isSelected 
                  ? (isChalkboard ? 'bg-blue-900 border-blue-400 text-blue-100' : 'bg-blue-100 border-blue-400 text-blue-900')
                  : (isChalkboard ? 'bg-black border-gray-500 text-white shadow-[0_0_10px_rgba(0,0,0,0.5)]' : 'bg-yellow-50 border-yellow-300 text-gray-900')
                }
              `}
              style={isChalkboard ? { WebkitTextStroke: '1px black' } : undefined}
            >
              {connection.label}
            </span>
          </div>
        </foreignObject>
      )}
    </g>
  );
};

export default ConnectionLine;
