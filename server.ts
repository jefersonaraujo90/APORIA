import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface DialogueHistoryTurn {
  role: 'player' | 'npc';
  text: string;
}

interface NpcDialogueRequestBody {
  npcId?: string;
  npcName?: string;
  npcRole?: string;
  npcPersona?: string;
  contextTag?: string;
  roomName?: string;
  roomDesc?: string;
  userMessage?: string;
  history?: DialogueHistoryTurn[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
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

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'aporia-aenara-v62',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/npc-dialogue', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as NpcDialogueRequestBody;
    const npcName = sanitizeText(body.npcName, 80);
    const npcRole = sanitizeText(body.npcRole, 120);
    const npcPersona = sanitizeText(body.npcPersona, 900);
    const contextTag = sanitizeText(body.contextTag, 500);
    const roomName = sanitizeText(body.roomName, 120);
    const roomDesc = sanitizeText(body.roomDesc, 500);
    const userMessage = sanitizeText(body.userMessage, 600);

    if (!npcName || !userMessage) {
      res.status(400).json({
        error: 'Dados de diálogo incompletos (npcName e userMessage são obrigatórios).',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY não configurada no servidor. Verifique Settings > Secrets para ativar o diálogo vivo com IA.',
      });
      return;
    }

    const safeHistory: DialogueHistoryTurn[] = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .filter(
            (turn): turn is DialogueHistoryTurn =>
              Boolean(turn) &&
              (turn.role === 'player' || turn.role === 'npc') &&
              typeof turn.text === 'string' &&
              turn.text.trim().length > 0,
          )
          .map((turn) => ({
            role: turn.role,
            text: turn.text.trim().slice(0, 400),
          }))
      : [];

    const systemInstruction = [
      'Você é um NPC vivo do universo Dark Fantasy literário "APORIA — Crônicas de Aenara".',
      `Personagem que você interpreta: ${npcName} (${npcRole}).`,
      `Personalidade, segredos e voz canônica: ${npcPersona}`,
      '',
      'ESTADO ATUAL EM TEMPO REAL DO JOGADOR (REAGE A ISTO DE FORMA NATURAL E SUTIL):',
      contextTag,
      `Local atual: ${roomName} — ${roomDesc}`,
      '',
      'DIRETRIZES RÍGIDAS DE INTERPRETAÇÃO:',
      '- Responda sempre em Português do Brasil, mantendo o tom literário gótico, sombrio, tenso e humano de Aenara.',
      '- Mantenha a resposta concisa e imersiva (2 a 4 frases, no máximo ~75 palavras), como diálogo de Visual Novel literária.',
      '- Reaja organicamente ao horário, se a Lanterna está acesa ou apagada, aos itens que o jogador carrega no bolso (ex: Hibisco Amarelo, Chave da Solitária, Cartaz de Procurado, Cerveja do Marx) e ao personagem ativo.',
      '- NUNCA quebre a quarta parede, NUNCA mencione ser IA, NUNCA use emojis nem listas com marcadores.',
      '- Pode incluir uma ação curta em *itálico* para expressividade corporal.',
    ].join('\n');

    const transcriptLines = safeHistory.map((turn) =>
      turn.role === 'player' ? `Jogador: ${turn.text}` : `${npcName}: ${turn.text}`,
    );
    transcriptLines.push(`Jogador: ${userMessage}`);

    const promptText = [
      `Contexto da cena: ${contextTag}`,
      '',
      'Histórico recente da conversa:',
      ...transcriptLines,
      '',
      `Responda agora apenas como ${npcName}:`,
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({
          error: 'O modelo não retornou texto para o diálogo do NPC.',
        });
        return;
      }

      res.json({
        reply,
        model: 'gemini-4-hydrogen',
        contextTag,
      });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status) || 500
          : 500;
      const message =
        err instanceof Error ? err.message : 'Erro inesperado ao consultar o serviço Gemini.';
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: `Falha no diálogo IA (${status}): ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[APORIA — Crônicas de Aenara v6.2] Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
