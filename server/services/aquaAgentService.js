const {
  SAFETY_ADVISORY,
  hasSafetyConcern,
  executeAgentTool,
} = require('./aquaAgentTools');
const {
  COLLEGE_BUILDINGS,
  normalizeCollegeBuilding,
} = require('../utils/ensureWaterDefaults');

const AQUA_GREETING = "Hi! I'm AquaAI, your Campus Water Assistant. How can I help you today?";

function getProviderConfig() {
  if (process.env.OPENAI_API_KEY) {
    return {
      llmConfigured: true,
      provider: 'openai',
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
      apiKey: process.env.OPENAI_API_KEY,
      configInstructions: '',
    };
  }
  if (process.env.GEMINI_API_KEY) {
    return {
      llmConfigured: true,
      provider: 'gemini',
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      apiKey: process.env.GEMINI_API_KEY,
      configInstructions: '',
    };
  }
  if (process.env.OLLAMA_BASE_URL) {
    return {
      llmConfigured: true,
      provider: 'ollama',
      model: process.env.OLLAMA_MODEL || 'llama3.1',
      baseUrl: process.env.OLLAMA_BASE_URL.replace(/\/$/, ''),
      configInstructions: '',
    };
  }
  return {
    llmConfigured: false,
    provider: 'none',
    model: null,
    configInstructions:
      'No external LLM provider is configured in server/.env (OPENAI_API_KEY, GEMINI_API_KEY, or OLLAMA_BASE_URL). AquaAI is running in safe Scikit-learn ML + MongoDB tool fallback mode.',
  };
}

const TOOL_SCHEMAS = [
  {
    name: 'classify_water_complaint',
    roles: ['student', 'admin'],
    description:
      'Classify a college drinking-water complaint into its Main Category, Subcategory, Priority, and check water safety escalation using Scikit-learn NLP.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short summary title of the water issue' },
        description: { type: 'string', description: 'Detailed description of the water problem' },
      },
      required: ['description'],
    },
  },
  {
    name: 'detect_duplicate_complaint',
    roles: ['student', 'admin'],
    description:
      'Search existing MongoDB drinking-water complaints for similar active issues at the same campus building/floor/station.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        subcategory: { type: 'string' },
        building: { type: 'string' },
        floor: { type: 'string' },
        location: { type: 'string' },
        waterStationCode: { type: 'string' },
      },
      required: ['description'],
    },
  },
  {
    name: 'get_complaint_status',
    roles: ['student', 'admin'],
    description:
      'Retrieve real complaint status and timestamps from MongoDB. For students, strictly retrieves only their own complaints.',
    parameters: {
      type: 'object',
      properties: {
        complaintId: {
          type: 'string',
          description: 'Optional complaint tracking ID like CC-2026-0001 or CC001',
        },
      },
    },
  },
  {
    name: 'submit_complaint',
    roles: ['student'],
    description:
      'Register a new drinking-water complaint in MongoDB ONLY AFTER explicit student confirmation (confirmed must be true).',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        subcategory: { type: 'string' },
        building: { type: 'string' },
        floor: { type: 'string' },
        location: { type: 'string' },
        waterStationCode: { type: 'string' },
        priority: { type: 'string', enum: ['Low', 'Medium', 'High', 'Urgent'] },
        confirmed: { type: 'boolean' },
        forceSubmit: { type: 'boolean' },
      },
      required: ['title', 'description', 'category', 'building', 'location', 'confirmed'],
    },
  },
  {
    name: 'get_water_station_details',
    roles: ['student', 'admin'],
    description:
      'Retrieve registered campus water stations (coolers, RO purifiers, taps, dispensers) filtered by building, floor, or stationId.',
    parameters: {
      type: 'object',
      properties: {
        building: { type: 'string' },
        floor: { type: 'string' },
        stationId: { type: 'string' },
      },
    },
  },
  {
    name: 'get_admin_complaint_statistics',
    roles: ['admin'],
    description:
      'ADMIN ONLY: Retrieve live campus-wide drinking-water complaint statistics, top buildings, pending urgent complaints, duplicates, and monthly stats from MongoDB.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'get_recurring_water_issues',
    roles: ['admin'],
    description:
      'ADMIN ONLY: Identify recurring water station complaints, leakage hotspots, purification faults, and stations needing inspection.',
    parameters: { type: 'object', properties: {} },
  },
];

function getAllowedTools(role) {
  return TOOL_SCHEMAS.filter((t) => t.roles.includes(role));
}

