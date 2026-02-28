import { Message } from '../types';
import { User, Play, Square, FileText, Image as ImageIcon, Music, Zap, Loader2, Layout, AlertCircle, ChevronRight, Code, Sparkles } from 'lucide-react';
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
  const isPlayingRef = useRef(false);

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

  const decodeAudio = async (base64Audio: string, audioContext: AudioContext): Promise<AudioBuffer> => {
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
    
    const audioBuffer = audioContext.createBuffer(1, float32Array.length, 24000);
    audioBuffer.getChannelData(0).set(float32Array);
    return audioBuffer;
  };

  const handlePlayTTS = async () => {
    if (isPlaying) {
      isPlayingRef.current = false;
      audioSourceRef.current?.stop();
      setIsPlaying(false);
      return;
    }

    const sentences = message.text
      .replace(/<artifact[\s\S]*?<\/artifact>/g, '')
      .split(/(?<=[.!?])\s+/)
      .filter(s => s.trim().length > 1);

    if (sentences.length === 0) return;

    setIsPlaying(true);
    isPlayingRef.current = true;
    setLoadingTTS(true);

    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = audioContext;
      
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      let nextAudioBuffer: AudioBuffer | null = null;
      
      const fetchAndDecode = async (index: number) => {
        if (index >= sentences.length || !isPlayingRef.current) return null;
        try {
          const base64 = await generateTTS(sentences[index]);
          return await decodeAudio(base64, audioContext);
        } catch (err: any) {
          console.error(`Failed to fetch chunk ${index}`, err);
          if (err.message?.includes("429") || err.message?.includes("quota")) {
            // Optionally show a small toast or inline error for TTS quota
          }
          return null;
        }
      };

      nextAudioBuffer = await fetchAndDecode(0);
      setLoadingTTS(false);

      for (let i = 0; i < sentences.length; i++) {
        if (!isPlayingRef.current) break;
        
        const currentBuffer = nextAudioBuffer;
        if (!currentBuffer) break;

        const prefetchPromise = fetchAndDecode(i + 1);

        const source = audioContext.createBufferSource();
        source.buffer = currentBuffer;
        source.connect(audioContext.destination);
        audioSourceRef.current = source;
        
        await new Promise<void>((resolve) => {
          source.onended = () => resolve();
          source.start();
        });

        nextAudioBuffer = await prefetchPromise;
      }
    } catch (e) {
      console.error("TTS Playback error:", e);
    } finally {
      setIsPlaying(false);
      isPlayingRef.current = false;
      setLoadingTTS(false);
    }
  };

  return (
    <div className={`group relative flex gap-4 md:gap-6 p-4 md:p-6 transition-colors ${isModel ? 'bg-brand-surface/20' : 'bg-transparent'}`}>
      <div className="flex flex-col items-center gap-2 shrink-0">
        <div className={`w-8 h-8 md:w-9 md:h-9 rounded-xl flex items-center justify-center transition-all duration-500 ${
          isModel 
            ? message.isError ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-brand-accent text-brand-dark shadow-lg shadow-brand-accent/5' 
            : 'bg-brand-border/30 text-brand-muted border border-brand-border/50'
        }`}>
          {isModel ? <Zap size={16} className={message.isError ? "" : "fill-brand-dark"} /> : <User size={16} />}
        </div>
      </div>
      
      <div className="flex-1 min-w-0 pt-0.5">
        <div className="flex items-center gap-2 mb-2">
          <span className={`text-[9px] font-black uppercase tracking-[0.15em] ${isModel ? message.isError ? 'text-red-400' : 'text-brand-accent' : 'text-brand-muted'}`}>
            {isModel ? message.isError ? 'System Alert' : 'Spark Intelligence' : 'User Session'}
          </span>
          <div className="h-[0.5px] flex-1 bg-brand-border/10" />
        </div>
        
        {message.attachments && message.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {message.attachments.map((att, i) => (
              <div key={i} className="relative group/att rounded-xl overflow-hidden border border-brand-border/50 bg-brand-bg p-1.5 pr-8 flex items-center gap-2.5 max-w-[240px] hover:border-brand-muted/30 transition-colors">
                {att.type === 'image' ? (
                  <img src={att.url} alt="attachment" className="w-10 h-10 md:w-12 md:h-12 object-cover rounded-lg" />
                ) : (
                  <div className="w-10 h-10 md:w-12 md:h-12 bg-brand-surface rounded-lg flex items-center justify-center">
                    {att.type === 'audio' ? <Music size={18} className="text-brand-muted" /> : <FileText size={18} className="text-brand-muted" />}
                  </div>
                )}
                <div className="flex-1 min-w-0 pr-1">
                  <div className="text-[11px] text-brand-accent font-semibold truncate">
                    {att.name || 'Untitled File'}
                  </div>
                  <div className="text-[8px] text-brand-muted uppercase tracking-widest font-bold">
                    {att.type}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className={`prose prose-invert prose-sm max-w-none leading-relaxed font-normal selection:bg-brand-accent selection:text-brand-dark ${message.isError ? 'text-red-400/90 italic' : 'text-brand-accent/85'}`}>
          {message.isError && (
            <div className="flex items-center gap-2 mb-2 text-red-400 font-black uppercase tracking-widest text-[10px]">
              <AlertCircle size={12} />
              <span>System Alert</span>
            </div>
          )}
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {message.text}
          </ReactMarkdown>
        </div>

        {message.artifacts && message.artifacts.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-3">
            {message.artifacts.map((artifact, idx) => {
              const isImage = artifact.type === 'image';
              const isGenerating = artifact.type === 'image_generating';
              const isWriting = artifact.isPartial;
              
              return (
                <button 
                  key={artifact.id || idx}
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('open-artifact', { detail: artifact }));
                  }}
                  className={`group/file relative flex items-center gap-3 p-3 pr-10 bg-brand-surface/40 border border-brand-border/20 rounded-2xl hover:border-brand-accent/30 hover:bg-brand-surface/60 transition-all text-left max-w-[280px] overflow-hidden shadow-sm backdrop-blur-sm ${isWriting ? 'opacity-80' : ''}`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                    isGenerating || isWriting ? 'bg-brand-accent/10 text-brand-accent animate-pulse' : 'bg-brand-bg text-brand-muted group-hover/file:text-brand-accent'
                  }`}>
                    {artifact.type === 'html' ? <Layout size={18} /> : 
                     artifact.type === 'code' ? <Code size={18} /> : 
                     isImage ? <ImageIcon size={18} /> :
                     isGenerating || isWriting ? <Loader2 size={18} className="animate-spin" /> :
                     <FileText size={18} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-bold text-brand-accent truncate mb-0.5">
                      {artifact.title} {artifact.version && artifact.version > 1 ? `(v${artifact.version})` : ''}
                    </div>
                    <div className="text-[8px] font-black uppercase tracking-widest text-brand-muted flex items-center gap-1.5">
                      {(isGenerating || isWriting) && <Sparkles size={8} className="text-brand-accent" />}
                      {artifact.type === 'html' ? 'Interactive UI' : 
                       artifact.type === 'code' ? 'Source Code' : 
                       isImage ? 'Generated Image' :
                       isGenerating ? 'Synthesizing...' :
                       isWriting ? 'Writing File...' :
                       'Document'}
                    </div>
                  </div>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-muted group-hover/file:text-brand-accent transition-colors">
                    <ChevronRight size={14} />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {isModel && !message.isStreaming && (message.text || (message.artifacts && message.artifacts.length > 0)) && (
          <div className="mt-6 flex flex-wrap items-center gap-3 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300">
            {message.text && (
              <button 
                onClick={handlePlayTTS}
                disabled={loadingTTS}
                className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-brand-muted hover:text-brand-accent transition-all bg-brand-bg border border-brand-border/50 px-3 py-1.5 rounded-full shadow-md hover:shadow-brand-accent/5 active:scale-95"
              >
                {loadingTTS ? (
                  <Loader2 size={10} className="animate-spin" />
                ) : isPlaying ? (
                  <Square size={8} className="fill-current" />
                ) : (
                  <Play size={8} className="fill-current" />
                )}
                {loadingTTS ? 'Processing' : isPlaying ? 'Stop' : 'Synthesize'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
