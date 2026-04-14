/**
 * pricing.js - Token Usage & Cost Calculator for Codex
 *
 * Calculates costs based on OpenAI model pricing.
 * Prices are per million tokens (MTok).
 */

// Pricing table (per million tokens) — OpenAI API rates
const PRICING = {
  // GPT-4.1 family
  'gpt-4.1': {
    name: 'GPT-4.1',
    input: 2.00,
    output: 8.00,
    cacheRead: 0.50,
    cacheCreation: 2.00,
  },
  'gpt-4.1-mini': {
    name: 'GPT-4.1 Mini',
    input: 0.40,
    output: 1.60,
    cacheRead: 0.10,
    cacheCreation: 0.40,
  },
  'gpt-4.1-nano': {
    name: 'GPT-4.1 Nano',
    input: 0.10,
    output: 0.40,
    cacheRead: 0.025,
    cacheCreation: 0.10,
  },
  // GPT-5 family
  'gpt-5': {
    name: 'GPT-5',
    input: 2.00,
    output: 8.00,
    cacheRead: 0.50,
    cacheCreation: 2.00,
  },
  'gpt-5.4': {
    name: 'GPT-5.4',
    input: 2.00,
    output: 8.00,
    cacheRead: 0.50,
    cacheCreation: 2.00,
  },
  // o-series reasoning models
  'o4-mini': {
    name: 'o4-mini',
    input: 1.10,
    output: 4.40,
    cacheRead: 0.275,
    cacheCreation: 1.10,
  },
  'o3': {
    name: 'o3',
    input: 2.00,
    output: 8.00,
    cacheRead: 0.50,
    cacheCreation: 2.00,
  },
  'o3-pro': {
    name: 'o3-pro',
    input: 20.00,
    output: 80.00,
    cacheRead: 5.00,
    cacheCreation: 20.00,
  },
  'o3-mini': {
    name: 'o3-mini',
    input: 1.10,
    output: 4.40,
    cacheRead: 0.275,
    cacheCreation: 1.10,
  },
  'o1': {
    name: 'o1',
    input: 15.00,
    output: 60.00,
    cacheRead: 3.75,
    cacheCreation: 15.00,
  },
  'o1-mini': {
    name: 'o1-mini',
    input: 1.10,
    output: 4.40,
    cacheRead: 0.275,
    cacheCreation: 1.10,
  },
  'o1-pro': {
    name: 'o1-pro',
    input: 150.00,
    output: 600.00,
    cacheRead: 37.50,
    cacheCreation: 150.00,
  },
  // GPT-4o family
  'gpt-4o': {
    name: 'GPT-4o',
    input: 2.50,
    output: 10.00,
    cacheRead: 1.25,
    cacheCreation: 2.50,
  },
  'gpt-4o-mini': {
    name: 'GPT-4o Mini',
    input: 0.15,
    output: 0.60,
    cacheRead: 0.075,
    cacheCreation: 0.15,
  },
  // Codex-specific model (if any)
  'codex-mini': {
    name: 'Codex Mini',
    input: 1.50,
    output: 6.00,
    cacheRead: 0.375,
    cacheCreation: 1.50,
  },
};

// Default to GPT-4.1 pricing if model is unknown
const DEFAULT_PRICING = PRICING['gpt-4.1'];

/**
 * Get pricing for a model.
 */
export function getModelPricing(model) {
  if (!model) return DEFAULT_PRICING;

  // Try exact match
  if (PRICING[model]) return PRICING[model];

  // Try partial match (model names from API may have extra suffixes)
  const lower = model.toLowerCase();
  for (const [key, value] of Object.entries(PRICING)) {
    if (lower.includes(key) || lower.startsWith(key)) {
      return value;
    }
  }

  // Try broader matching
  if (lower.includes('o3-pro')) return PRICING['o3-pro'];
  if (lower.includes('o3-mini')) return PRICING['o3-mini'];
  if (lower.includes('o4-mini')) return PRICING['o4-mini'];
  if (lower.includes('o3')) return PRICING['o3'];
  if (lower.includes('o1-pro')) return PRICING['o1-pro'];
  if (lower.includes('o1-mini')) return PRICING['o1-mini'];
  if (lower.includes('o1')) return PRICING['o1'];
  if (lower.includes('4.1-nano')) return PRICING['gpt-4.1-nano'];
  if (lower.includes('4.1-mini')) return PRICING['gpt-4.1-mini'];
  if (lower.includes('4.1')) return PRICING['gpt-4.1'];
  if (lower.includes('4o-mini')) return PRICING['gpt-4o-mini'];
  if (lower.includes('4o')) return PRICING['gpt-4o'];
  if (lower.includes('gpt-5')) return PRICING['gpt-5'];

  return DEFAULT_PRICING;
}

