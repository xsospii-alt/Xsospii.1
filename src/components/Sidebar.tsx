import { Plus, MessageSquare, Settings, Zap, X, Clock, Layout, Code, Image as ImageIcon, FileText } from 'lucide-react';
import { Chat, Artifact } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface SidebarProps {
  chats: Chat[];
  currentChatId: string | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ chats, currentChatId, onSelectChat, onNewChat, isOpen, onClose }: SidebarProps) {
  const currentChat = chats.find(c => c.id === currentChatId);
  
  // Extract all artifacts from all messages in the current chat
  const artifacts: Artifact[] = currentChat?.messages
    .flatMap(m => m.artifacts || []) || [];

  // Remove duplicate artifacts by ID (in case of streaming updates)
  const uniqueArtifacts = Array.from(new Map(artifacts.map(a => [a.id, a])).values());

  const getArtifactIcon = (type: string) => {
    switch (type) {
      case 'code': return <Code size={12} />;
      case 'image': return <ImageIcon size={12} />;
      case 'html': return <Layout size={12} />;
      default: return <FileText size={12} />;
    }
  };

  const sidebarContent = (
    <div className="w-64 bg-brand-surface text-brand-muted flex flex-col h-full border-r border-brand-border/30">
      <div className="p-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-brand-accent text-brand-dark rounded-lg flex items-center justify-center shadow-lg shadow-brand-accent/5">
            <Zap size={16} className="fill-brand-dark" />
          </div>
          <span className="text-brand-accent font-bold text-base tracking-tight">Spark</span>
        </div>
        <button onClick={onClose} className="md:hidden p-1.5 text-brand-muted hover:text-brand-accent transition-colors">
          <X size={18} />
        </button>
      </div>
      
      <div className="px-4 mb-4">
        <button 
          onClick={() => { onNewChat(); onClose(); }}
          className="w-full flex items-center justify-center gap-2 bg-brand-accent text-brand-dark px-4 py-2.5 rounded-lg transition-all font-bold text-xs hover:opacity-90 active:scale-[0.98] shadow-lg shadow-brand-accent/5"
        >
          <Plus size={14} />
          New Thread
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 space-y-4 scrollbar-hide">
        {/* Threads Section */}
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 px-3 mb-1.5 opacity-30">
            <Clock size={10} />
            <span className="text-[9px] font-black uppercase tracking-[0.2em]">Threads</span>
          </div>
          
          {chats.length === 0 && (
            <div className="px-3 py-4 text-center text-[10px] opacity-20 italic">
              No threads yet
            </div>
          )}

          {chats.map(chat => (
            <button
              key={chat.id}
              onClick={() => { onSelectChat(chat.id); onClose(); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-left transition-all group ${
                currentChatId === chat.id 
                  ? 'bg-brand-bg text-brand-accent border border-brand-border/20' 
                  : 'hover:bg-brand-bg/40 text-brand-muted hover:text-brand-accent'
              }`}
            >
              <MessageSquare size={14} className={currentChatId === chat.id ? 'text-brand-accent' : 'text-brand-muted group-hover:text-brand-accent'} />
              <span className="truncate flex-1 font-medium">{chat.title || 'New Thread'}</span>
            </button>
          ))}
        </div>

        {/* Artifacts Section */}
        {uniqueArtifacts.length > 0 && (
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 px-3 mb-1.5 opacity-30">
              <Layout size={10} />
              <span className="text-[9px] font-black uppercase tracking-[0.2em]">Artifacts</span>
            </div>
            
            {uniqueArtifacts.map((artifact, idx) => (
              <button
                key={`${artifact.id}-${idx}`}
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('open-artifact', { detail: artifact }));
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[11px] text-left transition-all hover:bg-brand-bg/40 text-brand-muted hover:text-brand-accent group"
              >
                <div className="text-brand-muted group-hover:text-brand-accent">
                  {getArtifactIcon(artifact.type)}
                </div>
                <span className="truncate flex-1 font-medium">{artifact.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 border-t border-brand-border/20">
        <button className="flex items-center gap-2.5 text-xs text-brand-muted hover:text-brand-accent transition-all w-full px-3 py-2.5 rounded-lg hover:bg-brand-bg/40 group">
          <Settings size={14} className="group-hover:rotate-45 transition-transform duration-500" />
          <span className="font-medium">Settings</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden md:flex h-full">
        {sidebarContent}
      </div>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 bg-brand-dark/80 backdrop-blur-md z-40 md:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed inset-y-0 left-0 z-50 md:hidden"
            >
              {sidebarContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
