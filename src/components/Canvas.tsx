import { Artifact } from '../types';
import { X, Code, Image as ImageIcon, FileText, Layout, Loader2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'motion/react';

interface CanvasProps {
  artifact: Artifact | null;
  onClose: () => void;
}

export default function Canvas({ artifact, onClose }: CanvasProps) {
  if (!artifact) return null;

  const getIcon = () => {
    switch (artifact.type) {
      case 'code': return <Code size={18} />;
      case 'image': return <ImageIcon size={18} />;
      case 'html': return <Layout size={18} />;
      case 'image_generating': return <Loader2 size={18} className="animate-spin" />;
      default: return <FileText size={18} />;
    }
  };

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="fixed inset-0 md:inset-y-0 md:right-0 md:left-auto md:w-[500px] lg:w-[600px] bg-brand-surface border-l border-brand-border flex flex-col h-full shadow-2xl z-50"
      >
        <div className="flex items-center justify-between p-4 border-b border-brand-border">
          <div className="flex items-center gap-3 text-brand-light font-medium">
            <div className="w-8 h-8 bg-brand-dark rounded-lg flex items-center justify-center text-brand-gray">
              {getIcon()}
            </div>
            <span className="truncate max-w-[200px] md:max-w-[350px]">{artifact.title}</span>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-brand-gray hover:text-brand-light hover:bg-brand-dark rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-brand-dark p-4 md:p-6">
          {artifact.type === 'image' && (
            <div className="rounded-xl overflow-hidden border border-brand-border shadow-sm bg-brand-surface">
              <img src={artifact.content} alt={artifact.title} className="w-full h-auto object-cover" />
            </div>
          )}

          {artifact.type === 'image_generating' && (
            <div className="flex flex-col items-center justify-center h-full text-brand-gray gap-4">
              <Loader2 size={40} className="animate-spin text-brand-border" />
              <p className="text-sm font-medium">Generating image...</p>
              <p className="text-xs text-brand-gray text-center max-w-xs">{artifact.title}</p>
            </div>
          )}

          {artifact.type === 'code' && (
            <div className="rounded-xl overflow-hidden border border-brand-border shadow-sm bg-brand-surface text-brand-light p-4 font-mono text-sm whitespace-pre-wrap">
              {artifact.content}
            </div>
          )}

          {artifact.type === 'html' && (
            <div className="rounded-xl overflow-hidden border border-brand-border shadow-sm bg-white h-full min-h-[400px]">
              <iframe 
                srcDoc={artifact.content} 
                className="w-full h-full border-none"
                title={artifact.title}
                sandbox="allow-scripts"
              />
            </div>
          )}

          {artifact.type === 'markdown' && (
            <div className="prose prose-invert max-w-none bg-brand-surface p-4 md:p-6 rounded-xl border border-brand-border shadow-sm">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {artifact.content}
              </ReactMarkdown>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
