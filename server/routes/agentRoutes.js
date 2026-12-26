const express = require('express');
const { body } = require('express-validator');
const AgentSession = require('../models/AgentSession');
const { protect, authorize } = require('../middleware/auth');
const { uploadEvidence } = require('../middleware/upload');
const { validateRequest } = require('../middleware/errorHandler');
const { AQUA_GREETING, getProviderConfig, handleAgentChat } = require('../services/aquaAgentService');
const { flushDB } = require('../config/db');

const router = express.Router();

router.use(protect, authorize('student', 'admin'));

async function getOrCreateSession(user) {
  let session = await AgentSession.findOne({ user: user._id });
  if (!session) {
    session = await AgentSession.create({
      user: user._id,
      role: user.role,
      messages: [
        {
          sender: 'assistant',
          text:
            user.role === 'admin'
              ? "Hi! I'm AquaAI, your Campus Water Admin Assistant. Ask me about campus complaint statistics, urgent issues, building hotspots, or water stations needing inspection."
              : AQUA_GREETING,
          toolCallsUsed: [],
          timestamp: new Date(),
        },
      ],
      draftComplaint: null,
    });
    await flushDB().catch(() => {});
  }
  return session;
}

// Agent status & honest LLM provider configuration status (never exposes keys)
router.get('/status', (req, res) => {
  const cfg = getProviderConfig();
  res.json({
    name: 'AquaAI',
    role: req.user.role,
    llmConfigured: cfg.llmConfigured,
    provider: cfg.provider,
    model: cfg.model,
    configInstructions: cfg.configInstructions,
  });
});

// Load persistent chat history for authenticated student or admin
router.get('/history', async (req, res, next) => {
  try {
    const session = await getOrCreateSession(req.user);
    const cfg = getProviderConfig();
    res.json({
      messages: session.messages,
      draftComplaint: session.draftComplaint,
      llmConfigured: cfg.llmConfigured,
      provider: cfg.provider,
      providerNote: cfg.configInstructions,
    });
  } catch (err) {
    next(err);
  }
});

// Chat with AquaAI (supports optional image evidence upload when drafting a complaint)
router.post(
  '/chat',
  uploadEvidence.single('evidenceImage'),
  [
    body('message')
      .trim()
      .isLength({ min: 1, max: 2000 })
      .withMessage('Please enter a message for AquaAI.'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const session = await getOrCreateSession(req.user);
      const userMessage = req.body.message.trim();
      const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

      const result = await handleAgentChat({
        user: req.user,
        session,
        message: userMessage,
        imageUrl,
      });

      session.messages.push({
        sender: 'user',
        text: userMessage,
        metadata: imageUrl ? { evidenceImage: imageUrl } : null,
        timestamp: new Date(),
      });

      session.messages.push({
        sender: 'assistant',
        text: result.reply,
        toolCallsUsed: result.toolCallsUsed || [],
        metadata: result.metadata || null,
        timestamp: new Date(),
      });

      // Cap stored history to latest 60 turns cleanly
      if (session.messages.length > 60) {
        session.messages = session.messages.slice(-60);
      }
      session.draftComplaint = result.nextDraft || null;
      session.markModified('draftComplaint');

      await session.save();
      await flushDB().catch(() => {});

      res.json({
        reply: result.reply,
        toolCallsUsed: result.toolCallsUsed,
        metadata: result.metadata,
        draftComplaint: session.draftComplaint,
        messages: session.messages,
        llmConfigured: result.llmConfigured,
        provider: result.provider,
        providerNote: result.providerNote,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Reset conversation & active draft back to AquaAI greeting
router.post('/reset', async (req, res, next) => {
  try {
    const greeting =
      req.user.role === 'admin'
        ? "Hi! I'm AquaAI, your Campus Water Admin Assistant. Ask me about campus complaint statistics, urgent issues, building hotspots, or water stations needing inspection."
        : AQUA_GREETING;

    const session = await AgentSession.findOneAndUpdate(
      { user: req.user._id },
      {
        $set: {
          role: req.user.role,
          messages: [
            {
              sender: 'assistant',
              text: greeting,
              toolCallsUsed: [],
              timestamp: new Date(),
            },
          ],
          draftComplaint: null,
        },
      },
      { new: true, upsert: true }
    );
    await flushDB().catch(() => {});
    res.json({ messages: session.messages, draftComplaint: null });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
