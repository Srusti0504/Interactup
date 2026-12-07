import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'interactup-confidence-city',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/ai/confidence-feedback', async (req, res) => {
    try {
      const {
        mission = 'Interview Introduction',
        prompt = '',
        transcript = '',
        durationSec = 30,
        wpm = 0,
        fillerCount = 0,
        pauseCount = 0,
      } = req.body ?? {};

      if (!String(transcript).trim()) {
        res.status(400).json({ error: 'Transcript is required for AI coaching feedback.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server yet.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Evaluate this student's speaking practice session honestly, warmly, and constructively.
Mission: ${mission}
Prompt: ${prompt}
Duration target: ${durationSec}s
Measured WPM: ${wpm}
Filler words detected: ${fillerCount}
Long pauses (>2s): ${pauseCount}
Transcript:
"""
${String(transcript).slice(0, 4000)}
"""`,
        config: {
          systemInstruction:
            'You are an encouraging, high-clarity Indian student public-speaking coach inside InteractUp Confidence Lab. Never shame or mock. Give warm, concrete, actionable coaching tailored to Indian students overcoming stage fear.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            required: [
              'headline',
              'openingStrength',
              'structureNote',
              'bestQuote',
              'actionTips',
              'growthWord',
              'clarityScore',
              'confidenceScore',
            ],
            properties: {
              headline: { type: Type.STRING },
              openingStrength: { type: Type.STRING },
              structureNote: { type: Type.STRING },
              bestQuote: { type: Type.STRING },
              actionTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              growthWord: { type: Type.STRING },
              clarityScore: { type: Type.INTEGER },
              confidenceScore: { type: Type.INTEGER },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to analyze speech.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/linkedin-post', async (req, res) => {
    try {
      const {
        studentName = 'Student Builder',
        achievement = 'Completed 30-Second Confidence Lab Challenge',
        role = 'Student Speaker',
        eventTitle = 'InteractUp Confidence City',
        skillLearned = 'Structured Impromptu Speaking',
        city = 'Bengaluru',
      } = req.body ?? {};

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server yet.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Write an authentic, inspiring, non-cringe LinkedIn post for an Indian college student.
Student: ${studentName} (${city})
Achievement: ${achievement}
Role: ${role}
Event/Program: ${eventTitle}
Key Skill Learned: ${skillLearned}
Include 1 short reflection on turning stage fear into stage presence, 3 concise bullet takeaways, and 4 relevant hashtags including #InteractUp #ConfidenceCity. Keep it under 160 words.`,
        config: {
          systemInstruction:
            'You craft grounded, humble, high-impact LinkedIn reflections for Indian student leaders and builders. Avoid corporate buzzword fluff.',
        },
      });

      res.json({ post: (response.text ?? '').trim() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate LinkedIn post.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { message = '', context = '' } = req.body ?? {};
      if (!String(message).trim()) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server yet.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: context
          ? `User context: ${String(context).slice(0, 600)}\n\nStudent question: ${String(message).slice(0, 1200)}`
          : String(message).slice(0, 1200),
        config: {
          systemInstruction:
            'You are Spark Guide inside InteractUp: The Confidence City — a free Indian student community for public speaking (Speak District), peer wellness circles (Connect District), student startups (Build District), and volunteering/campus leadership (Lead District). Be warm, clear, practical, and concise (under 120 words).',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ reply: (response.text ?? '').trim() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reach Spark Guide.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/match', async (req, res) => {
    try {
      const { queryText = '', candidates = [] } = req.body ?? {};
      if (!String(queryText).trim() || !Array.isArray(candidates) || candidates.length === 0) {
        res.status(400).json({ error: 'queryText and candidates array are required.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server yet.',
        });
        return;
      }

      const texts = [
        String(queryText).slice(0, 800),
        ...candidates.slice(0, 12).map((c: { text?: string }) => String(c?.text ?? '').slice(0, 800)),
      ];

      const embedResult = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: texts,
      });

      const vectors = embedResult.embeddings?.map((e) => e.values ?? []) ?? [];
      if (vectors.length < 2) {
        res.json({ scores: candidates.map(() => 0.75) });
        return;
      }

      const queryVec = vectors[0];
      const cosine = (a: number[], b: number[]) => {
        let dot = 0;
        let na = 0;
        let nb = 0;
        const len = Math.min(a.length, b.length);
        for (let i = 0; i < len; i++) {
          dot += a[i] * b[i];
          na += a[i] * a[i];
          nb += b[i] * b[i];
        }
        return na > 0 && nb > 0 ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
      };

      const scores = vectors.slice(1).map((v) => Math.max(0, Math.min(1, cosine(queryVec, v))));
      res.json({ scores });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to compute semantic match.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`InteractUp Confidence City running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
