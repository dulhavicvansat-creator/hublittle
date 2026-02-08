export interface Point {
  x: number;
  y: number;
}

export type BrushStyle = 'round' | 'square' | 'marker' | 'neon';

export type ElementType = 'path' | 'image';

export interface BaseElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: ElementType;
}

export interface PathElement extends BaseElement {
  type: 'path';
  points: Point[]; // Points are relative to x,y (top-left of bounding box)
  originalWidth: number; // Used to calculate scale factor
  originalHeight: number;
  color: string;
  size: number;
  tool: 'pen' | 'eraser';
  brushStyle: BrushStyle;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  data: string; // Base64 url
}

export type CanvasElement = PathElement | ImageElement;

export interface Comment {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  content: string;
  createdAt: number;
}

export interface User {
  id: string;
  name: string;
  email?: string; // Optional for privacy in demo
  avatar: string; // Base64 or URL
  bio: string;
  joinedAt: number;
  isGoogleLinked: boolean;
  followers: string[]; // Array of User IDs
  following: string[]; // Array of User IDs
}

export interface Drawing {
  id: string;
  title: string;
  description: string;
  imageData: string; // Base64 snapshot
  authorId: string;
  authorName: string; // Kept for quick display
  authorAvatar?: string; // Snapshot of avatar at time of posting
  createdAt: number;
  isPublic: boolean;
  comments: Comment[];
  likes: number;
  shares: number;
}

export interface CanvasConfig {
  width: number;
  height: number;
  name: string;
}

export enum ViewState {
  AUTH = 'AUTH',
  GALLERY = 'GALLERY',
  SETUP = 'SETUP',
  EDITOR = 'EDITOR',
  DETAILS = 'DETAILS',
  PROFILE = 'PROFILE'
}

export const TOOLS = [
  { id: 'select', name: 'Mover/Redimensionar', icon: 'mouse-pointer' },
  { id: 'pen', name: 'Lápis', icon: 'pencil' },
  { id: 'eraser', name: 'Borracha', icon: 'eraser' },
];

export const COLORS = [
  '#000000', '#555555', '#ef4444', '#f97316', '#f59e0b', 
  '#84cc16', '#10b981', '#06b6d4', '#3b82f6', '#6366f1', 
  '#8b5cf6', '#d946ef', '#f43f5e', '#78716c'
];

export const CANVAS_PRESETS: CanvasConfig[] = [
  { name: 'Quadrado (Instagram)', width: 1080, height: 1080 },
  { name: 'Retrato (Celular)', width: 1080, height: 1920 },
  { name: 'Paisagem (HD)', width: 1280, height: 720 },
  { name: 'Paisagem (Full HD)', width: 1920, height: 1080 },
  { name: 'A4 (Digital)', width: 1240, height: 1754 },
];