import { Artifact } from '../types';
import { X, Code, Image as ImageIcon, FileText, Layout, Loader2, Eye, Terminal, ChevronLeft } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'motion/react';
import { useState, useEffect } from 'react';

interface CanvasProps {
  artifact: Artifact | null;
  projectFiles: Artifact[];
  onSelectArtifact: (artifact: Artifact) => void;
  onClose: () => void;
}

export default function Canvas({ artifact, projectFiles, onSelectArtifact, onClose }: CanvasProps) {
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [isProjectSidebarOpen, setIsProjectSidebarOpen] = useState(true);

  useEffect(() => {
    if (artifact?.type === 'code') {
      setViewMode('code');
    } else {
      setViewMode('preview');
    }
  }, [artifact?.id, artifact?.type]);

  if (!artifact) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case 'code': return <Code size={16} />;
      case 'image': return <ImageIcon size={16} />;
      case 'html': return <Layout size={16} />;
      case 'image_generating': return <Loader2 size={16} className="animate-spin" />;
      default: return <FileText size={16} />;
    }
  };

  const showToggle = artifact.type === 'html' || artifact.type === 'code';
  const hasMultipleFiles = projectFiles.length > 1;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 35, stiffness: 300 }}
        className="fixed inset-0 md:inset-y-0 md:right-0 md:left-auto md:w-[600px] lg:w-[850px] bg-brand-surface border-l border-brand-border/20 flex flex-col h-full shadow-[0_0_80px_rgba(0,0,0,0.4)] z-[100]"
      >
        <div className="flex items-center justify-between p-4 md:p-6 border-b border-brand-border/20 bg-brand-bg/50 backdrop-blur-xl">
          <div className="flex items-center gap-3 text-brand-accent font-black uppercase tracking-[0.15em] text-[10px]">
            <div className="w-8 h-8 bg-brand-bg rounded-xl flex items-center justify-center text-brand-muted border border-brand-border/50">
              {getIcon(artifact.type)}
            </div>
            <div className="flex flex-col">
              <span className="truncate max-w-[150px] md:max-w-[300px]">{artifact.title}</span>
              {artifact.filePath && (
                <span className="text-[8px] text-brand-muted font-mono lowercase tracking-normal">
                  {artifact.filePath} {artifact.version ? `v${artifact.version}` : ''}
                </span>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={onClose}
              className="md:hidden flex items-center gap-1 p-2 text-brand-muted hover:text-brand-accent hover:bg-brand-bg rounded-xl transition-all active:scale-90 mr-2"
            >
              <ChevronLeft size={20} />
              <span className="text-[9px] font-black uppercase tracking-widest">Chat</span>
            </button>
            
            {showToggle && (
              <div className="flex bg-brand-bg p-1 rounded-lg border border-brand-border/30 mr-2">
                <button 
                  onClick={() => setViewMode('preview')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-widest transition-all ${
                    viewMode === 'preview' 
                      ? 'bg-brand-accent text-brand-dark shadow-md' 
                      : 'text-brand-muted hover:text-brand-accent'
                  }`}
                >
                  <Eye size={10} />
                  Preview
                </button>
                <button 
                  onClick={() => setViewMode('code')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-widest transition-all ${
                    viewMode === 'code' 
                      ? 'bg-brand-accent text-brand-dark shadow-md' 
                      : 'text-brand-muted hover:text-brand-accent'
                  }`}
                >
                  <Terminal size={10} />
                  Code
                </button>
              </div>
            )}
            <button 
              onClick={onClose}
              className="p-2 text-brand-muted hover:text-brand-accent hover:bg-brand-bg rounded-xl transition-all active:scale-90"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          {/* Project Sidebar */}
          {hasMultipleFiles && isProjectSidebarOpen && (
            <div className="w-48 border-r border-brand-border/10 bg-brand-bg/30 flex flex-col overflow-hidden">
              <div className="p-4 border-b border-brand-border/10">
                <h3 className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-muted">Project Files</h3>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {projectFiles.map((file) => (
                  <button
                    key={file.id}
                    onClick={() => onSelectArtifact(file)}
                    className={`w-full flex items-center gap-2 p-2 rounded-lg text-left transition-all group ${
                      artifact.id === file.id || (artifact.filePath && artifact.filePath === file.filePath)
                        ? 'bg-brand-accent/10 text-brand-accent' 
                        : 'text-brand-muted hover:bg-brand-surface hover:text-brand-accent'
                    }`}
                  >
                    <div className={artifact.id === file.id || (artifact.filePath && artifact.filePath === file.filePath) ? 'text-brand-accent' : 'text-brand-muted group-hover:text-brand-accent'}>
                      {getIcon(file.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-bold truncate">
                        {file.title} {file.version && file.version > 1 && artifact.filePath === file.filePath && artifact.version !== file.version ? `(Latest: v${file.version})` : ''}
                      </div>
                      {file.filePath && (
                        <div className="text-[8px] opacity-40 truncate font-mono">{file.filePath}</div>
                      )}
                    </div>
                    {file.isPartial && (
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-pulse" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Main Content Area */}
          <div className="flex-1 overflow-y-auto bg-brand-bg p-4 md:p-8">
            {artifact.type === 'image' && (
              <div className="rounded-[1.5rem] overflow-hidden border border-brand-border/20 shadow-xl bg-brand-surface p-1.5">
                <img src={artifact.content} alt={artifact.title} className="w-full h-auto object-cover rounded-[1rem]" referrerPolicy="no-referrer" />
              </div>
            )}

            {artifact.type === 'image_generating' && (
              <div className="flex flex-col items-center justify-center h-full text-brand-muted gap-4">
                <div className="relative">
                  <div className="absolute inset-0 blur-xl bg-brand-accent/10 animate-pulse" />
                  <Loader2 size={48} className="animate-spin text-brand-accent relative" />
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-accent mb-1">Neural Synthesis</p>
                  <p className="text-[9px] font-bold opacity-30 max-w-xs">{artifact.title}</p>
                </div>
              </div>
            )}

            {viewMode === 'code' && (artifact.type === 'code' || artifact.type === 'html') && (
              <div className="rounded-[1.5rem] overflow-hidden border border-brand-border/20 shadow-xl bg-brand-surface text-brand-accent/80 p-6 font-mono text-xs leading-relaxed whitespace-pre-wrap selection:bg-brand-accent selection:text-brand-dark">
                {artifact.content}
              </div>
            )}

            {viewMode === 'preview' && artifact.type === 'html' && (
              <div className="rounded-[1.5rem] overflow-hidden border border-brand-border/20 shadow-xl bg-white h-full min-h-[400px] p-1.5">
                <iframe 
                  srcDoc={artifact.content} 
                  className="w-full h-full border-none rounded-[1rem]"
                  title={artifact.title}
                  sandbox="allow-scripts"
                />
              </div>
            )}

            {artifact.type === 'markdown' && (
              <div className="prose prose-invert prose-sm max-w-none bg-brand-surface p-6 md:p-10 rounded-[2rem] border border-brand-border/20 shadow-xl selection:bg-brand-accent selection:text-brand-dark">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {artifact.content}
                </ReactMarkdown>
              </div>
            )}
          </div>
        </div>
        
        <div className="p-4 border-t border-brand-border/20 bg-brand-bg/50 backdrop-blur-xl flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-accent" />
              <span className="text-[8px] font-black uppercase tracking-widest text-brand-muted">Artifact Engine v2.5</span>
            </div>
            {hasMultipleFiles && (
              <button 
                onClick={() => setIsProjectSidebarOpen(!isProjectSidebarOpen)}
                className="text-[8px] font-black uppercase tracking-widest text-brand-muted hover:text-brand-accent transition-colors"
              >
                {isProjectSidebarOpen ? 'Hide Files' : 'Show Files'}
              </button>
            )}
          </div>
          <button 
            onClick={onClose}
            className="text-[9px] font-black uppercase tracking-widest text-brand-accent hover:underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