/**
 * Calculate cost for a single set of token counts.
 */
export function calculateCost(tokens, model) {
  const pricing = getModelPricing(model);
  const mtok = 1_000_000;

  return {
    inputCost: (tokens.input || 0) / mtok * pricing.input,
    outputCost: (tokens.output || 0) / mtok * pricing.output,
    cacheReadCost: (tokens.cacheRead || 0) / mtok * pricing.cacheRead,
    cacheCreationCost: (tokens.cacheCreation || 0) / mtok * pricing.cacheCreation,
    get total() {
      return this.inputCost + this.outputCost + this.cacheReadCost + this.cacheCreationCost;
    },
  };
}

/**
 * Calculate cost for a session.
 */
export function calculateSessionCost(session) {
  const tokens = {
    input: session.totalInputTokens || 0,
    output: session.totalOutputTokens || 0,
    cacheRead: session.totalCacheReadTokens || 0,
    cacheCreation: session.totalCacheCreationTokens || 0,
  };

  const cost = calculateCost(tokens, session.model);

  return {
    sessionId: session.id,
    model: session.model,
    projectPath: session.projectPath || session.cwd || '',
    firstUserMessage: session.firstUserMessage || '',
    tokens,
    cost: {
      input: cost.inputCost,
      output: cost.outputCost,
      cacheRead: cost.cacheReadCost,
      cacheCreation: cost.cacheCreationCost,
      total: cost.total,
    },
  };
}

/**
 * Aggregate costs across multiple sessions.
 */
export function aggregateCosts(sessions) {
  const totals = {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    totalCost: 0,
    inputCost: 0,
    outputCost: 0,
    cacheReadCost: 0,
    cacheCreationCost: 0,
  };

  const perSession = [];
  const perProject = {};
  const perDay = {};
  const perModel = {};

  for (const session of sessions) {
    const sc = calculateSessionCost(session);
    perSession.push(sc);

    totals.inputTokens += sc.tokens.input;
    totals.outputTokens += sc.tokens.output;
    totals.cacheReadTokens += sc.tokens.cacheRead;
    totals.cacheCreationTokens += sc.tokens.cacheCreation;
    totals.totalCost += sc.cost.total;
    totals.inputCost += sc.cost.input;
    totals.outputCost += sc.cost.output;
    totals.cacheReadCost += sc.cost.cacheRead;
    totals.cacheCreationCost += sc.cost.cacheCreation;

    // Per project
    const projectKey = session.projectPath || session.cwd || 'unknown';
    if (!perProject[projectKey]) {
      perProject[projectKey] = { cost: 0, tokens: 0, sessions: 0 };
    }
    perProject[projectKey].cost += sc.cost.total;
    perProject[projectKey].tokens += sc.tokens.input + sc.tokens.output;
    perProject[projectKey].sessions += 1;

    // Per day
    if (session.startTime) {
      const day = new Date(session.startTime).toISOString().slice(0, 10);
      if (!perDay[day]) {
        perDay[day] = { cost: 0, inputTokens: 0, outputTokens: 0 };
      }
      perDay[day].cost += sc.cost.total;
      perDay[day].inputTokens += sc.tokens.input;
      perDay[day].outputTokens += sc.tokens.output;
    }

    // Per model
    const modelKey = sc.model || 'unknown';
    if (!perModel[modelKey]) {
      perModel[modelKey] = { cost: 0, tokens: 0, sessions: 0 };
    }
    perModel[modelKey].cost += sc.cost.total;
    perModel[modelKey].tokens += sc.tokens.input + sc.tokens.output;
    perModel[modelKey].sessions += 1;
  }

  return {
    totals,
    perSession,
    perProject,
    perDay,
    perModel,
  };
}

/**
 * Get cost stats for a time period.
 */
export function getCostsByPeriod(sessions, period = 'today') {
  const now = new Date();
  let startDate;

  switch (period) {
    case 'today':
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      break;
    case 'week':
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 7);
      break;
    case 'month':
      startDate = new Date(now);
      startDate.setMonth(startDate.getMonth() - 1);
      break;
    case 'all':
      startDate = new Date(0);
      break;
    default:
      startDate = new Date(0);
  }

  const filtered = sessions.filter(s =>
    s.startTime && new Date(s.startTime) >= startDate
  );

  return aggregateCosts(filtered);
}

/**
 * Format cost as a readable string.
 */
export function formatCost(cost) {
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  if (cost < 1) return `$${cost.toFixed(3)}`;
  return `$${cost.toFixed(2)}`;
}

/**
 * Format token count as readable string.
 */
export function formatTokens(count) {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toString();
}

/**
 * Get all supported pricing models.
 */
export function getSupportedModels() {
  return { ...PRICING };
}
