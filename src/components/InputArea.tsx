import { useState, useRef, useEffect } from 'react';
import { Send, Mic, Paperclip, X, Image as ImageIcon, FileText, Square } from 'lucide-react';
import { Attachment } from '../types';
import { transcribeAudio } from '../services/geminiService';

interface InputAreaProps {
  onSend: (text: string, attachments: Attachment[]) => void;
  disabled: boolean;
}

export default function InputArea({ onSend, disabled }: InputAreaProps) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [text]);

  const handleSend = () => {
    if ((text.trim() || attachments.length > 0) && !disabled) {
      onSend(text, attachments);
      setText('');
      setAttachments([]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        const base64Data = dataUrl.split(',')[1];
        
        let type: 'image' | 'audio' | 'file' = 'file';
        if (file.type.startsWith('image/')) type = 'image';
        else if (file.type.startsWith('audio/')) type = 'audio';

        setAttachments(prev => [...prev, {
          id: Math.random().toString(36).substring(7),
          type,
          url: dataUrl,
          mimeType: file.type,
          name: file.name,
          data: base64Data
        }]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach(track => track.stop());
        
        setIsTranscribing(true);
        try {
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onloadend = async () => {
            const base64data = (reader.result as string).split(',')[1];
            const transcription = await transcribeAudio(base64data, 'audio/webm');
            setText(prev => prev + (prev ? ' ' : '') + transcription);
          };
        } catch (error) {
          console.error("Transcription failed", error);
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Error accessing microphone", err);
    }
  };

  return (
    <div className="bg-brand-bg/80 backdrop-blur-xl border-t border-brand-border/20 p-3 md:p-6">
      <div className="max-w-3xl mx-auto">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3 px-1">
            {attachments.map(att => (
              <div key={att.id} className="relative group rounded-xl overflow-hidden border border-brand-border/30 bg-brand-surface p-1 pr-8 flex items-center gap-2.5 max-w-[180px] shadow-md">
                {att.type === 'image' ? (
                  <img src={att.url} alt="preview" className="w-9 h-9 object-cover rounded-lg" />
                ) : (
                  <div className="w-9 h-9 bg-brand-bg rounded-lg flex items-center justify-center">
                    {att.type === 'audio' ? <Mic size={14} className="text-brand-muted" /> : <FileText size={14} className="text-brand-muted" />}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-[9px] font-black text-brand-accent truncate uppercase tracking-widest">{att.name}</div>
                  <div className="text-[7px] font-bold text-brand-muted uppercase tracking-widest">{att.type}</div>
                </div>
                <button 
                  onClick={() => removeAttachment(att.id)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 bg-brand-bg hover:bg-brand-border rounded-full text-brand-muted hover:text-red-400 transition-all"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="relative flex items-end gap-1.5 bg-brand-surface border border-brand-border/30 rounded-2xl p-1.5 md:p-2 shadow-xl focus-within:border-brand-accent/20 transition-all duration-300">
          <div className="flex items-center gap-0.5 pb-0.5">
            <label className="p-2.5 text-brand-muted hover:text-brand-accent hover:bg-brand-bg rounded-xl cursor-pointer transition-all active:scale-90">
              <Paperclip size={18} />
              <input type="file" multiple className="hidden" onChange={handleFileChange} />
            </label>
            <button 
              onClick={toggleRecording}
              className={`p-2.5 rounded-xl transition-all active:scale-90 ${
                isRecording 
                  ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20' 
                  : 'text-brand-muted hover:text-brand-accent hover:bg-brand-bg'
              }`}
            >
              {isRecording ? <Square size={18} className="fill-current animate-pulse" /> : <Mic size={18} />}
            </button>
          </div>

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isTranscribing ? "Synthesizing..." : "Type a message..."}
            className="flex-1 max-h-40 min-h-[40px] bg-transparent border-none focus:ring-0 resize-none py-2.5 px-2 text-brand-accent placeholder:text-brand-muted/40 text-sm font-medium leading-relaxed"
            rows={1}
            disabled={disabled || isTranscribing}
          />

          <button
            onClick={handleSend}
            disabled={disabled || (!text.trim() && attachments.length === 0) || isTranscribing}
            className="p-3 bg-brand-accent text-brand-dark rounded-xl hover:opacity-90 active:scale-95 disabled:opacity-10 disabled:grayscale transition-all shadow-lg shadow-brand-accent/5 mb-0.5 mr-0.5"
          >
            <Send size={16} className="fill-current" />
          </button>
        </div>
        <div className="text-center mt-3 flex items-center justify-center gap-3 opacity-20">
          <div className="h-[0.5px] w-6 bg-brand-border" />
          <span className="text-[8px] font-black uppercase tracking-[0.2em]">Neural Engine</span>
          <div className="h-[0.5px] w-6 bg-brand-border" />
        </div>
      </div>
    </div>
  );
}
