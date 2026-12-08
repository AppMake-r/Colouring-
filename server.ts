import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  createAuthToken,
  hashPassword,
  mutateDb,
  readDb,
  toPublicUser,
  verifyAuthToken,
  verifyPassword,
} from './server/store.ts';
import type {
  ColoringCategory,
  ColoringComplexity,
  PublicUser,
  StoredBook,
  StoredPage,
} from './server/store.ts';
import { sanitizeColoringSvg } from './server/svgSanitizer.ts';

const PORT = Number(process.env.PORT) || 3000;
const VALID_CATEGORIES: ColoringCategory[] = [
  'Animals',
  'Cars',
  'Nature',
  'Fantasy',
  'Mandalas',
  'Dinosaurs',
];
const VALID_COMPLEXITIES: ColoringComplexity[] = ['easy', 'medium', 'detailed'];

const CATEGORY_INSPIRATIONS: Record<ColoringCategory, string[]> = {
  Animals: [
    'A gentle fox curled beside woodland ferns and mushrooms',
    'A wise barn owl perched on a blooming cherry blossom branch',
    'A playful sea turtle gliding above coral reefs and seashells',
    'A proud lion surrounded by stylized savanna grasses and sun rays',
    'Two curious red pandas climbing an ornate bamboo grove',
  ],
  Cars: [
    'A classic vintage coupe parked on a scenic coastal highway',
    'A chunky rally car kicking up dust clouds along a mountain trail',
    'A retro camper van parked beside pine trees under a crescent moon',
    'A sleek aerodynamic grand tourer with spoked wheels and racing stripes',
    'A friendly monster truck with oversized treaded tires and flags',
  ],
  Nature: [
    'A botanical greenhouse arch overflowing with sunflowers and ferns',
    'A winding mountain river with pine forests, boulders, and clouds',
    'A cozy woodland mushroom cluster with butterflies and wildflowers',
    'An ornate bouquet of peonies, daisies, and trailing ivy in a ceramic vase',
    'A tranquil Japanese garden bridge over koi ripples and lotus pads',
  ],
  Fantasy: [
    'A friendly winged dragon guarding a crystal-crowned hilltop castle',
    'A unicorn standing beneath a celestial crescent moon and swirling stars',
    'A whimsical wizard library tower tucked inside an ancient hollow tree',
    'A majestic phoenix rising with layered ornamental tail feathers',
    'A floating sky ship with canvas sails drifting past fluffy clouds',
  ],
  Mandalas: [
    'A 12-fold lotus blossom mandala with concentric scallop and teardrop rings',
    'A celestial sun and moon geometric mandala with radial star filigree',
    'A botanical leaf and petal rosette mandala with layered lace borders',
    'A sacred geometry kaleidoscope mandala with interlocking diamonds and arcs',
    'An intricate peacock-feather radial mandala with delicate dotwork rings',
  ],
  Dinosaurs: [
    'A cheerful Tyrannosaurus Rex standing among giant prehistoric ferns and volcanoes',
    'A gentle long-necked Brachiosaurus reaching for treetop palm fronds',
    'A horned Triceratops grazing beside cycad plants and smooth boulders',
    'A plated Stegosaurus walking through a prehistoric canyon under clouds',
    'A soaring Pteranodon gliding above coastal cliffs and ammonite shells',
  ],
};

function getAiClient(): GoogleGenAI | null {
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

interface AuthenticatedRequest extends Request {
  authUser?: PublicUser;
}

async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    const payload = verifyAuthToken(token);
    if (payload) {
      const db = await readDb();
      const user = db.users.find((u) => u.id === payload.sub);
      if (user) {
        req.authUser = toPublicUser(user);
      }
    }
  }
  next();
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }
  const db = await readDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Account not found. Please sign in again.' });
    return;
  }
  req.authUser = toPublicUser(user);
  next();
}

