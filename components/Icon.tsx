import React from 'react';
import { 
  Pencil, Eraser, Download, Share2, MessageSquare, 
  Heart, Lock, Globe, User, Plus, X, ArrowLeft, 
  HelpCircle, Palette, Sparkles, Undo, Trash2, Home,
  Highlighter, PenTool, Square, Zap, MousePointer2,
  Image as ImageIcon, Copy, Move, LogOut, Settings,
  Camera, Mail, CheckCircle, UserPlus, UserCheck,
  Search
} from 'lucide-react';

interface IconProps {
  name: string;
  size?: number;
  className?: string;
}

export const Icon: React.FC<IconProps> = ({ name, size = 20, className = "" }) => {
  const icons: Record<string, React.ElementType> = {
    pencil: Pencil,
    eraser: Eraser,
    download: Download,
    share: Share2,
    message: MessageSquare,
    heart: Heart,
    lock: Lock,
    globe: Globe,
    user: User,
    plus: Plus,
    x: X,
    back: ArrowLeft,
    help: HelpCircle,
    palette: Palette,
    sparkles: Sparkles,
    undo: Undo,
    trash: Trash2,
    home: Home,
    highlighter: Highlighter,
    pentool: PenTool,
    square: Square,
    zap: Zap,
    'mouse-pointer': MousePointer2,
    image: ImageIcon,
    copy: Copy,
    move: Move,
    logout: LogOut,
    settings: Settings,
    camera: Camera,
    mail: Mail,
    check: CheckCircle,
    'user-plus': UserPlus,
    'user-check': UserCheck,
    search: Search
  };

  const LucideIcon = icons[name] || HelpCircle;
  return <LucideIcon size={size} className={className} />;
};