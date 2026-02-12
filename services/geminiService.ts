
import { GoogleGenAI } from "@google/genai";
import { Lead } from "../types";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  async analyzeLeads(leads: Lead[]) {
    if (!leads.length) return "No leads to analyze.";

    const prompt = `
      Analyze the following real estate leads for trends, potential high-value prospects, and conversion strategy.
      Leads: ${JSON.stringify(leads.map(l => ({ name: l.name, source: l.source, feedback: l.feedback, status: l.status })))}
      
      Provide a concise executive summary with:
      1. Top lead source performance.
      2. Key feedback patterns.
      3. Actionable steps to increase conversion.
    `;

    try {
      const response = await this.ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });
      return response.text || "Could not generate analysis.";
    } catch (error) {
      console.error("Gemini Error:", error);
      return "An error occurred while analyzing leads with AI.";
    }
  }

  async getResponseSuggestion(leadFeedback: string) {
    const prompt = `
      As a real estate expert, suggest a professional follow-up response for a client who provided this feedback:
      "${leadFeedback}"
      Keep it warm, professional, and focus on moving them towards a viewing or call.
    `;

    try {
      const response = await this.ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });
      return response.text || "No suggestion available.";
    } catch (error) {
      return "Error generating suggestion.";
    }
  }
}
