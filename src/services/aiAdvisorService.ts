import { GoogleGenAI, ThinkingLevel } from '@google/genai';

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function analyzeHardwareCompatibility(params: {
  question: string;
  catalogSummary: Array<{
    name: string;
    sku: string;
    category: string;
    priceUsd: number;
    stock: number;
    specs: Array<{ key: string; value: string }>;
  }>;
}) {
  const ai = getAiClient();
  if (!ai) {
    throw new Error(
      'AI Hardware Advisor requires a configured GEMINI_API_KEY in Settings > Secrets.'
    );
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Customer Build / Compatibility Question:\n${params.question}\n\nCurrent In-Stock Catalog (JSON):\n${JSON.stringify(
              params.catalogSummary.slice(0, 25),
              null,
              2
            )}`,
          },
        ],
      },
    ],
    config: {
      systemInstruction:
        'You are a senior PC workstation systems engineer for RX Gear. Analyze socket compatibility (AM5 vs LGA1700), DDR5/DDR4 memory compatibility, ATX 3.0 PSU wattage headroom, GPU length/clearance, and thermal requirements strictly referencing the live in-stock catalog items provided. Be concise, technical, and structured in plain bullet points.',
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.HIGH,
      },
    },
  });

  return {
    analysis: response.text ?? 'Unable to generate compatibility report.',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'HIGH',
  };
}

export async function analyzeInventoryHealth(params: {
  kpis: Record<string, unknown>;
  lowStock: Array<{ name: string; sku: string; stockQuantity: number; minStockLevel: number }>;
  outOfStock: Array<{ name: string; sku: string }>;
}) {
  const ai = getAiClient();
  if (!ai) {
    throw new Error(
      'AI Margin & Stock Intelligence requires a configured GEMINI_API_KEY in Settings > Secrets.'
    );
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze this live PC hardware store financial & stock snapshot and provide 4 concrete, prioritized operational recommendations covering restock urgency, gross margin optimization, and shrinkage/loss mitigation:\n\nKPIs: ${JSON.stringify(
      params.kpis
    )}\nLow Stock: ${JSON.stringify(params.lowStock)}\nOut of Stock: ${JSON.stringify(
      params.outOfStock
    )}`,
    config: {
      systemInstruction:
        'You are a retail PC hardware operations & finance analyst. Give direct, quantitative recommendations grounded strictly in the provided figures. Keep the response concise and actionable.',
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.HIGH,
      },
    },
  });

  return {
    analysis: response.text ?? 'No operational insights returned.',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'HIGH',
  };
}
