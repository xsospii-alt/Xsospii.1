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
    <div className="bg-brand-dark border-t border-brand-border p-3 md:p-4">
      <div className="max-w-4xl mx-auto">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3 px-1">
            {attachments.map(att => (
              <div key={att.id} className="relative group rounded-xl overflow-hidden border border-brand-border bg-brand-surface p-1 pr-8 flex items-center gap-2 max-w-[180px]">
                {att.type === 'image' ? (
                  <img src={att.url} alt="preview" className="w-10 h-10 object-cover rounded-lg" />
                ) : (
                  <div className="w-10 h-10 bg-brand-dark rounded-lg flex items-center justify-center">
                    {att.type === 'audio' ? <Mic size={16} className="text-brand-gray" /> : <FileText size={16} className="text-brand-gray" />}
                  </div>
                )}
                <span className="text-xs text-brand-light truncate font-medium">{att.name}</span>
                <button 
                  onClick={() => removeAttachment(att.id)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 bg-brand-dark hover:bg-brand-border rounded-full text-brand-gray hover:text-red-400 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="relative flex items-end gap-1 md:gap-2 bg-brand-surface border border-brand-border rounded-3xl p-1.5 md:p-2 shadow-lg focus-within:border-brand-gray focus-within:ring-1 focus-within:ring-brand-gray/30 transition-all">
          <div className="flex items-center gap-0.5 pb-1">
            <label className="p-2.5 text-brand-gray hover:text-brand-light hover:bg-brand-dark rounded-2xl cursor-pointer transition-colors">
              <Paperclip size={20} />
              <input type="file" multiple className="hidden" onChange={handleFileChange} />
            </label>
            <button 
              onClick={toggleRecording}
              className={`p-2.5 rounded-2xl transition-colors ${
                isRecording 
                  ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30 animate-pulse' 
                  : 'text-brand-gray hover:text-brand-light hover:bg-brand-dark'
              }`}
            >
              {isRecording ? <Square size={20} className="fill-current" /> : <Mic size={20} />}
            </button>
          </div>

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isTranscribing ? "Transcribing..." : "Message Spark AI..."}
            className="flex-1 max-h-48 min-h-[44px] bg-transparent border-none focus:ring-0 resize-none py-3 px-2 text-brand-light placeholder:text-brand-gray text-[16px]"
            rows={1}
            disabled={disabled || isTranscribing}
          />

          <button
            onClick={handleSend}
            disabled={disabled || (!text.trim() && attachments.length === 0) || isTranscribing}
            className="p-3 bg-brand-light text-brand-dark rounded-2xl hover:bg-gray-200 disabled:opacity-30 disabled:bg-brand-light transition-all mb-0.5 mr-0.5 shadow-sm active:scale-95"
          >
            <Send size={18} />
          </button>
        </div>
        <div className="text-center mt-2 text-[10px] text-brand-gray/60">
          Spark AI can make mistakes. Consider verifying important information.
        </div>
      </div>
    </div>
  );
}