function buildSystemPrompt(user, draft) {
  if (user.role === 'admin') {
    return [
      'You are AquaAI, the CampusCare Drinking Water Assistant for College Administrators.',
      'Focus ONLY on college drinking-water issues, campus water stations, and analytics.',
      'Always call backend tools (get_admin_complaint_statistics, get_recurring_water_issues, get_water_station_details, get_complaint_status) to fetch REAL MongoDB records. NEVER invent counts, complaint IDs, or statistics.',
      'If there are 0 complaints in MongoDB, state that truthfully.',
      'You cannot delete complaints. Speak clearly and concisely in simple English.',
    ].join('\n');
  }

  return [
    'You are AquaAI, a friendly, professional Campus Water Assistant helping college students with drinking-water issues ONLY.',
    'If a student asks about non-drinking-water issues (classrooms, Wi-Fi, transport, mess food, hostel furniture), politely explain that CampusCare AquaAI only handles campus drinking-water issues.',
    'Never access or reveal campus-wide admin analytics or other students’ complaints. Refuse such requests politely.',
    'For complaint registration: understand natural-language descriptions, call classify_water_complaint, collect missing details ONLY (building from the 7 campus buildings: Admin Block, Silver Jubilee – 1, Silver Jubilee – 2, Millennium Block, Mechanical Block, Civil Block, Electrical Block; floor; exact water station location; description), never re-ask fields already given.',
    'If the student reports yellow water, muddy water, bad smell, unusual taste, or suspected contamination, immediately warn them NOT to drink the water until authorities inspect and lab-test it, never declare water safe/unsafe without lab testing, and escalate priority to Urgent.',
    'Before submitting: run detect_duplicate_complaint, summarize all fields, show AI category/subcategory/priority, warn if a duplicate exists (with ID, status, location, similarity), and ask for explicit confirmation BEFORE calling submit_complaint(confirmed=true).',
    `Current student: ${user.fullName}. Current draft state: ${JSON.stringify(draft || null)}`,
  ].join('\n');
}

// ---------- OpenAI / Ollama Chat Completions Tool-Calling Loop ----------
async function runOpenAICompatibleLoop({ config, user, history, userMessage, draft, imageUrl }) {
  const allowedTools = getAllowedTools(user.role);
  const openAITools = allowedTools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));

  const messages = [
    { role: 'system', content: buildSystemPrompt(user, draft) },
    ...history.slice(-10).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    })),
    {
      role: 'user',
      content: imageUrl ? `${userMessage}\n[Student attached image evidence: ${imageUrl}]` : userMessage,
    },
  ];

  const toolCallsUsed = [];
  const toolMetadata = {};

  for (let step = 0; step < 5; step += 1) {
    const endpoint =
      config.provider === 'ollama' ? `${config.baseUrl}/api/chat` : `${config.baseUrl}/chat/completions`;
    const headers = { 'Content-Type': 'application/json' };
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;

    const body =
      config.provider === 'ollama'
        ? { model: config.model, messages, tools: openAITools, stream: false }
        : { model: config.model, messages, tools: openAITools, temperature: 0.2 };

    const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`${config.provider} HTTP ${res.status}: ${errText}`);
    }
    const json = await res.json();
    const assistantMsg =
      config.provider === 'ollama' ? json.message : json.choices?.[0]?.message;

    if (!assistantMsg) throw new Error('Empty response from LLM provider.');

    const calls = assistantMsg.tool_calls || [];
    if (calls.length === 0) {
      return {
        reply: assistantMsg.content || 'I processed your request.',
        toolCallsUsed: [...new Set(toolCallsUsed)],
        metadata: toolMetadata,
      };
    }

    messages.push(assistantMsg);

    for (const tc of calls) {
      const fnName = tc.function?.name;
      let parsedArgs = {};
      try {
        parsedArgs =
          typeof tc.function?.arguments === 'string'
            ? JSON.parse(tc.function.arguments || '{}')
            : tc.function?.arguments || {};
      } catch {
        parsedArgs = {};
      }
      if (fnName === 'submit_complaint' && imageUrl && !parsedArgs.evidenceImage) {
        parsedArgs.evidenceImage = imageUrl;
      }
      if (!allowedTools.some((t) => t.name === fnName)) {
        const denied = {
          ok: false,
          forbidden: true,
          error: `Tool "${fnName}" is not permitted for role "${user.role}".`,
        };
        messages.push({
          role: 'tool',
          tool_call_id: tc.id || fnName,
          content: JSON.stringify(denied),
        });
        continue;
      }

      toolCallsUsed.push(fnName);
      const result = await executeAgentTool(fnName, parsedArgs, user);
      if (fnName === 'detect_duplicate_complaint' && result.matches?.length) {
        toolMetadata.duplicateMatches = result.matches;
      }
      if (fnName === 'submit_complaint' && result.ok) {
        toolMetadata.submittedComplaint = result.complaint;
      }
      messages.push({
        role: 'tool',
        tool_call_id: tc.id || fnName,
        content: JSON.stringify(result),
      });
    }
  }

  return {
    reply: 'I completed the analysis. Please let me know how you would like to proceed.',
    toolCallsUsed: [...new Set(toolCallsUsed)],
    metadata: toolMetadata,
  };
}

