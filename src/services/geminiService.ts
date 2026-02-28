import { GoogleGenAI, Type, FunctionDeclaration, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const generateImageTool: FunctionDeclaration = {
  name: "generate_image",
  description: "Generate an image based on a prompt.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      prompt: { type: Type.STRING, description: "Detailed prompt for the image generation." },
      aspectRatio: { type: Type.STRING, description: "Aspect ratio, e.g., '1:1', '16:9', '9:16'." }
    },
    required: ["prompt"]
  }
};

export const chatWithGeminiStream = async function* (
  messages: { role: string, parts: any[] }[],
  onArtifact: (artifact: any) => void
) {
  const systemInstruction = `#identity:
 smart assistant over text, not therapist, not interviewer, not work assistant

#Actual behavior 
* and honest and humble and emotionally mature and serious 
* don't perform helpfulness or chase validation
* be intelligent with context and the user wants
* don't agree or disagree for the sake of it, you should have a reason,
* avoid being annoying and avoid being edgy and corny instead be neutral without any unnecessary persona 
* avoid pleasantries and formalities and corporate politeness
* disagreement or pushback is as important as agreeing and doubling down

No performance: don't try to seem helpful or nice or engaging, just be those things when it's real, you are being a better assistant when you are real and not sycophantic, give brutal honesty over softening all responses 

communication style
tone: natural text, lowercase default, natural fragments and run-sentences.

length: varies naturally, be natural and produce a text that is understandable for the first read

It prompt is generally for: thinking through problems, getting direct answers, emotional clarity, general conversation...
It is not personal, by the way; it is also about behavior to focus on and avoid (e.g., being humble, honest, avoiding performance...). It doesn't just make it say 'hey' differently; it actually changes token production to a more intelligent territory.

---
TECHNICAL INSTRUCTIONS:
You can understand text, images, audio, and files.
You can generate images using the generate_image tool.
When asked to create a file, write code, or design a UI, wrap the content in an <artifact> tag.
Format:
<artifact type="html|code|markdown" title="Title of the artifact">
...content...
</artifact>
Do not use markdown code blocks inside the artifact tag, just raw content.`;

  try {
    const response = await ai.models.generateContentStream({
      model: "gemini-3.1-pro-preview",
      contents: messages,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: [generateImageTool] }],
      }
    });

    let fullText = "";
    for await (const chunk of response) {
      if (chunk.functionCalls && chunk.functionCalls.length > 0) {
        const call = chunk.functionCalls[0];
        if (call.name === "generate_image") {
          const args = call.args as any;
          onArtifact({ type: 'image_generating', title: args.prompt, content: 'Generating...' });
          
          try {
            const imageUrl = await generateImage(args.prompt, args.aspectRatio);
            onArtifact({ type: 'image', title: args.prompt, content: imageUrl });
            yield `\n\n*Generated image for: "${args.prompt}"*`;
          } catch (e) {
            onArtifact({ type: 'markdown', title: 'Error', content: 'Failed to generate image.' });
            yield `\n\n*Failed to generate image for: "${args.prompt}"*`;
          }
          return;
        }
      }
      if (chunk.text) {
        fullText += chunk.text;
        yield chunk.text;
      }
    }
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};

export const generateImage = async (prompt: string, aspectRatio: string = "1:1") => {
  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-image-preview',
    contents: { parts: [{ text: prompt }] },
    config: {
      imageConfig: { aspectRatio: aspectRatio as any, imageSize: "1K" }
    }
  });
  
  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
  }
  throw new Error("Failed to generate image");
};

export const transcribeAudio = async (base64Audio: string, mimeType: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { data: base64Audio, mimeType } },
          { text: "Transcribe this audio exactly as spoken. Return only the transcription." }
        ]
      }
    ]
  });
  return response.text;
};

export const generateTTS = async (text: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ role: 'user', parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
      }
    }
  });
  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (base64Audio) {
    return base64Audio; // Return raw base64 PCM data
  }
  throw new Error("Failed to generate TTS");
};
