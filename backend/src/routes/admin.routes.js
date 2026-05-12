const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const axios = require('axios');
const {
  listUsers,
  updateUserApproval,
  getDashboardStats,
  getDashboardCharts,
  syncParentsToFirebase
} = require('../controllers/admin.controller');
const { createUser, updateUser, deleteUser } = require('../controllers/admin.controller');

const buildFallbackNavigationReply = ({ prompt, center, markers }) => {
  const markerCount = Array.isArray(markers) ? markers.length : 0;
  const markerSummary = markerCount > 0 ? `${markerCount} live marker${markerCount === 1 ? '' : 's'} are active.` : 'No live markers are currently active.';
  const locationSummary = center && typeof center.lat === 'number' && typeof center.lng === 'number'
    ? `Current map center is at ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}.`
    : 'A valid center point was not provided.';

  return {
    reply: [
      `I reviewed your request: ${prompt}`,
      locationSummary,
      markerSummary,
      'Suggested next step: keep traffic and terrain layers enabled, preview Street View before the turn, and use Immersive View to check for weather or landmark conflicts.'
    ].join(' '),
    suggestions: [
      'Compare an alternate pickup route with fewer turns.',
      'Check live traffic and reroute around a closed street.',
      'Preview the next stop in Street View before dispatch.'
    ]
  };
};

const buildGeminiPrompt = ({ prompt, center, markers }) => {
  const markerText = Array.isArray(markers) && markers.length > 0
    ? markers
        .map((marker) => {
          const lat = marker?.position?.lat;
          const lng = marker?.position?.lng;
          return `${marker?.title || 'Tracked marker'} at ${typeof lat === 'number' && typeof lng === 'number' ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'unknown position'}`;
        })
        .join('; ')
    : 'No markers supplied.';

  return [
    'You are a school bus navigation assistant for dispatchers.',
    'Answer in a concise, practical way with route, safety, and traffic considerations.',
    `Map center: ${center && typeof center.lat === 'number' && typeof center.lng === 'number' ? `${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}` : 'unknown'}`,
    `Markers: ${markerText}`,
    `User request: ${prompt}`,
    'Provide a short answer and 2 to 4 follow-up suggestions.'
  ].join('\n');
};

const navigationAssistant = async (req, res) => {
  const prompt = (req.body?.prompt || '').trim();
  const center = req.body?.center || null;
  const markers = Array.isArray(req.body?.markers) ? req.body.markers : [];

  if (!prompt) {
    return res.status(400).json({
      success: false,
      message: 'Prompt is required.'
    });
  }

  const fallback = buildFallbackNavigationReply({ prompt, center, markers });
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

  if (!apiKey) {
    return res.json({
      success: true,
      source: 'fallback',
      ...fallback
    });
  }

  try {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: buildGeminiPrompt({ prompt, center, markers })
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.4,
          topP: 0.9,
          maxOutputTokens: 512
        }
      },
      {
        timeout: 15000
      }
    );

    const reply =
      response.data?.candidates?.[0]?.content?.parts
        ?.map((part) => part?.text)
        .filter(Boolean)
        .join('\n\n') || fallback.reply;

    return res.json({
      success: true,
      source: 'gemini',
      reply,
      suggestions: fallback.suggestions
    });
  } catch (error) {
    return res.json({
      success: true,
      source: 'fallback',
      ...fallback
    });
  }
};

router.get('/status', (req, res) => {
  res.json({ success: true, module: 'admin', status: 'ok' });
});

router.post('/navigation-assistant', protect, authorize('admin'), navigationAssistant);

router.get('/users', protect, authorize('admin'), listUsers);
router.post('/users', protect, authorize('admin'), createUser);
router.put('/users/:id', protect, authorize('admin'), updateUser);
router.delete('/users/:id', protect, authorize('admin'), deleteUser);
router.patch('/users/:id/approval', protect, authorize('admin'), updateUserApproval);
router.post('/sync/parents-to-firebase', protect, authorize('admin'), syncParentsToFirebase);
router.get('/dashboard/stats', protect, authorize('admin'), getDashboardStats);
router.get('/dashboard/charts', protect, authorize('admin'), getDashboardCharts);

module.exports = router;
