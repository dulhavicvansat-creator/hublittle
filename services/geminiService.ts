import { GoogleGenAI } from "@google/genai";

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("API Key not found. AI features will be disabled.");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateDescription = async (base64Image: string): Promise<string> => {
  const ai = getAiClient();
  if (!ai) return "Chave da API não configurada.";

  try {
    // Remove the header string (e.g., "data:image/png;base64,")
    const cleanBase64 = base64Image.split(',')[1];

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: cleanBase64,
              mimeType: 'image/png',
            },
          },
          {
            text: 'Descreva este desenho de forma criativa e artística em português (máximo 2 frases) para ser usada como legenda em uma rede social de arte.',
          },
        ],
      },
    });

    return response.text || "Não foi possível gerar uma descrição.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Erro ao conectar com a IA criativa.";
  }
};