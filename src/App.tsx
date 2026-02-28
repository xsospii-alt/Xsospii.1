import { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import MessageItem from './components/MessageItem';
import InputArea from './components/InputArea';
import Canvas from './components/Canvas';
import { Chat, Message, Attachment, Artifact } from './types';
import { chatWithGeminiStream } from './services/geminiService';
import { v4 as uuidv4 } from 'uuid';
import { Zap, Menu, Plus } from 'lucide-react';

export default function App() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [currentArtifact, setCurrentArtifact] = useState<Artifact | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const currentChat = chats.find(c => c.id === currentChatId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentChat?.messages]);

  const handleNewChat = () => {
    const newChat: Chat = {
      id: uuidv4(),
      title: 'New Chat',
      messages: [],
      updatedAt: Date.now()
    };
    setChats(prev => [newChat, ...prev]);
    setCurrentChatId(newChat.id);
    setCurrentArtifact(null);
  };

  const handleSelectChat = (id: string) => {
    setCurrentChatId(id);
    setCurrentArtifact(null);
  };

  const parseArtifacts = (text: string): { text: string, artifact: Artifact | null } => {
    const artifactRegex = /<artifact\s+type="([^"]+)"\s+title="([^"]+)">([\s\S]*?)<\/artifact>/;
    const match = text.match(artifactRegex);
    
    if (match) {
      const artifact: Artifact = {
        id: uuidv4(),
        type: match[1] as any,
        title: match[2],
        content: match[3].trim()
      };
      const cleanText = text.replace(artifactRegex, `\n\n*Created artifact: ${artifact.title}*\n\n`).trim();
      return { text: cleanText, artifact };
    }
    return { text, artifact: null };
  };

  const handleSend = async (text: string, attachments: Attachment[]) => {
    let chatId = currentChatId;
    let newChats = [...chats];
    
    if (!chatId) {
      chatId = uuidv4();
      const newChat: Chat = {
        id: chatId,
        title: text.slice(0, 30) || 'New Chat',
        messages: [],
        updatedAt: Date.now()
      };
      newChats = [newChat, ...newChats];
      setChats(newChats);
      setCurrentChatId(chatId);
    }

    const userMessage: Message = {
      id: uuidv4(),
      role: 'user',
      text,
      attachments
    };

    const modelMessageId = uuidv4();
    const modelMessage: Message = { id: modelMessageId, role: 'model', text: '', isStreaming: true };

    setChats(prev => prev.map(c => 
      c.id === chatId 
        ? { ...c, messages: [...c.messages, userMessage, modelMessage], title: c.messages.length === 0 ? text.slice(0, 30) || 'New Chat' : c.title, updatedAt: Date.now() }
        : c
    ));

    setIsStreaming(true);

    try {
      // Prepare history for Gemini
      const currentChat = newChats.find(c => c.id === chatId);
      const history = currentChat ? [...currentChat.messages, userMessage] : [userMessage];
      
      const formattedHistory = history.map(msg => {
        const parts: any[] = [];
        if (msg.text) parts.push({ text: msg.text });
        if (msg.attachments) {
          msg.attachments.forEach(att => {
            if (att.data) {
              parts.push({ inlineData: { data: att.data, mimeType: att.mimeType } });
            }
          });
        }
        return { role: msg.role, parts };
      });

      const stream = chatWithGeminiStream(formattedHistory, (artifact) => {
        setCurrentArtifact(artifact);
      });

      let fullText = "";
      for await (const chunk of stream) {
        fullText += chunk;
        
        const { text: cleanText, artifact } = parseArtifacts(fullText);
        if (artifact) {
          setCurrentArtifact(artifact);
        }

        setChats(prev => prev.map(c => 
          c.id === chatId 
            ? { 
                ...c, 
                messages: c.messages.map(m => 
                  m.id === modelMessageId ? { ...m, text: cleanText } : m
                ) 
              }
            : c
        ));
      }

      const { text: finalText, artifact: finalArtifact } = parseArtifacts(fullText);
      if (finalArtifact) {
        setCurrentArtifact(finalArtifact);
      }

      setChats(prev => prev.map(c => 
        c.id === chatId 
          ? { 
              ...c, 
              messages: c.messages.map(m => 
                m.id === modelMessageId ? { ...m, text: finalText, isStreaming: false, artifact: finalArtifact || undefined } : m
              ) 
            }
          : c
      ));

    } catch (error) {
      console.error("Chat error:", error);
      setChats(prev => prev.map(c => 
        c.id === chatId 
          ? { 
              ...c, 
              messages: c.messages.map(m => 
                m.id === modelMessageId ? { ...m, text: "Sorry, I encountered an error processing your request.", isStreaming: false } : m
              ) 
            }
          : c
      ));
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <div className="flex h-screen bg-brand-dark font-sans overflow-hidden">
      <Sidebar 
        chats={chats} 
        currentChatId={currentChatId} 
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      
      <div className="flex-1 flex flex-col h-full relative">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 border-b border-brand-border bg-brand-surface sticky top-0 z-30">
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 text-brand-gray hover:text-brand-light"
          >
            <Menu size={24} />
          </button>
          <div className="flex items-center gap-2 font-semibold text-brand-light">
            <Zap size={20} className="fill-brand-light" />
            Spark AI
          </div>
          <button 
            onClick={handleNewChat}
            className="p-2 text-brand-gray hover:text-brand-light"
          >
            <Plus size={24} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto">
          {currentChat?.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-brand-gray p-8 text-center">
              <div className="w-16 h-16 bg-brand-surface rounded-2xl shadow-sm flex items-center justify-center mb-6">
                <Zap size={32} className="fill-brand-light text-brand-light" />
              </div>
              <h2 className="text-2xl font-semibold text-brand-light mb-2">How can I help you today?</h2>
              <p className="max-w-md text-sm leading-relaxed">
                I'm Spark AI, a premium multimodal assistant. I can analyze images, listen to audio, generate pictures, write code, and create files.
              </p>
            </div>
          ) : (
            <div className="pb-8">
              {currentChat?.messages.map(msg => (
                <MessageItem key={msg.id} message={msg} />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
        
        <InputArea onSend={handleSend} disabled={isStreaming} />
      </div>

      {currentArtifact && (
        <Canvas 
          artifact={currentArtifact} 
          onClose={() => setCurrentArtifact(null)} 
        />
      )}
    </div>
  );
}
