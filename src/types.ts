export type Attachment = {
  id: string;
  type: 'image' | 'audio' | 'file';
  url: string;
  mimeType: string;
  name: string;
  data?: string; // base64 data without data: URI prefix
};

export type Artifact = {
  id: string;
  type: 'code' | 'image' | 'html' | 'markdown' | 'image_generating';
  title: string;
  content: string;
  isPartial?: boolean;
  filePath?: string;
  version?: number;
};

export type Message = {
  id: string;
  role: 'user' | 'model';
  text: string;
  attachments?: Attachment[];
  artifacts?: Artifact[];
  isStreaming?: boolean;
  isError?: boolean;
};

export type Chat = {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
};
