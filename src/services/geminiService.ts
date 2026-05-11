import { GoogleGenAI, Type } from "@google/genai";
import { ReceiptData, ReceiptItem, Assignment } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function parseReceipt(base64Image: string, mimeType: string): Promise<ReceiptData> {
  const result = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          {
            text: "Extract the items, individual prices, subtotal, tax, and tip from this receipt. Return it as a JSON object. Ensure all prices are numbers. If tax or tip are not present, use 0.",
          },
          {
            inlineData: {
              data: base64Image.split(',')[1] || base64Image,
              mimeType: mimeType,
            },
          },
        ],
      },
    ],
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
                price: { type: Type.NUMBER },
              },
              required: ["name", "price"],
            },
          },
          subtotal: { type: Type.NUMBER },
          tax: { type: Type.NUMBER },
          tip: { type: Type.NUMBER },
          total: { type: Type.NUMBER },
        },
        required: ["items", "subtotal", "tax", "tip", "total"],
      },
    },
  });

  return JSON.parse(result.text || "{}") as ReceiptData;
}

export async function processChatCommand(
  command: string,
  items: ReceiptItem[],
  currentAssignments: Assignment[]
): Promise<{ assignments: Assignment[]; response: string }> {
  const itemsList = items.map((item, i) => `${i}: ${item.name} ($${item.price.toFixed(2)})`).join('\n');
  
  const systemPrompt = `
    You are a bill splitting assistant. 
    Available items:
    ${itemsList}

    Current assignments (itemIndex: personName):
    ${currentAssignments.map(a => `${a.itemIndex}: ${a.personName}`).join('\n')}

    Process the user's natural language command to update assignments. 
    Examples: 
    - "Dhruv had the nachos" -> Add assignment for Dhruv to the nachos itemIndex.
    - "Sarah and Sue shared the pizza" -> Add assignment for Sarah and Sue to the pizza itemIndex. (One item can have multiple people, they split the cost).
    - "Remove Sarah from the pizza" -> Remove that specific assignment.
    - "I had everything" -> Assign the user (use generic name like "Me" or "User" if not specified) to all items.

    Respond with a JSON object containing:
    1. "newAssignments": the complete updated list of assignments [ { "itemIndex": number, "personName": string } ]
    2. "chatResponse": a friendly 1-sentence confirmation of what was done.
  `;

  const result = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: command,
    config: {
      systemInstruction: systemPrompt,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          newAssignments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                itemIndex: { type: Type.NUMBER },
                personName: { type: Type.STRING },
              },
              required: ["itemIndex", "personName"],
            },
          },
          chatResponse: { type: Type.STRING },
        },
        required: ["newAssignments", "chatResponse"],
      },
    },
  });

  const parsed = JSON.parse(result.text || "{}");
  return {
    assignments: parsed.newAssignments as Assignment[],
    response: parsed.chatResponse as string,
  };
}
