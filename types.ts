
export interface Position {
  x: number;
  y: number;
}

export interface CustomField {
  id: string;
  label: string;
  value: string;
}

export interface FieldLabels {
  name: string;
  age: string;
  sex: string;
  location: string;
  description: string;
  notes: string;
  importance: string;
}

/**
 * Metadata for tracking saved board sessions in the dashboard.
 */
export interface BoardMetadata {
  id: string;
  title: string;
  iconKey?: string;
}

export interface CharacterCard {
  id: string;
  name: string;
  age: string;
  sex: string;
  location: string;
  description: string;
  notes: string;
  imageUrl: string;
  importance: number; // 1-5
  pinColor?: string; // Hex code for the pin
  position: Position;
  isFlipped: boolean;
  tags: string[];
  customFields: CustomField[];
}

export type AnchorPos = 'top' | 'bottom';

export interface Connection {
  id: string;
  fromId: string;
  toId: string;
  fromAnchor: AnchorPos;
  toAnchor: AnchorPos;
  label?: string;
  color: string; // hex code
  strength: number; // 1-5 line thickness
  labelRatio?: number; // Position along the curve (0 to 1), default 0.5
}

export interface Drawing {
  id: string;
  points: Position[];
  color: string;
  width: number;
  type: 'marker' | 'chalk';
}

export enum ThemeType {
  CORKBOARD = 'corkboard',
  WHITEBOARD = 'whiteboard',
  CHALKBOARD = 'chalkboard',
  CUSTOM = 'custom'
}

export interface BoardState {
  title: string;
  theme: ThemeType;
  customBackgroundUrl?: string;
  cards: CharacterCard[];
  connections: Connection[];
  drawings: Drawing[];
}

export type DragItem = 
  | { type: 'CARD'; id: string; offsetX: number; offsetY: number }
  | { type: 'BOARD'; startX: number; startY: number; initialPan: Position }
  | { type: 'LABEL'; connectionId: string }
  | null;