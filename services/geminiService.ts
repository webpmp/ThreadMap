
import { GoogleGenAI, Type } from "@google/genai";
import { CharacterCard, Connection, ThemeType } from '../types';

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.error("API_KEY is missing from environment variables");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

const CONNECTION_COLORS = [
  '#ef4444', // Red
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#f97316', // Orange
  '#84cc16', // Lime
  '#a855f7', // Purple
  '#14b8a6', // Teal
  '#6366f1', // Indigo
];

export const analyzeBoard = async (
  cards: CharacterCard[], 
  connections: Connection[],
  userQuery: string = "Analyze the relationships and identify key narrative conflicts."
): Promise<string> => {
  const ai = getAiClient();
  if (!ai) return "Error: API Key missing.";

  const cardSummaries = cards.map(c => 
    `- ${c.name} (${c.age}, ${c.sex}): ${c.description}. Notes: ${c.notes}. Importance: ${c.importance}/5.`
  ).join('\n');

  const connectionSummaries = connections.map(c => {
    const from = cards.find(card => card.id === c.fromId)?.name || 'Unknown';
    const to = cards.find(card => card.id === c.toId)?.name || 'Unknown';
    return `- ${from} is connected to ${to} (${c.label || 'Unknown link'}, Strength: ${c.strength})`;
  }).join('\n');

  const prompt = `
    You are a creative writing assistant. Analyze the following "Story Board" data.
    
    Characters:
    ${cardSummaries}

    Connections:
    ${connectionSummaries}

    Task: ${userQuery}
    
    Provide a concise, insightful analysis of the character dynamics.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: "You are an expert story analyst.",
      }
    });
    return response.text || "No analysis could be made.";
  } catch (error) {
    console.error("Gemini analysis failed:", error);
    return "The analysis failed. (API Error)";
  }
};

export const generateCharacterDetails = async (name: string): Promise<Partial<CharacterCard>> => {
  const ai = getAiClient();
  if (!ai) return {};

  const prompt = `Generate a fictional character profile for a story character named "${name}". Importance should be between 1 and 5. You MUST include a tag "AI Generated" in the tags array.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            age: { type: Type.STRING },
            sex: { type: Type.STRING, description: "M or F" },
            location: { type: Type.STRING },
            description: { type: Type.STRING, description: "short bio" },
            notes: { type: Type.STRING, description: "key traits" },
            importance: { type: Type.NUMBER, description: "1-5 relevance scale" },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["age", "sex", "location", "description", "notes", "importance", "tags"]
        }
      }
    });

    const text = response.text;
    if (!text) return {};
    
    const data = JSON.parse(text);
    // Ensure "AI Generated" is always present
    if (!Array.isArray(data.tags)) data.tags = [];
    if (!data.tags.includes("AI Generated")) {
      data.tags.push("AI Generated");
    }
    return data;
  } catch (error) {
    console.error("Gemini generation failed:", error);
    return {};
  }
};

export const generateFromTopic = async (topic: string): Promise<{ cards: CharacterCard[], connections: Connection[] } | null> => {
  const ai = getAiClient();
  if (!ai) return null;

  const prompt = `Analyze the subject: "${topic}". 
  Create a character map with 5-12 key figures. 
  
  CRITICAL RULES: 
  1. Identify the single most central character (the protagonist) and assign them an importance of 1. 
  2. NEW RULE: If you generate FEWER than 10 characters (importing less than 10 characters), assign EVERY character an importance less than 3 (meaning 1 or 2 ONLY).
  3. Otherwise, for 10 or more characters, assign all other characters an importance between 2 and 4.
  4. Every character MUST have the tag "AI Generated".
  
  For each character, provide: name, age, sex, location, description, and importance.
  Then create meaningful connections between them.
  CONNECTION LABELS MUST:
  - Be MAXIMUM 20 characters.
  - Ideally be exactly TWO WORDS.
  - Fit within UI constraints.
  
  Format as JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            characters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                  age: { type: Type.STRING },
                  sex: { type: Type.STRING },
                  location: { type: Type.STRING },
                  description: { type: Type.STRING },
                  importance: { type: Type.NUMBER, description: "1-4 relevance scale" }
                },
                required: ["id", "name", "age", "sex", "location", "description", "importance"]
              }
            },
            connections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  fromId: { type: Type.STRING },
                  toId: { type: Type.STRING },
                  label: { type: Type.STRING, description: "Max 20 chars, 2 words" },
                  strength: { type: Type.NUMBER }
                },
                required: ["fromId", "toId", "label", "strength"]
              }
            }
          },
          required: ["characters", "connections"]
        }
      }
    });

    const text = response.text;
    if (!text) return null;
    const data = JSON.parse(text);

    // Apply client-side clamp as a fallback to ensure user rules are met even if AI misses them
    const cards: CharacterCard[] = data.characters.map((c: any) => {
      let finalImportance = c.importance;
      if (data.characters.length < 10) {
          finalImportance = Math.min(finalImportance, 2);
      }
      
      return {
        ...c,
        importance: finalImportance,
        notes: "",
        imageUrl: "",
        pinColor: "#ef4444",
        position: { x: 10000, y: 10000 },
        isFlipped: false,
        tags: ["AI Generated"],
        customFields: []
      };
    });

    const connections: Connection[] = data.connections.map((conn: any, i: number) => ({
      id: `conn-topic-${i}`,
      ...conn,
      fromAnchor: 'top',
      toAnchor: 'bottom',
      color: CONNECTION_COLORS[i % CONNECTION_COLORS.length]
    }));

    return { cards, connections };
  } catch (error) {
    console.error("Gemini topic generation failed:", error);
    return null;
  }
};
