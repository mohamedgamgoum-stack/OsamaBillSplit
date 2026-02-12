
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { ReceiptData } from "../types";

export const extractReceiptData = async (base64Image: string): Promise<ReceiptData> => {
  const mimeMatch = base64Image.match(/^data:(image\/[a-zA-Z]+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const data = base64Image.split(',')[1] || base64Image;

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data,
          },
        },
        {
          text: `Identify and extract all items, quantities, and prices from this receipt.
            Rules:
            1. List EVERY single individual item.
            2. For each item, capture: "name" (descriptive), "quantity" (numeric, default 1), "price" (total for that line).
            3. Also extract "tax", "serviceCharge" (fees), and "total" (grand total).
            4. If the receipt is in Arabic, translate the names to English but keep the numeric values.
            5. Return strictly valid JSON matching the requested schema.`,
        },
      ],
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                quantity: { type: Type.NUMBER, description: "The number of units of this item. Default to 1 if not specified." },
                price: { type: Type.NUMBER },
              },
              required: ["name", "price", "quantity"],
            },
          },
          tax: { type: Type.NUMBER },
          serviceCharge: { type: Type.NUMBER },
          total: { type: Type.NUMBER },
        },
        required: ["items", "tax", "serviceCharge", "total"],
      },
    },
  });

  const text = response.text;
  if (!text) throw new Error("No data extracted from receipt.");

  const parsed = JSON.parse(text);

  // Add unique IDs to items
  return {
    ...parsed,
    items: parsed.items.map((item: any, idx: number) => ({
      ...item,
      id: `item-${idx}-${Date.now()}`
    }))
  };
};
