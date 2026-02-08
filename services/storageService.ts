import { Drawing, Comment, User } from '../types';

const STORAGE_KEY_DRAWINGS = 'artsphere_drawings';
const STORAGE_KEY_USERS = 'artsphere_users';
const STORAGE_KEY_SESSION = 'artsphere_session';

// --- Helpers ---
const getData = <T>(key: string): T[] => {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
};

const setData = <T>(key: string, data: T[]) => {
  localStorage.setItem(key, JSON.stringify(data));
};

export const api = {
  // --- Drawings ---
  
  getAllPublicDrawings: (): Drawing[] => {
    return getData<Drawing>(STORAGE_KEY_DRAWINGS)
      .filter(d => d.isPublic)
      .sort((a, b) => b.createdAt - a.createdAt);
  },

  getUserDrawings: (userId: string): Drawing[] => {
    return getData<Drawing>(STORAGE_KEY_DRAWINGS)
      .filter(d => d.authorId === userId)
      .sort((a, b) => b.createdAt - a.createdAt);
  },

  getDrawingById: (id: string): Drawing | undefined => {
    return getData<Drawing>(STORAGE_KEY_DRAWINGS).find(d => d.id === id);
  },

  saveDrawing: (drawing: Drawing): void => {
    const drawings = getData<Drawing>(STORAGE_KEY_DRAWINGS);
    drawings.push(drawing);
    setData(STORAGE_KEY_DRAWINGS, drawings);
  },

  addComment: (drawingId: string, comment: Comment): void => {
    const drawings = getData<Drawing>(STORAGE_KEY_DRAWINGS);
    const index = drawings.findIndex(d => d.id === drawingId);
    if (index !== -1) {
      drawings[index].comments.push(comment);
      setData(STORAGE_KEY_DRAWINGS, drawings);
    }
  },

  toggleLike: (drawingId: string): void => {
    const drawings = getData<Drawing>(STORAGE_KEY_DRAWINGS);
    const index = drawings.findIndex(d => d.id === drawingId);
    if (index !== -1) {
      drawings[index].likes = (drawings[index].likes || 0) + 1;
      setData(STORAGE_KEY_DRAWINGS, drawings);
    }
  },

  incrementShare: (drawingId: string): void => {
    const drawings = getData<Drawing>(STORAGE_KEY_DRAWINGS);
    const index = drawings.findIndex(d => d.id === drawingId);
    if (index !== -1) {
      drawings[index].shares = (drawings[index].shares || 0) + 1;
      setData(STORAGE_KEY_DRAWINGS, drawings);
    }
  },

  // --- Users & Auth ---

  registerUser: (name: string, email: string, bio: string, avatar: string, isGoogle: boolean = false): User => {
    const users = getData<User>(STORAGE_KEY_USERS);
    // Simple check if exists (mock)
    const existing = users.find(u => u.email === email);
    if (existing) return existing;

    const newUser: User = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      name,
      email,
      bio: bio || "Artista apaixonado.",
      avatar,
      joinedAt: Date.now(),
      isGoogleLinked: isGoogle,
      followers: [],
      following: []
    };

    users.push(newUser);
    setData(STORAGE_KEY_USERS, users);
    localStorage.setItem(STORAGE_KEY_SESSION, newUser.id);
    return newUser;
  },

  loginUser: (email: string): User | null => {
    const users = getData<User>(STORAGE_KEY_USERS);
    const user = users.find(u => u.email === email);
    if (user) {
      // Data Migration check for old users without followers array
      if (!user.followers) user.followers = [];
      if (!user.following) user.following = [];
      
      localStorage.setItem(STORAGE_KEY_SESSION, user.id);
      return user;
    }
    return null;
  },

  logout: () => {
    localStorage.removeItem(STORAGE_KEY_SESSION);
  },

  getCurrentUser: (): User | null => {
    const sessionId = localStorage.getItem(STORAGE_KEY_SESSION);
    if (!sessionId) return null;
    const users = getData<User>(STORAGE_KEY_USERS);
    const user = users.find(u => u.id === sessionId) || null;
    
    // Ensure arrays exist for current session user (migration)
    if (user) {
        if (!user.followers) user.followers = [];
        if (!user.following) user.following = [];
    }
    return user;
  },

  getUserById: (id: string): User | undefined => {
    const user = getData<User>(STORAGE_KEY_USERS).find(u => u.id === id);
    if (user) {
        if (!user.followers) user.followers = [];
        if (!user.following) user.following = [];
    }
    return user;
  },

  updateUser: (user: User): void => {
    const users = getData<User>(STORAGE_KEY_USERS);
    const index = users.findIndex(u => u.id === user.id);
    if (index !== -1) {
      users[index] = user;
      setData(STORAGE_KEY_USERS, users);
    }
  },

  followUser: (followerId: string, targetId: string): void => {
    const users = getData<User>(STORAGE_KEY_USERS);
    const followerIdx = users.findIndex(u => u.id === followerId);
    const targetIdx = users.findIndex(u => u.id === targetId);

    if (followerIdx !== -1 && targetIdx !== -1) {
      const follower = users[followerIdx];
      const target = users[targetIdx];

      // Init arrays if undefined
      if (!follower.following) follower.following = [];
      if (!target.followers) target.followers = [];

      // Add if not present
      if (!follower.following.includes(targetId)) {
        follower.following.push(targetId);
      }
      if (!target.followers.includes(followerId)) {
        target.followers.push(followerId);
      }

      setData(STORAGE_KEY_USERS, users);
    }
  },

  unfollowUser: (followerId: string, targetId: string): void => {
    const users = getData<User>(STORAGE_KEY_USERS);
    const followerIdx = users.findIndex(u => u.id === followerId);
    const targetIdx = users.findIndex(u => u.id === targetId);

    if (followerIdx !== -1 && targetIdx !== -1) {
      const follower = users[followerIdx];
      const target = users[targetIdx];

      if (follower.following) {
        follower.following = follower.following.filter(id => id !== targetId);
      }
      if (target.followers) {
        target.followers = target.followers.filter(id => id !== followerId);
      }

      setData(STORAGE_KEY_USERS, users);
    }
  },

  searchUsers: (query: string): User[] => {
    if (!query.trim()) return [];
    const users = getData<User>(STORAGE_KEY_USERS);
    return users.filter(u => u.name.toLowerCase().includes(query.toLowerCase()));
  },
  
  // Initialize empty storage structures if they don't exist
  init: () => {
    if (!localStorage.getItem(STORAGE_KEY_USERS)) {
      setData(STORAGE_KEY_USERS, []);
    }

    if (!localStorage.getItem(STORAGE_KEY_DRAWINGS)) {
      setData(STORAGE_KEY_DRAWINGS, []);
    }
  }
};