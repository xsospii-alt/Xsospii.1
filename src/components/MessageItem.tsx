import { Message } from '../types';
import { User, Play, Square, FileText, Image as ImageIcon, Music, Zap } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useState, useRef, useEffect } from 'react';
import { generateTTS } from '../services/geminiService';

interface MessageItemProps {
  message: Message;
}

export default function MessageItem({ message }: MessageItemProps) {
  const isModel = message.role === 'model';
  const [isPlaying, setIsPlaying] = useState(false);
  const [loadingTTS, setLoadingTTS] = useState(false);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      if (audioSourceRef.current) {
        audioSourceRef.current.stop();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  const handlePlayTTS = async () => {
    if (isPlaying) {
      audioSourceRef.current?.stop();
      setIsPlaying(false);
      return;
    }

    try {
      setLoadingTTS(true);
      const base64Audio = await generateTTS(message.text);
      
      const binaryString = atob(base64Audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
      }
      
      const int16Array = new Int16Array(bytes.buffer);
      const float32Array = new Float32Array(int16Array.length);
      for (let i = 0; i < int16Array.length; i++) {
          float32Array[i] = int16Array[i] / 32768.0;
      }
      
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = audioContext;
      
      const audioBuffer = audioContext.createBuffer(1, float32Array.length, 24000);
      audioBuffer.getChannelData(0).set(float32Array);
      
      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      source.onended = () => setIsPlaying(false);
      
      source.start();
      audioSourceRef.current = source;
      setIsPlaying(true);
    } catch (e) {
      console.error("Failed to play TTS", e);
    } finally {
      setLoadingTTS(false);
    }
  };

  return (
    <div className={`flex gap-3 md:gap-4 p-4 md:p-6 ${isModel ? 'bg-brand-surface border-y border-brand-border' : 'bg-transparent'}`}>
      <div className={`w-8 h-8 md:w-9 md:h-9 rounded-xl flex items-center justify-center shrink-0 ${
        isModel ? 'bg-brand-light text-brand-dark' : 'bg-brand-border text-brand-light'
      }`}>
        {isModel ? <Zap size={18} className="fill-brand-dark md:w-5 md:h-5" /> : <User size={18} className="md:w-5 md:h-5" />}
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="font-bold text-xs md:text-sm text-brand-light/80 mb-1 uppercase tracking-tight">
          {isModel ? 'Spark AI' : 'You'}
        </div>
        
        {message.attachments && message.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {message.attachments.map((att, i) => (
              <div key={i} className="relative group rounded-xl overflow-hidden border border-brand-border bg-brand-dark p-2 flex items-center gap-2 max-w-[240px]">
                {att.type === 'image' ? (
                  <img src={att.url} alt="attachment" className="w-12 h-12 md:w-16 md:h-16 object-cover rounded-lg" />
                ) : att.type === 'audio' ? (
                  <div className="w-10 h-10 md:w-12 md:h-12 bg-brand-surface rounded-lg flex items-center justify-center">
                    <Music size={20} className="text-brand-gray" />
                  </div>
                ) : (
                  <div className="w-10 h-10 md:w-12 md:h-12 bg-brand-surface rounded-lg flex items-center justify-center">
                    <FileText size={20} className="text-brand-gray" />
                  </div>
                )}
                <div className="text-xs text-brand-gray truncate flex-1 pr-2 font-medium">
                  {att.name || 'Attachment'}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="prose prose-invert prose-sm md:prose-base prose-p:text-brand-light prose-headings:text-brand-light prose-a:text-blue-400 prose-code:text-brand-light prose-pre:bg-brand-dark max-w-none text-brand-light leading-relaxed">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {message.text}
          </ReactMarkdown>
        </div>

        {isModel && !message.isStreaming && message.text && (
          <div className="mt-4 flex items-center gap-2">
            <button 
              onClick={handlePlayTTS}
              disabled={loadingTTS}
              className="flex items-center gap-1.5 text-[11px] md:text-xs font-bold text-brand-gray hover:text-brand-light transition-all bg-brand-dark border border-brand-border px-3 py-1.5 md:px-4 md:py-2 rounded-full shadow-sm hover:bg-brand-surface active:scale-95"
            >
              {loadingTTS ? (
                <span className="w-3 h-3 border-2 border-brand-gray border-t-transparent rounded-full animate-spin" />
              ) : isPlaying ? (
                <Square size={12} className="fill-current" />
              ) : (
                <Play size={12} className="fill-current" />
              )}
              {loadingTTS ? 'Loading...' : isPlaying ? 'Stop' : 'Read Aloud'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
