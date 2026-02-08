import React, { useState, useEffect, useRef } from 'react';
import { ViewState, Drawing, Comment, CanvasConfig, CANVAS_PRESETS, User } from './types';
import { api } from './services/storageService';
import { generateDescription } from './services/geminiService';
import { DrawingCanvas } from './components/DrawingCanvas';
import { Icon } from './components/Icon';
import { TutorialModal } from './components/TutorialModal';

const App = () => {
  // Global View State
  const [view, setView] = useState<ViewState>(ViewState.GALLERY);
  
  // Data State
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  // Selection State
  const [selectedDrawing, setSelectedDrawing] = useState<Drawing | null>(null);
  const [viewingProfile, setViewingProfile] = useState<User | null>(null);

  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);

  // Modals & UI
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  
  // Auth Form State
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState("");
  const [authName, setAuthName] = useState("");

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const profileFileInputRef = useRef<HTMLInputElement>(null);
  
  // Drawing Setup State
  const [canvasConfig, setCanvasConfig] = useState<CanvasConfig>(CANVAS_PRESETS[0]);
  const [customWidth, setCustomWidth] = useState(800);
  const [customHeight, setCustomHeight] = useState(600);

  // Publishing State
  const [newDrawingData, setNewDrawingData] = useState<string | null>(null);
  const [publishTitle, setPublishTitle] = useState("");
  const [publishDesc, setPublishDesc] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  // Comment State
  const [newComment, setNewComment] = useState("");

  useEffect(() => {
    api.init();
    checkSession();
    loadGallery();

    // Click outside handler for search
    const handleClickOutside = (event: MouseEvent) => {
        if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
            setSearchQuery("");
        }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const checkSession = () => {
    const user = api.getCurrentUser();
    setCurrentUser(user);
  };

  const loadGallery = () => {
    setDrawings(api.getAllPublicDrawings());
  };

  const loadUserProfile = (userId: string) => {
    const user = api.getUserById(userId);
    if (user) {
      setViewingProfile(user);
      setView(ViewState.PROFILE);
    }
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    setSearchResults(api.searchUsers(query));
  };

  // --- Auth Logic ---

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === 'login') {
      const user = api.loginUser(authEmail);
      if (user) {
        setCurrentUser(user);
        setIsAuthModalOpen(false);
      } else {
        alert("Usuário não encontrado. Tente se registrar.");
      }
    } else {
      const avatar = `https://api.dicebear.com/7.x/initials/svg?seed=${authName}`;
      const user = api.registerUser(authName, authEmail, "Novo artista no ArtSphere", avatar);
      setCurrentUser(user);
      setIsAuthModalOpen(false);
    }
  };

  const handleGoogleLogin = () => {
    // Simulate Google Login
    const fakeGoogleUser = {
      name: "Usuário Google",
      email: `google_user_${Date.now()}@gmail.com`,
      avatar: "https://lh3.googleusercontent.com/a/ACg8ocIq8d...=s96-c", // Fake google url logic essentially
    };
    // Use a nice avatar
    const user = api.registerUser(
       fakeGoogleUser.name, 
       fakeGoogleUser.email, 
       "Conta vinculada ao Google", 
       "https://api.dicebear.com/7.x/avataaars/svg?seed=GoogleUser", 
       true
    );
    setCurrentUser(user);
    setIsAuthModalOpen(false);
  };

  const handleLogout = () => {
    api.logout();
    setCurrentUser(null);
    setView(ViewState.GALLERY);
  };

  // --- Profile Logic ---

  const startEditProfile = () => {
    if (currentUser) {
      setEditName(currentUser.name);
      setEditBio(currentUser.bio);
      setIsEditingProfile(true);
    }
  };

  const saveProfile = () => {
    if (currentUser) {
      const updatedUser = { ...currentUser, name: editName, bio: editBio };
      api.updateUser(updatedUser);
      setCurrentUser(updatedUser);
      setViewingProfile(updatedUser); // Update view if looking at self
      setIsEditingProfile(false);
    }
  };

  const handleProfilePicUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && currentUser) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          const updatedUser = { ...currentUser, avatar: result };
          api.updateUser(updatedUser);
          setCurrentUser(updatedUser);
          if (viewingProfile?.id === currentUser.id) {
             setViewingProfile(updatedUser);
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleLinkGoogle = () => {
    if (currentUser) {
      if (window.confirm("Simular vínculo com conta Google?")) {
        const updated = { ...currentUser, isGoogleLinked: true };
        api.updateUser(updated);
        setCurrentUser(updated);
        if (viewingProfile?.id === currentUser.id) setViewingProfile(updated);
      }
    }
  };

  const handleFollowToggle = () => {
    if (!currentUser || !viewingProfile) {
        setIsAuthModalOpen(true);
        return;
    }
    
    const isFollowing = currentUser.following.includes(viewingProfile.id);
    
    if (isFollowing) {
        api.unfollowUser(currentUser.id, viewingProfile.id);
    } else {
        api.followUser(currentUser.id, viewingProfile.id);
    }

    // Refresh state
    const updatedCurrentUser = api.getUserById(currentUser.id);
    const updatedViewProfile = api.getUserById(viewingProfile.id);
    
    if (updatedCurrentUser) setCurrentUser(updatedCurrentUser);
    if (updatedViewProfile) setViewingProfile(updatedViewProfile);
  };

  // --- Drawing Flow ---

  const handleStartSetup = () => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setNewDrawingData(null);
    setView(ViewState.SETUP);
  };

  const handleStartDrawing = (config: CanvasConfig) => {
    setCanvasConfig(config);
    setView(ViewState.EDITOR);
  };

  const handleCustomSizeStart = () => {
    handleStartDrawing({
      name: 'Customizado',
      width: customWidth,
      height: customHeight
    });
  };

  const handleSaveDrawing = async (imageData: string) => {
    setNewDrawingData(imageData);
  };

  const handlePublish = () => {
    if (!newDrawingData || !currentUser) return;

    const newDrawing: Drawing = {
      id: Date.now().toString(),
      title: publishTitle || "Sem título",
      description: publishDesc,
      imageData: newDrawingData,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorAvatar: currentUser.avatar,
      createdAt: Date.now(),
      isPublic: isPublic,
      comments: [],
      likes: 0,
      shares: 0
    };

    api.saveDrawing(newDrawing);
    
    // Reset state
    setNewDrawingData(null);
    setPublishTitle("");
    setPublishDesc("");
    setIsPublic(true);
    
    // Go to gallery
    setView(ViewState.GALLERY);
    loadGallery();
  };

  const handleAiDescription = async () => {
    if(!newDrawingData) return;
    setIsGeneratingAi(true);
    const desc = await generateDescription(newDrawingData);
    setPublishDesc(desc);
    setIsGeneratingAi(false);
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (!newComment.trim() || !selectedDrawing) return;

    const comment: Comment = {
      id: Date.now().toString(),
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorAvatar: currentUser.avatar,
      content: newComment,
      createdAt: Date.now()
    };

    api.addComment(selectedDrawing.id, comment);
    
    // Update local state
    const updatedDrawing = api.getDrawingById(selectedDrawing.id);
    if (updatedDrawing) {
      setSelectedDrawing(updatedDrawing);
      setDrawings(prev => prev.map(d => d.id === updatedDrawing.id ? updatedDrawing : d));
    }
    setNewComment("");
  };

  const handleLike = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    api.toggleLike(id);
    if (view === ViewState.GALLERY) loadGallery();
    if (selectedDrawing && selectedDrawing.id === id) {
       const updated = api.getDrawingById(id);
       if (updated) setSelectedDrawing(updated);
    }
  };

  const handleShare = async (e: React.MouseEvent, drawing: Drawing) => {
    e.stopPropagation();
    api.incrementShare(drawing.id);
    
    // Optimistic UI update
    const updatedDrawing = { ...drawing, shares: (drawing.shares || 0) + 1 };
    setDrawings(prev => prev.map(d => d.id === drawing.id ? updatedDrawing : d));
    if (selectedDrawing && selectedDrawing.id === drawing.id) {
        setSelectedDrawing(updatedDrawing);
    }

    if (navigator.share) {
        try {
            // Convert base64 to blob for sharing (if supported) or just share text
            // Sharing the file is more complex across browsers, let's share metadata + url (simulated)
            await navigator.share({
                title: `ArtSphere: ${drawing.title}`,
                text: `Confira este desenho incrível de ${drawing.authorName} no ArtSphere: ${drawing.title}. ${drawing.description}`,
                url: window.location.href // In a real app this would be a deep link
            });
        } catch (err) {
            console.log('Share canceled or failed', err);
        }
    } else {
        // Fallback
        alert("Link copiado para a área de transferência! (Simulado)");
    }
  };

  // --- Views ---

  const renderHeader = () => (
    <header className="bg-surface/50 backdrop-blur-md border-b border-white/5 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <div 
          className="flex items-center gap-2 cursor-pointer flex-shrink-0" 
          onClick={() => { setView(ViewState.GALLERY); setSelectedDrawing(null); }}
        >
          <div className="w-8 h-8 bg-gradient-to-br from-primary to-secondary rounded-lg flex items-center justify-center">
            <Icon name="palette" size={18} className="text-white" />
          </div>
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400 hidden sm:block">
            ArtSphere
          </h1>
        </div>

        {/* Search Bar */}
        <div className="flex-1 max-w-md mx-4 relative hidden md:block" ref={searchRef}>
          <div className="relative">
             <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
             <input 
                type="text" 
                value={searchQuery}
                onChange={handleSearch}
                placeholder="Pesquisar artistas..."
                className="w-full bg-dark border border-white/10 rounded-full py-2 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary placeholder-gray-500"
             />
          </div>
          {searchQuery && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-surface border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50">
                  {searchResults.length > 0 ? (
                      searchResults.map(user => (
                          <div 
                            key={user.id} 
                            onClick={() => { loadUserProfile(user.id); setSearchQuery(""); }}
                            className="flex items-center gap-3 p-3 hover:bg-white/5 cursor-pointer transition-colors border-b border-white/5 last:border-0"
                          >
                              <img src={user.avatar} className="w-8 h-8 rounded-full bg-gray-700 object-cover" alt="" />
                              <span className="text-white text-sm font-medium">{user.name}</span>
                          </div>
                      ))
                  ) : (
                      <div className="p-4 text-center text-gray-500 text-sm">Nenhum artista encontrado</div>
                  )}
              </div>
          )}
        </div>

        <nav className="flex items-center gap-4 flex-shrink-0">
          <button 
            onClick={() => setView(ViewState.GALLERY)}
            className={`p-2 rounded-lg transition-colors ${view === ViewState.GALLERY ? 'text-white bg-white/10' : 'text-gray-400 hover:text-white'}`}
          >
            <Icon name="home" />
          </button>
          
          <button 
            onClick={handleStartSetup}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-full font-medium transition-all transform hover:scale-105"
          >
            <Icon name="plus" size={18} />
            <span className="hidden sm:inline">Criar</span>
          </button>

          {currentUser ? (
             <div className="relative group">
               <button 
                 onClick={() => loadUserProfile(currentUser.id)}
                 className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/5"
               >
                 <span className="text-xs font-medium text-white pl-1 max-w-[80px] truncate hidden sm:block">{currentUser.name}</span>
                 <img src={currentUser.avatar} alt="Avatar" className="w-8 h-8 rounded-full bg-dark object-cover" />
               </button>
             </div>
          ) : (
             <button 
               onClick={() => setIsAuthModalOpen(true)}
               className="text-sm font-medium text-white hover:text-primary transition-colors"
             >
               Entrar
             </button>
          )}

          <button 
            onClick={() => setIsTutorialOpen(true)}
            className="p-2 text-gray-400 hover:text-primary transition-colors"
            title="Ajuda"
          >
            <Icon name="help" />
          </button>
        </nav>
      </div>
    </header>
  );

  const renderAuthModal = () => {
    if (!isAuthModalOpen) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
        <div className="bg-surface w-full max-w-md rounded-2xl p-8 border border-white/10 shadow-2xl relative">
          <button 
            onClick={() => setIsAuthModalOpen(false)}
            className="absolute top-4 right-4 text-gray-400 hover:text-white"
          >
            <Icon name="x" />
          </button>
          
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-white mb-2">
              {authMode === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}
            </h2>
            <p className="text-gray-400 text-sm">
              {authMode === 'login' ? 'Entre para compartilhar sua arte' : 'Junte-se à comunidade criativa'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs text-gray-500 mb-1">Nome</label>
                <input 
                  type="text" 
                  value={authName}
                  onChange={e => setAuthName(e.target.value)}
                  className="w-full bg-dark border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary"
                  required
                />
              </div>
            )}
            <div>
              <label className="block text-xs text-gray-500 mb-1">Email</label>
              <input 
                type="email" 
                value={authEmail}
                onChange={e => setAuthEmail(e.target.value)}
                className="w-full bg-dark border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-primary"
                required
              />
            </div>

            <button type="submit" className="w-full bg-primary hover:bg-primary/90 text-white py-2 rounded-lg font-bold">
               {authMode === 'login' ? 'Entrar' : 'Cadastrar'}
            </button>
          </form>

          <div className="relative my-6">
             <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/10"></div></div>
             <div className="relative flex justify-center text-xs"><span className="px-2 bg-surface text-gray-500">Ou continue com</span></div>
          </div>

          <button 
            onClick={handleGoogleLogin}
            className="w-full bg-white text-gray-900 py-2 rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-gray-100"
          >
            <div className="w-5 h-5 flex items-center justify-center font-bold text-lg text-blue-500">G</div>
            Entrar com Google
          </button>

          <div className="mt-6 text-center text-sm">
            <button 
              onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
              className="text-primary hover:underline"
            >
              {authMode === 'login' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Entre'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderProfile = () => {
    if (!viewingProfile) return null;
    const isMe = currentUser?.id === viewingProfile.id;
    const userDrawings = api.getUserDrawings(viewingProfile.id);
    const followersCount = viewingProfile.followers?.length || 0;
    const followingCount = viewingProfile.following?.length || 0;
    const isFollowing = currentUser?.following?.includes(viewingProfile.id);

    return (
      <div className="max-w-7xl mx-auto w-full p-4 pb-20">
        {/* Cover & Profile Header */}
        <div className="relative mb-24">
          <div className="h-48 rounded-2xl bg-gradient-to-r from-blue-900 to-purple-900 overflow-hidden relative">
             <div className="absolute inset-0 bg-black/20"></div>
             {isMe && (
               <button 
                  onClick={handleLogout}
                  className="absolute top-4 right-4 bg-black/40 hover:bg-red-500/80 text-white p-2 rounded-lg backdrop-blur-sm flex items-center gap-2 text-sm transition-colors"
               >
                 <Icon name="logout" size={16} /> Sair
               </button>
             )}
          </div>
          
          <div className="absolute -bottom-20 left-6 md:left-10 flex flex-col md:flex-row items-start md:items-end gap-4 w-full">
             <div className="relative flex-shrink-0">
               <img 
                 src={viewingProfile.avatar} 
                 alt={viewingProfile.name} 
                 className="w-32 h-32 rounded-full border-4 border-dark bg-dark object-cover"
               />
               {isEditingProfile && (
                 <button 
                   onClick={() => profileFileInputRef.current?.click()}
                   className="absolute bottom-1 right-1 bg-primary text-white p-2 rounded-full hover:bg-primary/80 shadow-lg"
                 >
                   <Icon name="camera" size={16} />
                 </button>
               )}
               <input 
                 type="file" 
                 ref={profileFileInputRef} 
                 onChange={handleProfilePicUpload} 
                 className="hidden" 
                 accept="image/*"
               />
             </div>
             
             <div className="mb-2 flex-1">
                {isEditingProfile ? (
                  <input 
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="bg-dark/80 border border-white/20 text-white text-2xl font-bold px-2 py-1 rounded"
                  />
                ) : (
                  <h1 className="text-3xl font-bold text-white flex items-center gap-2">
                    {viewingProfile.name}
                    {viewingProfile.isGoogleLinked && <Icon name="check" size={18} className="text-blue-400" />}
                  </h1>
                )}
                <div className="flex items-center gap-6 mt-2 text-sm text-gray-300">
                    <div>
                        <span className="font-bold text-white">{followersCount}</span> Seguidores
                    </div>
                    <div>
                        <span className="font-bold text-white">{followingCount}</span> Seguindo
                    </div>
                </div>
             </div>
             
             <div className="md:mr-16 flex gap-2">
                 {/* Action Buttons */}
                 {!isMe && (
                     <button
                        onClick={handleFollowToggle}
                        className={`px-6 py-2 rounded-full font-bold flex items-center gap-2 transition-all ${isFollowing ? 'bg-white/10 text-white border border-white/10 hover:bg-red-500/10 hover:border-red-500/50 hover:text-red-400' : 'bg-primary text-white hover:bg-primary/90'}`}
                     >
                        <Icon name={isFollowing ? "user-check" : "user-plus"} size={18} />
                        {isFollowing ? "Seguindo" : "Seguir"}
                     </button>
                 )}

                 {isMe && !isEditingProfile && (
                    <button 
                        onClick={startEditProfile}
                        className="bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 backdrop-blur-md border border-white/5"
                    >
                        <Icon name="settings" size={16} /> Editar
                    </button>
                 )}
                 {isMe && isEditingProfile && (
                    <div className="flex gap-2">
                        <button onClick={() => setIsEditingProfile(false)} className="bg-red-500/20 text-red-300 hover:bg-red-500/30 px-4 py-2 rounded-lg">Cancelar</button>
                        <button onClick={saveProfile} className="bg-primary text-white hover:bg-primary/90 px-4 py-2 rounded-lg">Salvar</button>
                    </div>
                 )}
             </div>
          </div>
        </div>

        {/* Bio & Google Link */}
        <div className="mt-4 px-6 md:px-10 mb-8 flex flex-col md:flex-row gap-8">
           <div className="flex-1">
             <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">Sobre</h3>
             {isEditingProfile ? (
                <textarea 
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full bg-surface border border-white/10 rounded-lg p-3 text-white h-24"
                />
             ) : (
                <p className="text-gray-300 leading-relaxed max-w-2xl">{viewingProfile.bio}</p>
             )}
           </div>
           
           {isMe && isEditingProfile && (
             <div className="md:w-64 bg-surface p-4 rounded-xl border border-white/5 h-fit">
                <h3 className="text-sm font-semibold text-white mb-2">Contas Vinculadas</h3>
                {viewingProfile.isGoogleLinked ? (
                  <div className="flex items-center gap-2 text-green-400 text-sm p-2 bg-green-500/10 rounded">
                     <div className="font-bold">G</div> Conta Google Vinculada
                  </div>
                ) : (
                  <button 
                    onClick={handleLinkGoogle}
                    className="w-full flex items-center justify-center gap-2 bg-white text-gray-900 py-2 rounded text-sm font-bold hover:bg-gray-100"
                  >
                    <div className="font-bold text-blue-500">G</div> Vincular Google
                  </button>
                )}
             </div>
           )}
        </div>

        {/* User Drawings Grid */}
        <div className="px-2 md:px-10">
           <div className="flex items-center gap-4 border-b border-white/10 mb-6 pb-2">
              <button className="text-white font-bold border-b-2 border-primary pb-2 px-2">Desenhos ({userDrawings.length})</button>
           </div>

           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {userDrawings.map(drawing => (
                <div 
                  key={drawing.id}
                  onClick={() => setSelectedDrawing(drawing)}
                  className="group bg-surface rounded-xl overflow-hidden border border-white/5 hover:border-primary/50 transition-all cursor-pointer hover:-translate-y-1 shadow-lg"
                >
                  <div className="aspect-square bg-white relative overflow-hidden flex items-center justify-center">
                    <img 
                      src={drawing.imageData} 
                      alt={drawing.title} 
                      className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-110" 
                    />
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-white truncate">{drawing.title}</h3>
                    <div className="flex items-center justify-between mt-3 text-gray-500 text-xs">
                      <div className="flex items-center gap-3">
                         <div className="flex items-center gap-1"><Icon name="heart" size={14} className={drawing.likes > 0 ? "fill-red-500 text-red-500" : ""} /> {drawing.likes}</div>
                         <div className="flex items-center gap-1"><Icon name="share" size={14} /> {drawing.shares || 0}</div>
                      </div>
                      <span>{new Date(drawing.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              ))}
           </div>
        </div>
      </div>
    );
  };

  const renderSetupModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-surface w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl border border-white/10 p-6 md:p-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-3xl font-bold text-white">Novo Projeto</h2>
            <p className="text-gray-400 mt-1">Escolha o tamanho da sua tela para começar</p>
          </div>
          <button onClick={() => setView(ViewState.GALLERY)} className="text-gray-400 hover:text-white">
            <Icon name="x" size={24} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {CANVAS_PRESETS.map((preset, idx) => (
            <button
              key={idx}
              onClick={() => handleStartDrawing(preset)}
              className="group flex flex-col items-center justify-center p-6 bg-dark border border-white/5 rounded-xl hover:border-primary hover:bg-white/5 transition-all"
            >
              <div 
                className="bg-white mb-4 shadow-lg transition-transform group-hover:scale-105"
                style={{ 
                  width: preset.width > preset.height ? '60px' : '40px', 
                  aspectRatio: `${preset.width}/${preset.height}` 
                }}
              />
              <span className="font-semibold text-white">{preset.name}</span>
              <span className="text-xs text-gray-500 mt-1">{preset.width} x {preset.height} px</span>
            </button>
          ))}
        </div>

        <div className="border-t border-white/10 pt-6">
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4">Tamanho Personalizado</h3>
          <div className="flex flex-col sm:flex-row gap-4 items-end">
             <div className="flex-1 w-full">
               <label className="block text-xs text-gray-500 mb-1">Largura (px)</label>
               <input 
                  type="number" 
                  value={customWidth} 
                  onChange={(e) => setCustomWidth(Number(e.target.value))}
                  className="w-full bg-dark border border-white/10 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-primary focus:outline-none"
                  min="100" max="4000"
               />
             </div>
             <div className="flex items-center text-gray-500 pb-2">x</div>
             <div className="flex-1 w-full">
               <label className="block text-xs text-gray-500 mb-1">Altura (px)</label>
               <input 
                  type="number" 
                  value={customHeight} 
                  onChange={(e) => setCustomHeight(Number(e.target.value))}
                  className="w-full bg-dark border border-white/10 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-primary focus:outline-none"
                  min="100" max="4000"
               />
             </div>
             <button 
               onClick={handleCustomSizeStart}
               className="w-full sm:w-auto px-6 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-white font-medium transition-all"
             >
               Criar Personalizado
             </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderGallery = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 p-6 pb-24">
      {drawings.map(drawing => (
        <div 
          key={drawing.id}
          className="group bg-surface rounded-xl overflow-hidden border border-white/5 hover:border-primary/50 transition-all hover:-translate-y-1 shadow-lg"
        >
          <div 
             onClick={() => setSelectedDrawing(drawing)}
             className="aspect-square bg-white relative overflow-hidden flex items-center justify-center cursor-pointer"
          >
            <img 
              src={drawing.imageData} 
              alt={drawing.title} 
              className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-110" 
            />
          </div>
          <div className="p-4">
            <h3 onClick={() => setSelectedDrawing(drawing)} className="font-bold text-white truncate cursor-pointer hover:text-primary">{drawing.title}</h3>
            
            <div 
              onClick={() => loadUserProfile(drawing.authorId)}
              className="flex items-center gap-2 mt-2 cursor-pointer group/author"
            >
               <img src={drawing.authorAvatar || `https://api.dicebear.com/7.x/initials/svg?seed=${drawing.authorName}`} className="w-5 h-5 rounded-full bg-gray-700" alt="" />
               <span className="text-gray-400 text-xs group-hover/author:text-white transition-colors">{drawing.authorName}</span>
            </div>

            <div className="flex items-center justify-between mt-3 text-gray-500 text-xs">
              <div className="flex items-center gap-4">
                <button 
                  onClick={(e) => handleLike(e, drawing.id)}
                  className="flex items-center gap-1 hover:text-red-400 transition-colors"
                >
                  <Icon name="heart" size={14} className={drawing.likes > 0 ? "fill-red-500 text-red-500" : ""} />
                  {drawing.likes}
                </button>
                <div onClick={() => setSelectedDrawing(drawing)} className="flex items-center gap-1 cursor-pointer">
                  <Icon name="message" size={14} />
                  {drawing.comments.length}
                </div>
                <button 
                    onClick={(e) => handleShare(e, drawing)}
                    className="flex items-center gap-1 hover:text-blue-400 transition-colors"
                >
                    <Icon name="share" size={14} />
                    {drawing.shares || 0}
                </button>
              </div>
            </div>
          </div>
        </div>
      ))}
      {drawings.length === 0 && (
        <div className="col-span-full flex flex-col items-center justify-center py-20 text-gray-500">
          <Icon name="sparkles" size={48} className="mb-4 opacity-20" />
          <p className="text-lg">A galeria está vazia.</p>
          <p className="text-sm">Seja o primeiro a publicar uma obra de arte!</p>
        </div>
      )}
    </div>
  );

  const renderDetailsModal = () => {
    if (!selectedDrawing) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
        <div className="bg-surface w-full max-w-5xl max-h-[90vh] rounded-2xl overflow-hidden flex flex-col md:flex-row shadow-2xl border border-white/10">
          {/* Image Side */}
          <div className="flex-1 bg-black/50 p-4 flex items-center justify-center relative min-h-[300px]">
            <button 
              onClick={() => setSelectedDrawing(null)}
              className="absolute top-4 left-4 p-2 bg-black/50 rounded-full text-white hover:bg-white/20 transition-colors md:hidden"
            >
              <Icon name="back" />
            </button>
            <img 
              src={selectedDrawing.imageData} 
              alt={selectedDrawing.title} 
              className="max-w-full max-h-full object-contain shadow-2xl bg-white" 
            />
          </div>

          {/* Info Side */}
          <div className="w-full md:w-[400px] bg-surface flex flex-col border-l border-white/5">
            <div className="p-6 border-b border-white/5 flex-shrink-0 relative">
              <button 
                onClick={() => setSelectedDrawing(null)}
                className="absolute top-6 right-6 text-gray-400 hover:text-white hidden md:block"
              >
                <Icon name="x" />
              </button>

              <h2 className="text-2xl font-bold text-white mb-2">{selectedDrawing.title}</h2>
              <div 
                 onClick={() => { setSelectedDrawing(null); loadUserProfile(selectedDrawing.authorId); }}
                 className="flex items-center gap-2 mb-4 cursor-pointer hover:bg-white/5 p-2 -ml-2 rounded-lg transition-colors"
              >
                <img 
                   src={selectedDrawing.authorAvatar || `https://api.dicebear.com/7.x/initials/svg?seed=${selectedDrawing.authorName}`} 
                   alt={selectedDrawing.authorName}
                   className="w-10 h-10 rounded-full bg-gray-800 object-cover" 
                />
                <div>
                  <p className="text-sm text-white font-medium hover:text-primary transition-colors">{selectedDrawing.authorName}</p>
                  <p className="text-xs text-gray-400">{new Date(selectedDrawing.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
              <p className="text-gray-300 text-sm leading-relaxed">{selectedDrawing.description}</p>
              
              <div className="mt-4 flex gap-4">
                <button 
                  onClick={(e) => handleLike(e, selectedDrawing.id)}
                  className="flex items-center gap-2 bg-white/5 hover:bg-white/10 px-4 py-2 rounded-lg text-sm transition-colors text-white"
                >
                  <Icon name="heart" size={16} className={selectedDrawing.likes > 0 ? "fill-red-500 text-red-500" : ""} />
                  Curtir ({selectedDrawing.likes})
                </button>
                <button 
                  onClick={(e) => handleShare(e, selectedDrawing)}
                  className="flex items-center gap-2 bg-white/5 hover:bg-white/10 px-4 py-2 rounded-lg text-sm transition-colors text-white"
                >
                  <Icon name="share" size={16} />
                  Compartilhar ({selectedDrawing.shares || 0})
                </button>
              </div>
            </div>

            {/* Comments */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-dark/30 custom-scrollbar">
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
                Comentários ({selectedDrawing.comments.length})
              </h3>
              
              {selectedDrawing.comments.length === 0 ? (
                 <p className="text-gray-600 text-sm italic">Seja o primeiro a comentar!</p>
              ) : (
                selectedDrawing.comments.map(comment => (
                  <div key={comment.id} className="flex gap-3">
                    <img 
                      src={comment.authorAvatar || `https://api.dicebear.com/7.x/initials/svg?seed=${comment.authorName}`} 
                      className="w-8 h-8 rounded-full bg-gray-700 flex-shrink-0 object-cover cursor-pointer"
                      onClick={() => { setSelectedDrawing(null); loadUserProfile(comment.authorId); }}
                      alt=""
                    />
                    <div>
                      <div className="bg-white/5 rounded-2xl rounded-tl-none p-3 text-sm text-gray-200">
                        <span 
                           className="font-bold text-gray-400 block text-xs mb-1 cursor-pointer hover:text-white"
                           onClick={() => { setSelectedDrawing(null); loadUserProfile(comment.authorId); }}
                        >
                           {comment.authorName}
                        </span>
                        {comment.content}
                      </div>
                      <span className="text-xs text-gray-600 ml-2 mt-1 block">há instantes</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Comment Input */}
            <div className="p-4 border-t border-white/5 bg-surface z-10">
              {currentUser ? (
                <form onSubmit={handleCommentSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Escreva um comentário..."
                    className="flex-1 bg-dark rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary border border-white/5"
                  />
                  <button 
                    type="submit" 
                    disabled={!newComment.trim()}
                    className="bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-white p-2 rounded-lg transition-colors"
                  >
                    <Icon name="message" size={20} />
                  </button>
                </form>
              ) : (
                <button 
                  onClick={() => { setSelectedDrawing(null); setIsAuthModalOpen(true); }}
                  className="w-full bg-white/5 hover:bg-white/10 text-gray-400 text-sm py-2 rounded-lg"
                >
                  Entre para comentar
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderPublishModal = () => {
    if (!newDrawingData) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
        <div className="bg-surface w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl border border-white/10 flex flex-col max-h-[90vh]">
          <div className="p-6 border-b border-white/5 flex justify-between items-center">
             <h2 className="text-2xl font-bold text-white">Publicar Obra</h2>
             <button onClick={() => setNewDrawingData(null)} className="text-gray-400 hover:text-white"><Icon name="x" /></button>
          </div>
          
          <div className="p-6 overflow-y-auto custom-scrollbar">
            <div className="flex flex-col md:flex-row gap-6">
               <div className="w-full md:w-1/2">
                 <div className="aspect-square rounded-xl overflow-hidden border border-white/10 bg-dark flex items-center justify-center">
                   <img src={newDrawingData} alt="Preview" className="max-w-full max-h-full object-contain" />
                 </div>
               </div>
               
               <div className="w-full md:w-1/2 space-y-4">
                 <div>
                   <label className="block text-sm font-medium text-gray-400 mb-1">Título</label>
                   <input 
                     type="text" 
                     value={publishTitle}
                     onChange={(e) => setPublishTitle(e.target.value)}
                     className="w-full bg-dark border border-white/10 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-primary focus:outline-none"
                     placeholder="Dê um nome à sua arte"
                   />
                 </div>
                 
                 <div>
                   <div className="flex justify-between items-end mb-1">
                      <label className="block text-sm font-medium text-gray-400">Descrição</label>
                      <button 
                        onClick={handleAiDescription}
                        disabled={isGeneratingAi}
                        className="text-xs text-secondary hover:text-secondary/80 flex items-center gap-1 disabled:opacity-50"
                      >
                        <Icon name="sparkles" size={12} />
                        {isGeneratingAi ? "Gerando..." : "Gerar com IA"}
                      </button>
                   </div>
                   <textarea 
                     value={publishDesc}
                     onChange={(e) => setPublishDesc(e.target.value)}
                     className="w-full bg-dark border border-white/10 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-primary focus:outline-none h-32 resize-none"
                     placeholder="O que inspirou este desenho?"
                   />
                 </div>

                 <div>
                   <label className="block text-sm font-medium text-gray-400 mb-2">Visibilidade</label>
                   <div className="flex gap-4">
                     <button 
                       onClick={() => setIsPublic(true)}
                       className={`flex-1 py-3 px-4 rounded-xl border flex flex-col items-center gap-2 transition-all ${isPublic ? 'bg-primary/10 border-primary text-primary' : 'bg-dark border-transparent text-gray-500 hover:bg-white/5'}`}
                     >
                       <Icon name="globe" />
                       <span className="text-xs font-semibold">Público</span>
                     </button>
                     <button 
                       onClick={() => setIsPublic(false)}
                       className={`flex-1 py-3 px-4 rounded-xl border flex flex-col items-center gap-2 transition-all ${!isPublic ? 'bg-primary/10 border-primary text-primary' : 'bg-dark border-transparent text-gray-500 hover:bg-white/5'}`}
                     >
                       <Icon name="lock" />
                       <span className="text-xs font-semibold">Privado</span>
                     </button>
                   </div>
                 </div>
               </div>
            </div>
          </div>

          <div className="p-6 border-t border-white/5 flex justify-end gap-3 bg-surface">
            <button 
              onClick={() => setNewDrawingData(null)}
              className="px-6 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 font-medium transition-colors"
            >
              Cancelar
            </button>
            <button 
              onClick={handlePublish}
              disabled={!publishTitle.trim()}
              className="px-6 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white font-bold shadow-lg shadow-primary/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              Publicar
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-dark flex flex-col font-sans selection:bg-primary/30">
      {view === ViewState.EDITOR ? (
        <div className="flex-1 flex flex-col h-screen overflow-hidden p-4">
           <div className="mb-2 flex items-center gap-2 text-gray-400 hover:text-white cursor-pointer w-fit" onClick={() => setView(ViewState.GALLERY)}>
             <Icon name="back" size={16} />
             <span className="text-sm">Voltar para Galeria</span>
           </div>
           <DrawingCanvas 
             width={canvasConfig.width} 
             height={canvasConfig.height}
             onSave={handleSaveDrawing} 
             onCancel={() => setView(ViewState.GALLERY)} 
           />
        </div>
      ) : (
        <>
          {renderHeader()}
          {view === ViewState.PROFILE ? (
             renderProfile()
          ) : (
             <main className="flex-1 max-w-7xl mx-auto w-full">
               <div className="px-6 py-8">
                 <h2 className="text-3xl font-bold text-white mb-2">Galeria da Comunidade</h2>
                 <p className="text-gray-400">Explore o que outros artistas estão criando hoje.</p>
               </div>
               {renderGallery()}
             </main>
          )}
        </>
      )}

      {view === ViewState.SETUP && renderSetupModal()}
      {selectedDrawing && renderDetailsModal()}
      {newDrawingData && renderPublishModal()}
      {renderAuthModal()}
      <TutorialModal isOpen={isTutorialOpen} onClose={() => setIsTutorialOpen(false)} />
    </div>
  );
};

export default App;