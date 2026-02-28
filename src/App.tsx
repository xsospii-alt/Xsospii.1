import { useState, useEffect, useRef, useMemo } from 'react';
import Sidebar from './components/Sidebar';
import MessageItem from './components/MessageItem';
import InputArea from './components/InputArea';
import Canvas from './components/Canvas';
import { Chat, Message, Attachment, Artifact } from './types';
import { chatWithGeminiStream } from './services/geminiService';
import { v4 as uuidv4 } from 'uuid';
import { Zap, Menu, Plus, User, Layout, Code } from 'lucide-react';
import { motion } from 'motion/react';

export default function App() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentArtifact, setCurrentArtifact] = useState<Artifact | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const currentChat = chats.find(c => c.id === currentChatId);

  const projectFiles = useMemo(() => {
    const files: Record<string, Artifact> = {};
    currentChat?.messages.forEach(msg => {
      msg.artifacts?.forEach(art => {
        const id = art.filePath || art.id;
        if (!files[id] || (art.version || 0) >= (files[id].version || 0)) {
          files[id] = art;
        }
      });
    });
    return Object.values(files);
  }, [currentChat?.messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentChat?.messages, isStreaming]);

  useEffect(() => {
    const handleOpenArtifact = (e: any) => {
      setCurrentArtifact(e.detail);
    };
    window.addEventListener('open-artifact', handleOpenArtifact);
    return () => window.removeEventListener('open-artifact', handleOpenArtifact);
  }, []);

  const handleNewChat = () => {
    const newChat: Chat = {
      id: uuidv4(),
      title: 'New Thread',
      messages: [],
      updatedAt: Date.now()
    };
    setChats([newChat, ...chats]);
    setCurrentChatId(newChat.id);
  };

  const handleSelectChat = (id: string) => {
    setCurrentChatId(id);
    setCurrentArtifact(null);
  };

  const parseArtifacts = (text: string): { text: string, artifacts: Artifact[] } => {
    const artifactRegex = /<artifact\s+type="([^"]+)"\s+title="([^"]+)"(?:\s+filePath="([^"]*)")?(?:\s+version="([^"]*)")?>([\s\S]*?)<\/artifact>/g;
    const artifacts: Artifact[] = [];
    let match;

    // Extract closed artifacts
    while ((match = artifactRegex.exec(text)) !== null) {
      const type = match[1] as any;
      const title = match[2];
      const filePath = match[3];
      const version = match[4] ? parseInt(match[4]) : 1;
      const content = match[5].trim();
      
      const stableId = filePath || `artifact-${type}-${title}`.replace(/\s+/g, '-').toLowerCase();
      
      artifacts.push({
        id: stableId,
        type,
        title,
        filePath,
        version,
        content
      });
    }

    // Check for a currently open artifact (streaming)
    const openArtifactRegex = /<artifact\s+type="([^"]+)"\s+title="([^"]+)"(?:\s+filePath="([^"]*)")?(?:\s+version="([^"]*)")?>([\s\S]*?)$/;
    const openMatch = text.match(openArtifactRegex);
    if (openMatch) {
      const type = openMatch[1] as any;
      const title = openMatch[2];
      const filePath = openMatch[3];
      const version = openMatch[4] ? parseInt(openMatch[4]) : 1;
      const content = openMatch[5].trim();
      
      const stableId = filePath || `artifact-${type}-${title}`.replace(/\s+/g, '-').toLowerCase();
      
      // Only add if not already in closed artifacts
      if (!artifacts.find(a => a.id === stableId)) {
        artifacts.push({
          id: stableId,
          type,
          title,
          filePath,
          version,
          content,
          isPartial: true
        });
      }
    }
    
    // Remove all artifact content (closed or open) from the clean text
    const cleanText = text.replace(/<artifact[\s\S]*?(?:<\/artifact>|$)/g, '').trim();
    return { text: cleanText, artifacts };
  };

  const handleSend = async (text: string, attachments: Attachment[]) => {
    if (!currentChatId) {
      const newChat: Chat = {
        id: uuidv4(),
        title: text.slice(0, 30) || 'New Thread',
        messages: [],
        updatedAt: Date.now()
      };
      setChats([newChat, ...chats]);
      setCurrentChatId(newChat.id);
      await sendMessage(newChat.id, text, attachments);
    } else {
      await sendMessage(currentChatId, text, attachments);
    }
  };

  const sendMessage = async (chatId: string, text: string, attachments: Attachment[]) => {
    const userMessage: Message = {
      id: uuidv4(),
      role: 'user',
      text,
      attachments
    };

    setChats(prev => prev.map(c => 
      c.id === chatId ? { ...c, messages: [...c.messages, userMessage] } : c
    ));

    setIsStreaming(true);
    const modelMessageId = uuidv4();
    const modelMessage: Message = {
      id: modelMessageId,
      role: 'model',
      text: '',
      isStreaming: true
    };

    setChats(prev => prev.map(c => 
      c.id === chatId ? { ...c, messages: [...c.messages, modelMessage] } : c
    ));

    try {
      const chat = chats.find(c => c.id === chatId);
      const history = chat ? chat.messages.map(m => ({
        role: m.role,
        parts: [
          ...(m.attachments?.map(a => ({
            inlineData: { data: a.data, mimeType: a.mimeType }
          })) || []),
          { text: m.text }
        ]
      })) : [];

      const currentMessages = [...history, {
        role: 'user',
        parts: [
          ...(attachments.map(a => ({
            inlineData: { data: a.data, mimeType: a.mimeType }
          })) || []),
          { text }
        ]
      }];

      let fullResponse = '';
      let currentArtifacts: Artifact[] = [];

      const stream = chatWithGeminiStream(currentMessages, (artifact) => {
        // Handle tool-generated artifacts (like images)
        setCurrentArtifact(artifact);
        setChats(prev => prev.map(c => 
          c.id === chatId ? {
            ...c,
            messages: c.messages.map(m => 
              m.id === modelMessageId ? { 
                ...m, 
                artifacts: [...(m.artifacts || []), artifact] 
              } : m
            )
          } : c
        ));
      });

      for await (const chunk of stream) {
        fullResponse += chunk;
        const { text: cleanText, artifacts } = parseArtifacts(fullResponse);
        
        if (artifacts.length > 0) {
          currentArtifacts = artifacts;
          // Set the most recent artifact as active
          setCurrentArtifact(artifacts[artifacts.length - 1]);
        }

        setChats(prev => prev.map(c => 
          c.id === chatId ? {
            ...c,
            messages: c.messages.map(m => 
              m.id === modelMessageId ? { 
                ...m, 
                text: artifacts.length > 0 ? cleanText : fullResponse,
                artifacts: artifacts.length > 0 ? artifacts : m.artifacts
              } : m
            )
          } : c
        ));
      }

      setChats(prev => prev.map(c => 
        c.id === chatId ? {
          ...c,
          messages: c.messages.map(m => 
            m.id === modelMessageId ? { 
              ...m, 
              isStreaming: false
            } : m
          )
        } : c
      ));
    } catch (error: any) {
      console.error("Chat error:", error);
      let errorMessage = "An unexpected error occurred. Please try again.";
      
      // Check for quota errors (429)
      if (error.message?.includes("429") || error.message?.toLowerCase().includes("quota") || error.message?.includes("RESOURCE_EXHAUSTED")) {
        errorMessage = "API quota exceeded. Please check your plan or wait a moment before trying again.";
      } else if (error.message) {
        errorMessage = error.message;
      }

      setChats(prev => prev.map(c => 
        c.id === chatId ? {
          ...c,
          messages: c.messages.map(m => 
            m.id === modelMessageId ? { 
              ...m, 
              text: errorMessage,
              isStreaming: false,
              isError: true
            } : m
          )
        } : c
      ));
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <div className="flex h-screen bg-brand-bg font-sans selection:bg-brand-accent selection:text-brand-dark overflow-hidden">
      <Sidebar 
        chats={chats} 
        currentChatId={currentChatId} 
        onSelectChat={handleSelectChat} 
        onNewChat={handleNewChat}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <main className="flex-1 flex flex-col min-w-0 relative overflow-hidden">
        <header className="h-14 flex items-center justify-between px-5 md:px-8 border-b border-brand-border/20 bg-brand-bg/50 backdrop-blur-xl z-30">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden p-2 text-brand-muted hover:text-brand-accent hover:bg-brand-surface rounded-xl transition-all"
            >
              <Menu size={20} />
            </button>
            <div className="flex flex-col">
              <h1 className="text-[10px] font-black uppercase tracking-[0.15em] text-brand-accent">
                {currentChat?.title || 'Spark Engine'}
              </h1>
              <div className="flex items-center gap-1.5">
                <div className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[8px] font-bold text-brand-muted uppercase tracking-widest">Neural Link Active</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={handleNewChat}
              className="p-2 text-brand-muted hover:text-brand-accent hover:bg-brand-surface rounded-xl transition-all"
            >
              <Plus size={18} />
            </button>
            <div className="w-8 h-8 rounded-xl bg-brand-surface border border-brand-border/30 flex items-center justify-center text-brand-muted overflow-hidden">
              <User size={16} />
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto scroll-smooth">
          <div className="max-w-3xl mx-auto">
            {!currentChat || currentChat.messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-8 mt-12 text-center">
                <motion.div 
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                  className="w-16 h-16 md:w-20 md:h-20 bg-brand-accent text-brand-dark rounded-[1.5rem] flex items-center justify-center mb-8 shadow-[0_0_40px_rgba(244,245,246,0.05)]"
                >
                  <Zap size={32} className="fill-brand-dark md:w-10 md:h-10" />
                </motion.div>
                <h2 className="text-2xl md:text-4xl font-black text-brand-accent mb-3 tracking-tighter">
                  How can I assist you?
                </h2>
                <p className="text-brand-muted max-w-sm text-xs md:text-sm font-medium leading-relaxed opacity-50">
                  Spark Intelligence is ready to process your requests and synthesize complex information.
                </p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-12 w-full max-w-xl">
                  {[
                    { icon: <Layout size={14} />, title: "Design a modern UI", desc: "Create sleek interfaces with React" },
                    { icon: <Code size={14} />, title: "Debug complex logic", desc: "Analyze and fix code bottlenecks" },
                  ].map((item, i) => (
                    <button 
                      key={i}
                      onClick={() => handleSend(item.title, [])}
                      className="p-4 bg-brand-surface border border-brand-border/20 rounded-2xl text-left hover:border-brand-accent/20 transition-all group"
                    >
                      <div className="w-8 h-8 bg-brand-bg rounded-lg flex items-center justify-center text-brand-muted group-hover:text-brand-accent transition-colors mb-3">
                        {item.icon}
                      </div>
                      <div className="text-xs font-bold text-brand-accent mb-0.5">{item.title}</div>
                      <div className="text-[10px] text-brand-muted font-medium">{item.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="pb-24">
                {currentChat.messages.map((message) => (
                  <MessageItem key={message.id} message={message} />
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </div>

        <InputArea onSend={handleSend} disabled={isStreaming} />
        
        <Canvas 
          artifact={currentArtifact} 
          projectFiles={projectFiles}
          onSelectArtifact={setCurrentArtifact}
          onClose={() => setCurrentArtifact(null)} 
        />
      </main>
    </div>
  );
}