function buildSvgSystemPrompt(category: ColoringCategory, complexity: ColoringComplexity): string {
  const complexityGuide = {
    easy: [
      'COMPLEXITY: EASY (Children / Bold Markers).',
      '- Use bold, confident outer strokes: stroke-width="4.5" to "5.5" for main contours and "3.5" for inner accents.',
      '- Keep 20 to 38 clean, spacious closed regions so crayons and thick markers fill easily without cramped corners.',
      '- Large friendly proportions, clear silhouettes, simple joyful background elements (2-3 clouds, simple hills, or 3-4 leaves).',
    ].join('\n'),
    medium: [
      'COMPLEXITY: MEDIUM (Classic Printable Colouring Book).',
      '- Use balanced line weights: stroke-width="3.2" for main outlines and "2.0" to "2.5" for interior details and background.',
      '- Include 50 to 85 crisp closed colouring regions with engaging foreground subject plus harmonious scene elements.',
      '- Rich organic curves, layered shapes, distinct petals/scales/panels/clouds without micro-clutter.',
    ].join('\n'),
    detailed: [
      'COMPLEXITY: DETAILED (Fine-Art / Adult Colouring Page).',
      '- Use fine, crisp penwork: stroke-width="2.4" for primary subject silhouettes and "1.3" to "1.8" for intricate interior patterns.',
      '- Include 100 to 180+ finely structured shapes, repeating ornamental motifs, zentangle subdivisions, botanical veins, scales, gears, or geometric filigree.',
      '- Maintain clean white breathing room inside every small cell so coloured pencils can shade every region distinctly.',
    ].join('\n'),
  }[complexity];

  const categoryGuide =
    category === 'Mandalas'
      ? [
          'MANDALA COMPOSITION RULES:',
          '- Center the mandala precisely at (400, 500) on the 800x1000 canvas, filling a diameter of ~640px (radius up to 320px).',
          '- Use <defs> with reusable petal/motif <g id="..."> elements and <use href="#..." transform="rotate(deg 400 500)" /> for mathematically exact 8-fold, 12-fold, or 16-fold radial symmetry, plus concentric scalloped rings, lotus petals, and ornamental corner flourishes around the outer border.',
        ].join('\n')
      : [
          `CATEGORY ART DIRECTION (${category.toUpperCase()}):`,
          '- Compose a captivating full-page illustration centered within x: 65..735, y: 75..925 (leaving clean printable margins around all four edges).',
          '- Layer foreground shapes cleanly with fill="#FFFFFF" stroke="#000000" so overlapping parts (wings, petals, wheels, leaves, limbs) cleanly hide lines behind them!',
          '- Frame the subject naturally within the portrait page with balanced foreground, midground, and sky/background linework.',
        ].join('\n');

  return [
    'You are a master botanical and storybook colouring book illustrator creating crisp, original vector line art.',
    'STRICT OUTPUT REQUIREMENTS:',
    '1. Canvas coordinate system is 800x1000 (portrait printable sheet). Keep ALL artwork comfortably inside x: 60..740 and y: 60..940.',
    '2. PURE BLACK ON PURE WHITE ONLY: Every stroke MUST be "#000000". Every shape fill MUST be "#FFFFFF" (for layered overlapping shapes) or "none" (for inner contour lines). Tiny solid black dots (r <= 6) are allowed ONLY for eye pupils.',
    '3. ZERO shading, ZERO gradients, ZERO grey tones, ZERO cross-hatched scribbles, ZERO text/watermarks/signatures inside the drawing.',
    '4. Use smooth cubic/quadratic Bezier curves (<path d="M ... C ... Q ... Z"/>), <circle>, <ellipse>, <polygon>, <rect>, <g>, <defs>, and <use>. Always set stroke-linecap="round" and stroke-linejoin="round".',
    '5. Output ONLY valid SVG inner markup (elements inside <svg viewBox="0 0 800 1000"> — do NOT emit <script>, <style>, <text>, or outer <svg> wrapper).',
    '',
    complexityGuide,
    '',
    categoryGuide,
  ].join('\n');
}

