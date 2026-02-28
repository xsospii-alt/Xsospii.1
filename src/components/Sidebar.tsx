import { Plus, MessageSquare, Settings, Zap, X } from 'lucide-react';
import { Chat } from '../types';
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
  const sidebarContent = (
    <div className="w-72 bg-brand-surface text-brand-gray flex flex-col h-full border-r border-brand-border shadow-2xl md:shadow-none">
      <div className="p-4 flex items-center justify-between text-brand-light font-semibold text-xl tracking-tight">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-brand-light text-brand-dark rounded-lg flex items-center justify-center">
            <Zap size={20} className="fill-brand-dark" />
          </div>
          Spark AI
        </div>
        <button onClick={onClose} className="md:hidden p-2 text-brand-gray hover:text-brand-light">
          <X size={20} />
        </button>
      </div>
      
      <div className="p-3">
        <button 
          onClick={() => { onNewChat(); onClose(); }}
          className="w-full flex items-center gap-2 bg-brand-dark hover:bg-brand-border text-brand-light px-4 py-3 rounded-2xl transition-colors font-medium text-sm shadow-sm"
        >
          <Plus size={18} />
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        <div className="text-xs font-semibold text-brand-gray uppercase tracking-wider mb-3 px-2 opacity-50">Recent</div>
        {chats.map(chat => (
          <button
            key={chat.id}
            onClick={() => { onSelectChat(chat.id); onClose(); }}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-left transition-all ${
              currentChatId === chat.id 
                ? 'bg-brand-dark text-brand-light ring-1 ring-brand-border' 
                : 'hover:bg-brand-dark/50 text-brand-gray hover:text-brand-light'
            }`}
          >
            <MessageSquare size={16} className={currentChatId === chat.id ? 'text-brand-light' : 'text-brand-gray'} />
            <span className="truncate flex-1">{chat.title || 'New Chat'}</span>
          </button>
        ))}
      </div>

      <div className="p-4 border-t border-brand-border">
        <button className="flex items-center gap-3 text-sm text-brand-gray hover:text-brand-light transition-colors w-full px-3 py-3 rounded-xl hover:bg-brand-dark">
          <Settings size={18} />
          Settings
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden md:flex h-full">
        {sidebarContent}
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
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