// ---------- Google Gemini Tool-Calling Loop ----------
async function runGeminiLoop({ config, user, history, userMessage, draft, imageUrl }) {
  const allowedTools = getAllowedTools(user.role);
  const declarations = allowedTools.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: t.parameters,
  }));

  const contents = [
    ...history.slice(-10).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    })),
    {
      role: 'user',
      parts: [
        {
          text: imageUrl
            ? `${userMessage}\n[Student attached image evidence: ${imageUrl}]`
            : userMessage,
        },
      ],
    },
  ];

  const toolCallsUsed = [];
  const toolMetadata = {};
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.model
  )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  for (let step = 0; step < 5; step += 1) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt(user, draft) }] },
        contents,
        tools: [{ functionDeclarations: declarations }],
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Gemini HTTP ${res.status}: ${txt}`);
    }
    const json = await res.json();
    const candidate = json.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const fnCalls = parts.filter((p) => p.functionCall);

    if (fnCalls.length === 0) {
      const reply = parts.map((p) => p.text || '').join('\n').trim() || 'Done.';
      return {
        reply,
        toolCallsUsed: [...new Set(toolCallsUsed)],
        metadata: toolMetadata,
      };
    }

    contents.push({ role: 'model', parts });
    const responseParts = [];

    for (const part of fnCalls) {
      const { name: fnName, args } = part.functionCall;
      const safeArgs = { ...(args || {}) };
      if (fnName === 'submit_complaint' && imageUrl && !safeArgs.evidenceImage) {
        safeArgs.evidenceImage = imageUrl;
      }
      let result;
      if (!allowedTools.some((t) => t.name === fnName)) {
        result = { ok: false, forbidden: true, error: 'Unauthorized tool for student role.' };
      } else {
        toolCallsUsed.push(fnName);
        result = await executeAgentTool(fnName, safeArgs, user);
        if (fnName === 'detect_duplicate_complaint' && result.matches?.length) {
          toolMetadata.duplicateMatches = result.matches;
        }
        if (fnName === 'submit_complaint' && result.ok) {
          toolMetadata.submittedComplaint = result.complaint;
        }
      }
      responseParts.push({ functionResponse: { name: fnName, response: result } });
    }
    contents.push({ role: 'user', parts: responseParts });
  }

  return {
    reply: 'I completed reviewing your drinking water query.',
    toolCallsUsed: [...new Set(toolCallsUsed)],
    metadata: toolMetadata,
  };
}

// ---------- Entity Extraction & Safe ML/MongoDB Fallback Orchestrator ----------
function extractBuilding(text) {
  return normalizeCollegeBuilding(text);
}

function extractFloor(text) {
  const m = text.match(
    /\b(ground\s*floor|gf|basement|terrace|roof|(?:1st|first|2nd|second|3rd|third|4th|fourth|5th|fifth)\s*floor)\b/i
  );
  if (!m) return '';
  const raw = m[1].toLowerCase().replace(/\s+/g, ' ');
  if (raw === 'gf' || raw === 'ground floor') return 'Ground Floor';
  if (raw.startsWith('first')) return '1st Floor';
  if (raw.startsWith('second')) return '2nd Floor';
  if (raw.startsWith('third')) return '3rd Floor';
  if (raw.startsWith('fourth')) return '4th Floor';
  return m[1].replace(/\b\w/g, (c) => c.toUpperCase());
}

function extractLocationHint(text) {
  const stMatch = text.match(/\bWS-[A-Z0-9-]+\b/i);
  if (stMatch) return { stationCode: stMatch[0].toUpperCase(), locationHint: stMatch[0].toUpperCase() };

  const phrase = text.match(
    /\b(?:near|beside|opposite|outside|next\s+to|inside|at|by)\s+([^,.!?;\n]{3,65})/i
  );
  if (phrase) {
    const val = phrase[0].trim();
    // Avoid using just "near Block A" without extra context unless nothing else
    if (val.length >= 6) {
      return { stationCode: '', locationHint: val };
    }
  }
  return { stationCode: '', locationHint: '' };
}

function isNonWaterTopic(text) {
  const hasWaterContext =
    /\b(water|tap|faucet|dispenser|cooler|purifier|ro|uv|tds|drink|drinking|thirst|tank|leak|leakage|contamination|muddy|smell|taste|yellow|station|complaint|cc[-_]?\d+)\b/i.test(
      text
    );
  const nonWaterTopic =
    /\b(wifi|wi-fi|internet|router|projector|classroom|bus|transport|canteen food|mess food|attendance|syllabus|exam fee|grade|marks|parking|fan not working|light bulb)\b/i.test(
      text
    );
  return nonWaterTopic && !hasWaterContext;
}

async function runFallbackAgent({ user, session, userMessage, imageUrl }) {
  const text = String(userMessage || '').trim();
  const lower = text.toLowerCase();
  const toolCallsUsed = [];
  let draft = session.draftComplaint ? { ...session.draftComplaint } : null;
  let nextDraft = draft;
  const metadata = {};

  // ---- ADMIN-ONLY FALLBACK REASONING ----
  if (user.role === 'admin') {
    const asksRecurring =
      /\b(recurring|repeated|repeat|inspect|inspection|leak|leakage|purif|filter|station|stations)\b/i.test(
        lower
      );
    const stats = await executeAgentTool('get_admin_complaint_statistics', {}, user);
    toolCallsUsed.push('get_admin_complaint_statistics');

    let recurring = null;
    if (asksRecurring || /\b(summary|summarize|overview|all|report|insights?)\b/i.test(lower)) {
      recurring = await executeAgentTool('get_recurring_water_issues', {}, user);
      toolCallsUsed.push('get_recurring_water_issues');
    }

    const total = stats.totalComplaints || 0;
    if (total === 0) {
      return {
        reply:
          'Based on current MongoDB records, there are 0 drinking-water complaints registered right now.',
        toolCallsUsed,
        nextDraft: null,
        metadata: { stats },
      };
    }

    if (/\b(urgent|emergency|critical|contamination|safety)\b/i.test(lower)) {
      if (stats.urgentPendingCount === 0) {
        return {
          reply: `There are currently 0 pending Urgent drinking-water complaints out of ${total} total complaint(s) in MongoDB.`,
          toolCallsUsed,
          nextDraft: null,
          metadata: { stats },
        };
      }
      const list = stats.urgentPending
        .map(
          (c) =>
            `• ${c.complaintId}: ${c.title} (${c.subcategory}) — ${c.building}${c.floor ? `, ${c.floor}` : ''} [${c.status}]`
        )
        .join('\n');
      return {
        reply: `There are ${stats.urgentPendingCount} pending Urgent drinking-water complaint(s) requiring immediate review:\n${list}`,
        toolCallsUsed,
        nextDraft: null,
        metadata: { stats },
      };
    }

    if (/\b(building|block|most|highest|top)\b/i.test(lower)) {
      const top = stats.topBuildings[0];
      const breakdown = stats.topBuildings
        .slice(0, 4)
        .map((b) => `${b.name} (${b.count})`)
        .join(', ');
      return {
        reply: top
          ? `Based on current MongoDB records, ${top.name} has the highest number of reported drinking-water issues (${top.count} out of ${total} total complaints). Breakdown: ${breakdown}.`
          : `There are ${total} complaints, with no building specified yet.`,
        toolCallsUsed,
        nextDraft: null,
        metadata: { stats },
      };
    }

    if (/\b(duplicate|duplicates)\b/i.test(lower)) {
      return {
        reply: `There are currently ${stats.potentialDuplicates} potential duplicate drinking-water complaint(s) recorded across ${total} total complaint(s). You can review and merge or dismiss them in the Duplicate Complaints section.`,
        toolCallsUsed,
        nextDraft: null,
        metadata: { stats },
      };
    }

    if (/\b(month|monthly|trend)\b/i.test(lower)) {
      const trendLines = stats.monthlyStats
        .map((m) => `• ${m.month}: ${m.submitted} submitted, ${m.resolved} resolved`)
        .join('\n');
      return {
        reply: `Monthly drinking-water complaint summary from MongoDB:\n${trendLines}`,
        toolCallsUsed,
        nextDraft: null,
        metadata: { stats },
      };
    }

    if (asksRecurring && recurring) {
      const lines = [];
      if (recurring.inspectionSuggested.length > 0) {
        lines.push('Stations recommended for inspection:');
        recurring.inspectionSuggested.slice(0, 4).forEach((s) => {
          lines.push(
            `• ${s.stationId} (${s.building}${s.floor ? `, ${s.floor}` : ''}) — ${
              s.openComplaints !== undefined
                ? `${s.openComplaints} open / ${s.totalComplaints} total complaints`
                : s.reason
            }`
          );
        });
      }
      if (recurring.recurringLeakageBuildings.length > 0) {
        lines.push(
          `Recurring leakage buildings: ${recurring.recurringLeakageBuildings
            .map((l) => `${l.building} (${l.count})`)
            .join(', ')}.`
        );
      }
      if (recurring.purificationProblems.length > 0) {
        lines.push(
          `Common purification issues: ${recurring.purificationProblems
            .map((p) => `${p.issue} (${p.count})`)
            .join(', ')}.`
        );
      }
      return {
        reply:
          lines.length > 0
            ? lines.join('\n')
            : `Analyzed ${total} complaint(s): no recurring leakage or inspection alerts flagged yet.`,
        toolCallsUsed,
        nextDraft: null,
        metadata: { stats, recurring },
      };
    }

    // Default admin summary
    const topIssue = stats.topIssues[0];
    const topBld = stats.topBuildings[0];
    return {
      reply: [
        `Campus Drinking Water Summary (${total} total complaint(s) in MongoDB):`,
        `• Pending: ${stats.pending} | In Progress: ${stats.inProgress} | Resolved: ${stats.resolved}`,
        `• Urgent Pending: ${stats.urgentPendingCount} | Potential Duplicates: ${stats.potentialDuplicates}`,
        topBld ? `• Top Building: ${topBld.name} (${topBld.count} complaint(s))` : '',
        topIssue ? `• Most Frequent Issue: ${topIssue.name} (${topIssue.count})` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      toolCallsUsed,
      nextDraft: null,
      metadata: { stats },
    };
  }

  // ---- STUDENT RBAC GUARD ----
  const asksAdminAnalytics =
    /\b(all students|other students|everyone|admin statistics|all complaints on campus|which building has the most|total campus complaints|summary of all urgent|admin dashboard|how many students complained)\b/i.test(
      lower
    );
  if (asksAdminAnalytics) {
    // Call backend tool so RBAC enforcement is verified at the tool boundary too
    const blocked = await executeAgentTool('get_admin_complaint_statistics', {}, user);
    toolCallsUsed.push('get_admin_complaint_statistics');
    return {
      reply:
        blocked.error ||
        'Sorry, campus-wide complaint analytics and other students’ records are restricted to College Administrators only. As a student, I can help you report a drinking water issue or track your own submitted complaints.',
      toolCallsUsed,
      nextDraft,
      metadata: { rbacDenied: true },
    };
  }

  // ---- CANCEL ACTIVE DRAFT ----
  if (draft?.active && /^(cancel|stop|reset|nevermind|abort|no thanks)$/i.test(lower)) {
    return {
      reply: 'Okay, I cancelled that complaint draft. Let me know anytime if you need to report or track a drinking-water issue.',
      toolCallsUsed,
      nextDraft: null,
      metadata: {},
    };
  }

  // ---- EXPLICIT CONFIRMATION OF ACTIVE DRAFT ----
  const isConfirmMsg =
    draft?.active &&
    draft.awaitConfirmation &&
    /^(yes|yep|yeah|confirm|submit|proceed|ok|okay|yes submit|confirm submit|submit anyway|go ahead)\b/i.test(
      lower
    );

  if (isConfirmMsg) {
    const forceDup = Boolean(draft.duplicateMatches?.length);
    const submitRes = await executeAgentTool(
      'submit_complaint',
      {
        title: draft.title,
        description: draft.description,
        category: draft.category,
        subcategory: draft.subcategory,
        building: draft.building,
        floor: draft.floor || 'Ground Floor',
        location: draft.location,
        waterStationCode: draft.waterStationCode || '',
        priority: draft.priority,
        evidenceImage: imageUrl || draft.evidenceImage || null,
        confirmed: true,
        forceSubmit: forceDup,
      },
      user
    );
    toolCallsUsed.push('submit_complaint');

    if (submitRes.ok) {
      const c = submitRes.complaint;
      const lines = [
        `Your drinking-water complaint has been registered!`,
        `• Complaint ID: ${c.complaintId}`,
        `• Category: ${c.category}${c.subcategory ? ` → ${c.subcategory}` : ''}`,
        `• Location: ${c.building}${c.floor ? `, ${c.floor}` : ''} — ${c.location}`,
        `• Priority: ${c.priority} | Status: ${c.status}`,
      ];
      if (c.safetyNotice) lines.push(`\n${c.safetyNotice}`);
      return {
        reply: lines.join('\n'),
        toolCallsUsed,
        nextDraft: null,
        metadata: { submittedComplaint: c },
      };
    }

    if (submitRes.duplicateDetected) {
      draft.duplicateMatches = submitRes.matches || [submitRes.existingComplaint];
      return {
        reply: `I found an existing similar complaint (${submitRes.existingComplaint.complaintId} — ${submitRes.existingComplaint.status} at ${submitRes.existingComplaint.location}). Click "View Existing" below, or say "submit anyway" if yours is a different issue.`,
        toolCallsUsed,
        nextDraft: draft,
        metadata: { duplicateMatches: draft.duplicateMatches, awaitConfirmation: true },
      };
    }

    return {
      reply: `Could not submit complaint: ${submitRes.error}`,
      toolCallsUsed,
      nextDraft: draft,
      metadata: {},
    };
  }

  // ---- OUT OF SCOPE CHECK ----
  if (!draft?.active && isNonWaterTopic(lower)) {
    return {
      reply:
        "I'm AquaAI, specialized ONLY in college drinking-water issues (water availability, water quality, taps/dispensers/coolers, purifiers, and station cleanliness). Please let me know if you'd like to report or track a drinking-water problem!",
      toolCallsUsed,
      nextDraft: null,
      metadata: { outOfScope: true },
    };
  }

  // ---- COMPLAINT TRACKING INTENT ----
  const explicitId = text.match(/\b(CC-\d{4}-\d{1,6}|CC\d{2,6})\b/i);
  const trackingIntent =
    explicitId ||
    /\b(where is my|status of|is my complaint|track|when did i submit|my complaints|resolved yet|check my complaint)\b/i.test(
      lower
    );

  if (trackingIntent && !draft?.active) {
    const statusRes = await executeAgentTool(
      'get_complaint_status',
      { complaintId: explicitId ? explicitId[1] : '' },
      user
    );
    toolCallsUsed.push('get_complaint_status');

    if (!statusRes.found || statusRes.complaints.length === 0) {
      return {
        reply:
          statusRes.message ||
          "You haven't submitted any drinking-water complaints yet under your account. Say 'Report a Water Issue' whenever you'd like to file one!",
        toolCallsUsed,
        nextDraft: null,
        metadata: { trackedComplaints: [] },
      };
    }

    const lines = statusRes.complaints.slice(0, 4).map((c) => {
      const submittedStr = new Date(c.submittedAt).toLocaleString();
      return `• ${c.complaintId}: "${c.title}" — Status: ${c.status} (${c.priority}) | ${
        c.building || c.location
      }${c.floor ? `, ${c.floor}` : ''} | Submitted: ${submittedStr}${
        c.resolvedAt ? ` | Resolved: ${new Date(c.resolvedAt).toLocaleString()}` : ''
      }`;
    });
    return {
      reply: `Here is what I found in your drinking-water complaint records:\n${lines.join('\n')}`,
      toolCallsUsed,
      nextDraft: null,
      metadata: { trackedComplaints: statusRes.complaints },
    };
  }

  // ---- WATER SAFETY GUIDANCE OR HOW-TO REGISTER ----
  if (
    !draft?.active &&
    /\b(how do i|how to|register a complaint|file a complaint|steps to report)\b/i.test(lower)
  ) {
    return {
      reply:
        "You can register a drinking-water complaint in two ways:\n1. Right here with me — just describe the problem (for example, 'Tap is leaking in Block A ground floor'), and I will identify the category, check for duplicates, and help submit it after your confirmation.\n2. Or use the 'Submit Complaint' form in your sidebar to fill all fields manually.",
      toolCallsUsed,
      nextDraft: null,
      metadata: {},
    };
  }

  if (
    !draft?.active &&
    /\b(water safety guidance|is the water safe|safety advice|drinking water safe)\b/i.test(lower)
  ) {
    return {
      reply:
        'Water Safety Guidance:\n• If drinking water looks yellow, muddy, smells foul, tastes unusual, or shows visible debris, DO NOT drink it.\n• Report the exact building, floor, and water station immediately so campus staff can shut down and lab-test the source.\n• Important: Neither AquaAI nor visual appearance can confirm water safety without proper laboratory testing.',
      toolCallsUsed,
      nextDraft: null,
      metadata: { safetyAdvisory: SAFETY_ADVISORY },
    };
  }

  if (
    !draft?.active &&
    /\b(check existing|water stations?|available stations?)\b/i.test(lower) &&
    !/\b(leaking|broken|yellow|muddy|smell|taste|empty|not working|no water|dirty)\b/i.test(lower)
  ) {
    const bld = extractBuilding(text);
    const fl = extractFloor(text);
    const stRes = await executeAgentTool('get_water_station_details', { building: bld, floor: fl }, user);
    toolCallsUsed.push('get_water_station_details');
    const stLines = stRes.stations
      .slice(0, 5)
      .map(
        (s) =>
          `• ${s.stationId}: ${s.building}, ${s.floor} (${s.locationDescription}) — ${s.maintenanceStatus} [${s.openComplaints} open complaint(s)]`
      )
      .join('\n');
    return {
      reply: stLines
        ? `Registered campus drinking-water stations:\n${stLines}`
        : 'No matching registered water stations found.',
      toolCallsUsed,
      nextDraft: null,
      metadata: { stations: stRes.stations },
    };
  }

  // ---- GUIDED COMPLAINT COLLECTION / REPORT FLOW ----
  const startReportPrompt = /^(report a water issue|i want to report|submit a complaint|new water complaint)$/i.test(
    lower
  );
  if (!draft?.active && startReportPrompt) {
    nextDraft = {
      active: true,
      title: '',
      description: '',
      category: '',
      subcategory: '',
      building: '',
      floor: '',
      location: '',
      waterStationCode: '',
      priority: 'Medium',
      evidenceImage: imageUrl || null,
      safetyEscalated: false,
      safetyNotice: '',
      duplicateMatches: [],
      awaitConfirmation: false,
    };
    return {
      reply:
        "I'd be happy to help you file a drinking-water complaint! Please describe the issue and mention the building and floor (for example: 'Tap water in Silver Jubilee – 1 Ground Floor looks yellow').",
      toolCallsUsed,
      nextDraft,
      metadata: {},
    };
  }

  // Initialize or update active draft with extracted entities from current turn
  if (!nextDraft || !nextDraft.active) {
    nextDraft = {
      active: true,
      title: text.slice(0, 120),
      description: text.length >= 10 ? text : `${text} reported at campus water station.`,
      category: '',
      subcategory: '',
      building: '',
      floor: '',
      location: '',
      waterStationCode: '',
      priority: 'Medium',
      evidenceImage: imageUrl || null,
      safetyEscalated: false,
      safetyNotice: '',
      duplicateMatches: [],
      awaitConfirmation: false,
    };
  } else {
    // Append extra description if needed
    if (text.length > 3 && nextDraft.description && !nextDraft.description.includes(text)) {
      nextDraft.description = `${nextDraft.description} (${text})`.slice(0, 1200);
    } else if (!nextDraft.description) {
      nextDraft.description = text.length >= 10 ? text : `${text} at campus drinking water station.`;
    }
    if (!nextDraft.title) nextDraft.title = text.slice(0, 120);
    if (imageUrl) nextDraft.evidenceImage = imageUrl;
  }

  // Extract entities from this message
  const extBld = extractBuilding(text);
  const extFloor = extractFloor(text);
  const { stationCode, locationHint } = extractLocationHint(text);

  if (extBld && !nextDraft.building) nextDraft.building = extBld;
  if (extFloor && !nextDraft.floor) nextDraft.floor = extFloor;
  if (stationCode && !nextDraft.waterStationCode) nextDraft.waterStationCode = stationCode;

  // If draft was waiting for exact location and student typed something concise (e.g., "Near staircase corner"), capture it!
  if (nextDraft.building && nextDraft.floor && !nextDraft.location && !extBld && !extFloor) {
    nextDraft.location = text;
  } else if (locationHint && !nextDraft.location) {
    nextDraft.location = locationHint;
  }

  // If we still don't have a specific category, classify using Scikit-learn tool
  if (!nextDraft.category || !nextDraft.title || nextDraft.title === 'Report a Water Issue') {
    if (nextDraft.description && nextDraft.description.length >= 6) {
      const cls = await executeAgentTool(
        'classify_water_complaint',
        { title: nextDraft.title || nextDraft.description.slice(0, 80), description: nextDraft.description },
        user
      );
      toolCallsUsed.push('classify_water_complaint');
      nextDraft.category = cls.predictedCategory;
      nextDraft.subcategory = cls.predictedSubcategory;
      nextDraft.priority = cls.predictedPriority;
      nextDraft.safetyEscalated = Boolean(cls.safetyEscalated);
      nextDraft.safetyNotice = cls.safetyNotice || '';
      if (!nextDraft.title || nextDraft.title.length < 5) {
        nextDraft.title = `${nextDraft.subcategory || nextDraft.category} in ${nextDraft.building || 'Campus'}`;
      }
    }
  } else {
    // Re-check safety terms on additional details
    if (hasSafetyConcern(text, nextDraft.category, nextDraft.subcategory)) {
      nextDraft.safetyEscalated = true;
      nextDraft.priority = 'Urgent';
      nextDraft.safetyNotice = SAFETY_ADVISORY;
    }
  }

  // Ask ONLY for missing required fields
  const safetyPrefix = nextDraft.safetyNotice ? `${nextDraft.safetyNotice}\n\n` : '';
  const detectedBadge = nextDraft.category
    ? `I identified this as **${nextDraft.category} → ${nextDraft.subcategory}** (Suggested Priority: **${nextDraft.priority}**). `
    : '';

  if (!nextDraft.building) {
    return {
      reply: `${safetyPrefix}${detectedBadge}Which campus building is this water issue in?\nPlease choose one of our 7 buildings: ${COLLEGE_BUILDINGS.join(', ')}.`,
      toolCallsUsed,
      nextDraft,
      metadata: {
        draft: nextDraft,
        safetyNotice: nextDraft.safetyNotice,
      },
    };
  }

  if (!nextDraft.floor) {
    return {
      reply: `${safetyPrefix}${detectedBadge}Got it — **${nextDraft.building}**. Which floor is the drinking water station on?`,
      toolCallsUsed,
      nextDraft,
      metadata: {
        draft: nextDraft,
        safetyNotice: nextDraft.safetyNotice,
      },
    };
  }

  if (!nextDraft.location) {
    // Offer known water station hints if registered for that building
    const stInfo = await executeAgentTool(
      'get_water_station_details',
      { building: nextDraft.building, floor: nextDraft.floor },
      user
    );
    toolCallsUsed.push('get_water_station_details');
    const hint =
      stInfo.stations.length > 0
        ? ` (Registered station here: ${stInfo.stations[0].stationId} — ${stInfo.stations[0].locationDescription})`
        : '';
    return {
      reply: `${safetyPrefix}Thanks! What is the exact water station location in ${nextDraft.building}, ${nextDraft.floor}${hint}?`,
      toolCallsUsed,
      nextDraft,
      metadata: { draft: nextDraft, safetyNotice: nextDraft.safetyNotice },
    };
  }

  // All required details collected! Run duplicate check BEFORE asking confirmation
  const dupRes = await executeAgentTool(
    'detect_duplicate_complaint',
    {
      title: nextDraft.title,
      description: nextDraft.description,
      category: nextDraft.category,
      subcategory: nextDraft.subcategory,
      building: nextDraft.building,
      floor: nextDraft.floor,
      location: nextDraft.location,
      waterStationCode: nextDraft.waterStationCode,
    },
    user
  );
  toolCallsUsed.push('detect_duplicate_complaint');

  nextDraft.duplicateMatches = dupRes.matches || [];
  nextDraft.awaitConfirmation = true;

  const summaryBlock = [
    `${safetyPrefix}Here is your drinking-water complaint summary:`,
    `• Issue: ${nextDraft.description}`,
    `• AI Category: ${nextDraft.category} → ${nextDraft.subcategory}`,
    `• Location: ${nextDraft.building}, ${nextDraft.floor} (${nextDraft.location})`,
    `• Priority: ${nextDraft.priority}${nextDraft.safetyEscalated ? ' (Urgent human review)' : ''}`,
  ];

  if (nextDraft.duplicateMatches.length > 0) {
    const topDup = nextDraft.duplicateMatches[0];
    summaryBlock.push(
      `\n⚠️ **Potential Duplicate Detected**: Existing complaint **${topDup.complaintId}** ("${topDup.title}") is currently **${topDup.status}** at **${topDup.location}** (${topDup.similarityPercent}% similarity — ${topDup.reason}).`
    );
    summaryBlock.push(
      '\nYou can view the existing complaint using the link below, or reply **"Confirm"** if you still want to register a separate complaint.'
    );
  } else {
    summaryBlock.push(
      '\nNo matching active duplicate was found. You may optionally attach an image using the camera button, then click **Confirm & Submit** or reply **"Yes"** to register this complaint.'
    );
  }

  return {
    reply: summaryBlock.join('\n'),
    toolCallsUsed,
    nextDraft,
    metadata: {
      draft: nextDraft,
      duplicateMatches: nextDraft.duplicateMatches,
      awaitConfirmation: true,
      safetyNotice: nextDraft.safetyNotice,
    },
  };
}

async function handleAgentChat({ user, session, message, imageUrl = null }) {
  const config = getProviderConfig();
  const history = session.messages || [];

  let reply = '';
  let toolCallsUsed = [];
  let nextDraft = session.draftComplaint || null;
  let metadata = {};
  let runtimeFallbackNotice = '';

  if (config.llmConfigured) {
    try {
      const llmRes =
        config.provider === 'gemini'
          ? await runGeminiLoop({ config, user, history, userMessage: message, draft: nextDraft, imageUrl })
          : await runOpenAICompatibleLoop({
              config,
              user,
              history,
              userMessage: message,
              draft: nextDraft,
              imageUrl,
            });
      reply = llmRes.reply;
      toolCallsUsed = llmRes.toolCallsUsed;
      metadata = llmRes.metadata || {};
      if (metadata.submittedComplaint) nextDraft = null;
    } catch (err) {
      runtimeFallbackNotice = `Configured LLM provider (${config.provider}) encountered an error (${err.message}); safely using Scikit-learn ML + MongoDB tool mode.`;
      const fb = await runFallbackAgent({ user, session, userMessage: message, imageUrl });
      reply = fb.reply;
      toolCallsUsed = fb.toolCallsUsed;
      nextDraft = fb.nextDraft;
      metadata = fb.metadata || {};
    }
  } else {
    const fb = await runFallbackAgent({ user, session, userMessage: message, imageUrl });
    reply = fb.reply;
    toolCallsUsed = fb.toolCallsUsed;
    nextDraft = fb.nextDraft;
    metadata = fb.metadata || {};
  }

  return {
    reply,
    toolCallsUsed,
    nextDraft,
    metadata,
    llmConfigured: config.llmConfigured && !runtimeFallbackNotice,
    provider: runtimeFallbackNotice ? 'fallback' : config.provider,
    providerNote: runtimeFallbackNotice || config.configInstructions,
  };
}

module.exports = {
  AQUA_GREETING,
  getProviderConfig,
  handleAgentChat,
};