async function generateColoringPageWithGemini(params: {
  category: ColoringCategory;
  complexity: ColoringComplexity;
  customPrompt?: string;
}): Promise<{ title: string; promptUsed: string; svg: string }> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to generate original colouring pages.'
    );
  }

  const inspirations = CATEGORY_INSPIRATIONS[params.category];
  const fallbackSubject = inspirations[Math.floor(Math.random() * inspirations.length)];
  const subject = params.customPrompt?.trim()
    ? `${params.customPrompt.trim()} (in the ${params.category} theme)`
    : fallbackSubject;

  const systemInstruction = buildSvgSystemPrompt(params.category, params.complexity);

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        `Create an original, printable black-and-white colouring book illustration of: ${subject}.`,
        `Category: ${params.category}. Detail level: ${params.complexity}.`,
        'Return JSON with a short printable title, a 1-sentence scene description, and rich, clean SVG vector markup (svgInnerMarkup) built for an 800x1000 canvas.',
      ].join('\n'),
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel: params.complexity === 'detailed' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: 'Short, charming 2-5 word title for this colouring page.',
            },
            sceneDescription: {
              type: Type.STRING,
              description: 'Brief 1-sentence description of the illustration.',
            },
            svgInnerMarkup: {
              type: Type.STRING,
              description:
                'Valid SVG geometry elements (<defs>, <g>, <path>, <circle>, <ellipse>, <polygon>, <use>) sized for viewBox 0 0 800 1000 using only #000000 strokes and #FFFFFF or none fills.',
            },
          },
          required: ['title', 'sceneDescription', 'svgInnerMarkup'],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      lastError = new Error('Model returned an empty response.');
      continue;
    }

    try {
      const parsed = JSON.parse(rawText) as {
        title?: string;
        sceneDescription?: string;
        svgInnerMarkup?: string;
      };
      if (!parsed.svgInnerMarkup) {
        lastError = new Error('Generated response was missing SVG geometry.');
        continue;
      }

      const sanitized = sanitizeColoringSvg(parsed.svgInnerMarkup);
      if (sanitized.shapeCount < 5) {
        lastError = new Error('Generated drawing had too few vector shapes.');
        continue;
      }

      const cleanTitle = (parsed.title || `${params.category} Page`).trim().slice(0, 80);
      const cleanPrompt = (parsed.sceneDescription || subject).trim().slice(0, 240);

      return {
        title: cleanTitle,
        promptUsed: cleanPrompt,
        svg: sanitized.svg,
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Failed to parse generated artwork.');
    }
  }

  throw lastError || new Error('Failed to generate colouring page. Please try again.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Auth: Register
  app.post('/api/auth/register', async (req, res) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (name.length < 2 || name.length > 60) {
        res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const user = await mutateDb((db) => {
        if (db.users.some((u) => u.email === email)) {
          return null;
        }
        const { hash, salt } = hashPassword(password);
        const created = {
          id: crypto.randomUUID(),
          name,
          email,
          passwordHash: hash,
          passwordSalt: salt,
          createdAt: new Date().toISOString(),
        };
        db.users.push(created);
        return toPublicUser(created);
      });

      if (!user) {
        res.status(409).json({ error: 'An account with that email already exists.' });
        return;
      }

      const token = createAuthToken(user);
      res.status(201).json({ user, token });
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({ error: 'Could not create account. Please try again.' });
    }
  });

  // Auth: Login
  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const db = await readDb();
      const user = db.users.find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const publicUser = toPublicUser(user);
      const token = createAuthToken(publicUser);
      res.json({ user: publicUser, token });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Could not sign in. Please try again.' });
    }
  });

  // Auth: Current session
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // Generate AI Colouring Page (Free to play for guests; auto-persists when signed in)
  app.post('/api/pages/generate', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const category = req.body?.category as ColoringCategory;
      const complexity = req.body?.complexity as ColoringComplexity;
      const customPrompt =
        typeof req.body?.customPrompt === 'string' ? req.body.customPrompt.trim().slice(0, 200) : '';

      if (!VALID_CATEGORIES.includes(category)) {
        res.status(400).json({ error: 'Please select a valid colouring page category.' });
        return;
      }
      if (!VALID_COMPLEXITIES.includes(complexity)) {
        res.status(400).json({ error: 'Please select easy, medium, or detailed complexity.' });
        return;
      }

      const generated = await generateColoringPageWithGemini({
        category,
        complexity,
        customPrompt,
      });

      const pageRecord: StoredPage = {
        id: crypto.randomUUID(),
        userId: req.authUser?.id || 'guest',
        title: generated.title,
        category,
        complexity,
        prompt: generated.promptUsed,
        svg: generated.svg,
        createdAt: new Date().toISOString(),
      };

      if (req.authUser) {
        await mutateDb((db) => {
          db.pages.unshift(pageRecord);
        });
      }

      res.status(201).json({ page: pageRecord, persisted: Boolean(req.authUser) });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to generate colouring page right now.';
      console.error('Generate page error:', error);
      res.status(500).json({ error: message });
    }
  });

  // Protected: List saved pages for signed-in user
  app.get('/api/pages', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await readDb();
    const pages = db.pages.filter((p) => p.userId === req.authUser!.id);
    res.json({ pages });
  });

  // Protected: Save / import a page into user's cloud account
  app.post('/api/pages', requireAuth, async (req: AuthenticatedRequest, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
    const category = req.body?.category as ColoringCategory;
    const complexity = req.body?.complexity as ColoringComplexity;
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 240) : '';
    const rawSvg = typeof req.body?.svg === 'string' ? req.body.svg : '';

    if (!title || !VALID_CATEGORIES.includes(category) || !VALID_COMPLEXITIES.includes(complexity) || !rawSvg) {
      res.status(400).json({ error: 'Invalid colouring page data.' });
      return;
    }

    if (rawSvg.length > 250_000) {
      res.status(400).json({ error: 'Page SVG exceeds maximum allowed size.' });
      return;
    }

    const sanitized = sanitizeColoringSvg(rawSvg);
    if (sanitized.shapeCount < 1) {
      res.status(400).json({ error: 'SVG does not contain valid drawing geometry.' });
      return;
    }

    const savedPage: StoredPage = {
      id: typeof req.body?.id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(req.body.id)
        ? req.body.id
        : crypto.randomUUID(),
      userId: req.authUser!.id,
      title,
      category,
      complexity,
      prompt: prompt || title,
      svg: sanitized.svg,
      createdAt: new Date().toISOString(),
    };

    await mutateDb((db) => {
      const exists = db.pages.some((p) => p.id === savedPage.id && p.userId === req.authUser!.id);
      if (!exists) {
        db.pages.unshift(savedPage);
      }
    });

    res.status(201).json({ page: savedPage });
  });

  // Protected: Rename page
  app.patch('/api/pages/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const pageId = req.params.id;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
    if (!title) {
      res.status(400).json({ error: 'Title cannot be empty.' });
      return;
    }

    const updated = await mutateDb((db) => {
      const target = db.pages.find((p) => p.id === pageId && p.userId === req.authUser!.id);
      if (!target) return null;
      target.title = title;
      return target;
    });

    if (!updated) {
      res.status(404).json({ error: 'Colouring page not found.' });
      return;
    }

    res.json({ page: updated });
  });

  // Protected: Delete page
  app.delete('/api/pages/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const pageId = req.params.id;
    const deleted = await mutateDb((db) => {
      const before = db.pages.length;
      db.pages = db.pages.filter((p) => !(p.id === pageId && p.userId === req.authUser!.id));
      for (const book of db.books) {
        if (book.userId === req.authUser!.id) {
          book.pageIds = book.pageIds.filter((id) => id !== pageId);
        }
      }
      return db.pages.length < before;
    });

    if (!deleted) {
      res.status(404).json({ error: 'Colouring page not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Protected: List saved colouring books
  app.get('/api/books', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await readDb();
    const books = db.books.filter((b) => b.userId === req.authUser!.id);
    res.json({ books });
  });

  // Protected: Save or update colouring book
  app.post('/api/books', requireAuth, async (req: AuthenticatedRequest, res) => {
    const id =
      typeof req.body?.id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(req.body.id)
        ? req.body.id
        : crypto.randomUUID();
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
    const subtitle =
      typeof req.body?.subtitle === 'string' ? req.body.subtitle.trim().slice(0, 120) : '';
    const paperSize = req.body?.paperSize === 'a4' ? 'a4' : 'letter';
    const includeCover = Boolean(req.body?.includeCover);
    const rawPageIds = Array.isArray(req.body?.pageIds) ? req.body.pageIds : [];

    if (!title) {
      res.status(400).json({ error: 'Book title is required.' });
      return;
    }

    const pageIds = rawPageIds
      .filter((pid: unknown): pid is string => typeof pid === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(pid))
      .slice(0, 50);

    const savedBook = await mutateDb((db) => {
      const now = new Date().toISOString();
      const existing = db.books.find((b) => b.id === id && b.userId === req.authUser!.id);
      if (existing) {
        existing.title = title;
        existing.subtitle = subtitle;
        existing.paperSize = paperSize;
        existing.includeCover = includeCover;
        existing.pageIds = pageIds;
        existing.updatedAt = now;
        return existing;
      }

      const created: StoredBook = {
        id,
        userId: req.authUser!.id,
        title,
        subtitle,
        paperSize,
        includeCover,
        pageIds,
        createdAt: now,
        updatedAt: now,
      };
      db.books.unshift(created);
      return created;
    });

    res.status(201).json({ book: savedBook });
  });

  // Protected: Delete colouring book
  app.delete('/api/books/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const bookId = req.params.id;
    const deleted = await mutateDb((db) => {
      const before = db.books.length;
      db.books = db.books.filter((b) => !(b.id === bookId && b.userId === req.authUser!.id));
      return db.books.length < before;
    });

    if (!deleted) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Inkpress Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
