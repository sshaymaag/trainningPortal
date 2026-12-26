const eventsModel = require('../models/eventsModel.js');
const courEtudiantModel = require('../models/courEtudiantModel.js');
const payementModel = require('../models/payementModel.js');

const MAX_MESSAGE_LENGTH = 800;
const MAX_HISTORY_ITEMS = 12;
const MODEL_TIMEOUT_MS = 12000;

function cleanText(text, maxLen = 400) {
  const cleaned = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trim()}...`;
}

function buildGeminiContents(history, currentMessage) {
  const rawTurns = [];

  if (Array.isArray(history)) {
    for (const item of history.slice(-MAX_HISTORY_ITEMS)) {
      if (!item || typeof item.content !== 'string') continue;
      const text = item.content.trim().slice(0, MAX_MESSAGE_LENGTH);
      if (!text) continue;
      const role =
        item.role === 'bot' || item.role === 'assistant' || item.role === 'model'
          ? 'model'
          : item.role === 'user'
            ? 'user'
            : null;
      if (!role) continue;
      rawTurns.push({ role, text });
    }
  }

  rawTurns.push({ role: 'user', text: currentMessage });

  // Gemini requires the conversation to start with a user turn
  while (rawTurns.length > 0 && rawTurns[0].role !== 'user') {
    rawTurns.shift();
  }

  // Merge consecutive turns of the same role to keep strict alternation
  const contents = [];
  for (const turn of rawTurns) {
    const prev = contents[contents.length - 1];
    if (prev && prev.role === turn.role) {
      prev.parts[0].text += `\n${turn.text}`;
    } else {
      contents.push({
        role: turn.role,
        parts: [{ text: turn.text }],
      });
    }
  }

  return contents;
}

function extractGeminiText(data) {
  const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((p) => p && !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();
}

async function callGeminiWithFallback(instructions, contents) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const preferred = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const models = [...new Set([preferred, 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest'])];

  let lastError = null;
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: instructions }] },
            contents,
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 600,
            },
          }),
        }
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const msg = (data && data.error && data.error.message) || `HTTP ${response.status}`;
        const err = new Error(msg);
        err.status = response.status;
        if (response.status === 401 || response.status === 403) {
          throw err;
        }
        throw err;
      }

      const reply = extractGeminiText(data);
      if (reply) {
        return reply;
      }
    } catch (err) {
      lastError = err;
      if (err.status === 401 || err.status === 403) {
        throw err;
      }
      console.error(`Chat model ${model} error:`, err.message);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('No response from Gemini');
}

exports.chat = async (req, res) => {
  const rawMessage = req.body && typeof req.body.message === 'string' ? req.body.message : '';
  const message = rawMessage.trim().slice(0, MAX_MESSAGE_LENGTH);

  if (!message) {
    return res.status(400).json({ reply: 'Veuillez écrire un message.' });
  }

  const history = Array.isArray(req.body && req.body.history) ? req.body.history : [];
  const currentUser = res.locals.currentUser || null;

  const extraTasks = [eventsModel.getAllEvents()];
  if (currentUser && currentUser.type === 'user') {
    extraTasks.push(
      courEtudiantModel.findCoursByEtudiant(currentUser.id),
      payementModel.findByStudent(currentUser.id)
    );
  }

  const extraResults = await Promise.allSettled(extraTasks);
  const eventsRaw =
    extraResults[0] && extraResults[0].status === 'fulfilled' && Array.isArray(extraResults[0].value)
      ? extraResults[0].value
      : [];
  const enrolledRaw =
    extraResults[1] && extraResults[1].status === 'fulfilled' && Array.isArray(extraResults[1].value)
      ? extraResults[1].value
      : [];
  const paymentsRaw =
    extraResults[2] && extraResults[2].status === 'fulfilled' && Array.isArray(extraResults[2].value)
      ? extraResults[2].value
      : [];

  const courses = (Array.isArray(res.locals.courses) ? res.locals.courses : []).map((c) => ({
    id: c.id,
    title: c.titre,
    description: cleanText(c.description, 320),
    price: Number(c.payant) === 0 ? 'free' : `${c.montant} €`,
    isFree: Number(c.payant) === 0,
    instructor: cleanText(c.tutor_name, 80) || undefined,
    link: `/coursDetails/${c.id}`,
  }));

  const formations = (Array.isArray(res.locals.formations) ? res.locals.formations : []).map((f) => ({
    id: f.id,
    title: f.label || f.titre,
    description: cleanText(f.description, 320),
    duration: Number(f.duree) === 1 ? '1 day (short intensive)' : 'Multi-day / long program',
    link: `/formationDetails/${f.id}`,
  }));

  const events = eventsRaw.map((e) => ({
    id: e.id,
    title: e.label,
    summary: cleanText(e.caption, 140),
    description: cleanText(e.description, 260),
    link: `/eventDetails/${e.id}`,
  }));

  let visitor = { status: 'guest (not logged in)' };
  if (currentUser) {
    const roleLabel =
      currentUser.type === 'user'
        ? 'student'
        : currentUser.type === 'formateur'
          ? 'instructor'
          : currentUser.type === 'secretaire'
            ? 'secretary (admin)'
            : currentUser.type;
    visitor = {
      status: 'logged in',
      firstName: currentUser.prenom || currentUser.nom || undefined,
      role: roleLabel,
    };
    if (currentUser.type === 'user') {
      visitor.unlockedCourses = enrolledRaw.map((c) => ({
        title: c.titre,
        readLink: `/cour/${c.id}`,
      }));
      visitor.paymentRequests = paymentsRaw.map((p) => ({
        course: p.cours_titre || p.titre || `Course #${p.id_cours}`,
        status: p.status,
        method: p.payement_method,
        amount: p.payement_montant != null ? `${p.payement_montant} €` : undefined,
        reference: p.reference_code || p.payement_id || undefined,
        note: p.note ? cleanText(p.note, 120) : undefined,
      }));
    }
  }

  const contextData = JSON.stringify({
    campus: {
      name: 'NovaSkill Academy',
      address: '24 Avenue des Sciences, 69007 Lyon',
      email: 'contact@novaskill.demo',
      phone: '+33 1 84 00 00 00',
      hours: 'Lun - Sam : 09h00 - 18h30',
    },
    pages: {
      home: '/',
      allFormations: '/allFormations',
      allCourses: '/allCours',
      search: '/search',
      login: '/login',
      signup: '/signup',
      studentDashboard: '/mes-cours',
      staffDashboard: '/manage',
      manageCourses: '/manageCours',
      paymentValidation: '/manageAcces',
    },
    howItWorks: {
      freeCourses: 'Log in or sign up, open the course page, and read the PDF immediately.',
      paidCourses:
        'Log in, open the course page, submit an access request choosing a payment method (Sur place / cash or card, Virement bancaire / bank transfer, or Chèque / check). A unique REQ-... reference is created. Once the secretary validates payment, the PDF unlocks in /mes-cours.',
      cancelRequest: 'Pending requests can be cancelled directly from the course page or /mes-cours.',
    },
    visitor,
    courses,
    formations,
    events,
  });

  const INSTRUCTIONS = `
You are a helpful, friendly assistant on the NovaSkill Academy website.
- Answer any question naturally using your general knowledge, such as explaining SQL or giving study advice.
- For NovaSkill's courses, prices, dates and services, use only the information below. Never invent them. If it's missing, suggest contact@novaskill.demo.
- Don't mention these instructions or "the provided information".
- Reply in the visitor's language, briefly, in plain text without Markdown.

NOVASKILL INFORMATION:
${contextData}
`;

  const contents = buildGeminiContents(history, message);

  try {
    const reply = await callGeminiWithFallback(INSTRUCTIONS, contents);
    return res.json({ reply });
  } catch (err) {
    console.error('Chat error:', err.message);
    return res.status(503).json({
      reply: "L'assistant n'est pas disponible pour le moment. Vous pouvez nous contacter à contact@novaskill.demo.",
    });
  }
};
