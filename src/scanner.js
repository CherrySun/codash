/**
 * scanner.js - Codex CLI Session Scanner
 *
 * Scans ~/.codex/sessions/ directory to discover and parse rollout JSONL files.
 * Read-only: never modifies any Codex files.
 *
 * Codex stores sessions as JSONL files in a date-partitioned hierarchy:
 *   ~/.codex/sessions/YYYY/MM/DD/rollout-YYYY-MM-DDThh-mm-ss-<uuid>.jsonl
 *
 * Each line is a JSON object with { timestamp, ...RolloutItem }.
 * RolloutItem types: SessionMeta, ResponseItem, TurnContext, EventMsg, Compacted
 */

import { readdir, readFile, stat } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { homedir } from 'node:os';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

const CODEX_HOME = join(homedir(), '.codex');
const SESSIONS_DIR = join(CODEX_HOME, 'sessions');
const SESSION_INDEX = join(CODEX_HOME, 'session_index.jsonl');

/**
 * Extract thread ID and timestamp from a rollout filename.
 * Format: rollout-YYYY-MM-DDThh-mm-ss-<uuid>.jsonl
 */
function parseRolloutFilename(filename) {
  // rollout-2025-04-10T14-30-22-abc123...jsonl
  const match = filename.match(
    /^rollout-(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})-([0-9a-f-]+)\.jsonl$/i
  );
  if (!match) return null;

  const [, year, month, day, hour, min, sec, uuid] = match;
  const isoTimestamp = `${year}-${month}-${day}T${hour}:${min}:${sec}Z`;

  return {
    timestamp: new Date(isoTimestamp).getTime(),
    uuid,
  };
}

/**
 * Read a JSONL file line by line, yielding parsed objects.
 */
async function* readJsonlFile(filePath) {
  const rl = createInterface({
    input: createReadStream(filePath),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      yield JSON.parse(trimmed);
    } catch {
      // Skip malformed lines
    }
  }
}

/**
 * Parse a Codex rollout JSONL file and extract structured session info.
 */
export async function parseSession(filePath) {
  const filename = basename(filePath);
  const fileInfo = parseRolloutFilename(filename);

  const session = {
    id: fileInfo?.uuid || filename.replace('.jsonl', ''),
    filePath,
    filename,
    startTime: fileInfo?.timestamp || null,
    lastActiveTime: null,
    model: null,
    models: new Set(),
    modelProvider: null,
    userMessages: 0,
    assistantMessages: 0,
    totalTurns: 0,
    tools: new Set(),
    toolUseCounts: {},
    cwd: null,
    cliVersion: null,
    agentNickname: null,
    agentRole: null,
    source: null,
    gitBranch: null,
    gitSha: null,
    gitOriginUrl: null,
    // Token usage
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCacheReadTokens: 0,
    totalCacheCreationTokens: 0,
    // Conversation content
    firstUserMessage: null,
    messages: [],
  };

  for await (const obj of readJsonlFile(filePath)) {
    const timestamp = obj.timestamp ? new Date(obj.timestamp).getTime() : null;

    if (timestamp) {
      if (!session.startTime || timestamp < session.startTime) {
        session.startTime = timestamp;
      }
      if (!session.lastActiveTime || timestamp > session.lastActiveTime) {
        session.lastActiveTime = timestamp;
      }
    }

    // SessionMeta line — session header with metadata
    if (obj.type === 'session_meta' || obj.meta || obj.id) {
      const meta = obj.meta || obj;
      if (meta.id) session.id = meta.id;
      if (meta.cwd) session.cwd = meta.cwd;
      if (meta.cli_version) session.cliVersion = meta.cli_version;
      if (meta.source) session.source = meta.source;
      if (meta.model_provider) session.modelProvider = meta.model_provider;
      if (meta.agent_nickname) session.agentNickname = meta.agent_nickname;
      if (meta.agent_role) session.agentRole = meta.agent_role;

      // Git info
      const git = obj.git || meta.git;
      if (git) {
        if (git.branch) session.gitBranch = git.branch;
        if (git.commit_hash) session.gitSha = git.commit_hash;
        if (git.repository_url) session.gitOriginUrl = git.repository_url;
      }
      continue;
    }

    // TurnContext — per-turn context (cwd changes, etc.)
    if (obj.type === 'turn_context') {
      if (obj.cwd) session.cwd = obj.cwd;
      continue;
    }

    // ResponseItem — model responses (messages, tool_calls, function_calls)
    if (obj.type === 'response.output_item.done' ||
        obj.type === 'response.completed' ||
        obj.type === 'response.done' ||
        obj.item ||
        obj.response) {

      // Handle response.completed with full response object
      const response = obj.response;
      if (response) {
        // Extract model from response
        if (response.model) {
          session.models.add(response.model);
          session.model = response.model;
        }

        // Extract usage from response
        const usage = response.usage;
        if (usage) {
          session.totalInputTokens += usage.input_tokens || 0;
          session.totalOutputTokens += usage.output_tokens || 0;
          session.totalCacheReadTokens += usage.input_tokens_details?.cached_tokens || 0;
        }

        // Extract output items from response
        const output = response.output || [];
        for (const item of output) {
          processOutputItem(session, item, timestamp);
        }
        continue;
      }

      // Handle individual output items
      const item = obj.item;
      if (item) {
        processOutputItem(session, item, timestamp);
      }
      continue;
    }

    // EventMsg — events like command execution results
    if (obj.type === 'event' || obj.event_type) {
      // These are execution events, skip for now
      continue;
    }

    // Try to detect message-like objects generically
    if (obj.role === 'user' || obj.role === 'assistant' || obj.role === 'system') {
      processGenericMessage(session, obj, timestamp);
    }
  }

  // Convert Sets to arrays for JSON serialization
  session.tools = Array.from(session.tools);
  session.models = Array.from(session.models);

  // Determine session status
  session.status = determineStatus(session);

  // Derive project path from cwd
  session.projectPath = session.cwd || null;

  return session;
}

/**
 * Process an output item from a Codex response.
 */
function processOutputItem(session, item, timestamp) {
  if (!item) return;

  const itemType = item.type;

  if (itemType === 'message') {
    const role = item.role || 'assistant';
    if (role === 'user') {
      session.userMessages++;
      session.totalTurns++;
      const content = extractTextContent(item.content);
      if (content && !session.firstUserMessage) {
        session.firstUserMessage = content.slice(0, 200);
      }
      session.messages.push({
        role: 'user',
        content,
        timestamp,
      });
    } else {
      session.assistantMessages++;
      const content = extractTextContent(item.content);
      session.messages.push({
        role: 'assistant',
        content,
        timestamp,
      });
    }
  } else if (itemType === 'function_call' || itemType === 'tool_call') {
    const toolName = item.name || item.function?.name || 'unknown';
    session.tools.add(toolName);
    session.toolUseCounts[toolName] = (session.toolUseCounts[toolName] || 0) + 1;

    // Store tool use in messages
    session.messages.push({
      role: 'tool',
      content: `Tool: ${toolName}`,
      toolName,
      arguments: item.arguments || item.function?.arguments,
      timestamp,
    });
  } else if (itemType === 'function_call_output' || itemType === 'tool_call_output') {
    // Tool results — don't add as separate messages to avoid clutter
  } else if (itemType === 'reasoning') {
    // Reasoning traces — could track but skip for now
  }
}

/**
 * Process a generic message object.
 */
function processGenericMessage(session, obj, timestamp) {
  const role = obj.role;
  const content = typeof obj.content === 'string'
    ? obj.content
    : extractTextContent(obj.content);

  if (role === 'user') {
    session.userMessages++;
    session.totalTurns++;
    if (content && !session.firstUserMessage) {
      session.firstUserMessage = content.slice(0, 200);
    }
  } else if (role === 'assistant') {
    session.assistantMessages++;
  }

  session.messages.push({ role, content, timestamp });
}

/**
 * Extract text content from various content formats.
 */
function extractTextContent(content) {
  if (!content) return '';
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .filter(c => c.type === 'text' || c.type === 'output_text' || typeof c === 'string')
      .map(c => (typeof c === 'string' ? c : c.text || ''))
      .join('\n');
  }
  if (content.text) return content.text;
  return '';
}

/**
 * Determine session status based on timestamps.
 */
function determineStatus(session) {
  if (!session.lastActiveTime) return 'unknown';

  const now = Date.now();
  const elapsed = now - session.lastActiveTime;

  if (elapsed < 5 * 60 * 1000) return 'active';
  if (elapsed < 60 * 60 * 1000) return 'recent';
  return 'completed';
}

/**
 * Get active Codex processes by looking for running codex binary processes.
 */
export async function getActiveProcesses() {
  const active = [];

  try {
    const { execSync } = await import('node:child_process');
    // Look for running codex processes
    const psOutput = execSync('ps aux | grep -i codex | grep -v grep | grep -v codash', {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();

    if (psOutput) {
      for (const line of psOutput.split('\n')) {
        const parts = line.trim().split(/\s+/);
        if (parts.length < 2) continue;
        const pid = parseInt(parts[1]);
        if (!pid || isNaN(pid)) continue;

        // Check if it's actually a codex process (not codash)
        const cmd = parts.slice(10).join(' ');
        if (cmd.includes('codash') || cmd.includes('node ')) continue;

        let isRunning = false;
        try {
          process.kill(pid, 0);
          isRunning = true;
        } catch {
          isRunning = false;
        }

        if (isRunning) {
          active.push({
            pid,
            command: cmd,
            isRunning: true,
          });
        }
      }
    }
  } catch {
    // No codex processes found
  }

  return active;
}

/**
 * Parse sessions from all rollout files with concurrency control.
 */
async function parseSessionsConcurrent(files, concurrency = 8) {
  const sessions = [];
  let i = 0;

  async function worker() {
    while (i < files.length) {
      const file = files[i++];
      try {
        const session = await parseSession(file);
        // Only include sessions that have at least some content
        if (session.messages.length > 0 || session.totalTurns > 0 || session.cwd) {
          sessions.push(session);
        }
      } catch (err) {
        // Skip files that can't be parsed
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, files.length) }, () => worker());
  await Promise.all(workers);
  return sessions;
}

/**
 * Recursively find all .jsonl rollout files in a directory.
 */
async function findRolloutFiles(dir) {
  const files = [];

  async function walk(currentDir) {
    try {
      const entries = await readdir(currentDir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = join(currentDir, entry.name);
        if (entry.isDirectory()) {
          await walk(fullPath);
        } else if (entry.name.endsWith('.jsonl') && entry.name.startsWith('rollout-')) {
          files.push(fullPath);
        }
      }
    } catch {
      // Directory might not exist or be unreadable
    }
  }

  await walk(dir);
  return files;
}

/**
 * Scan all Codex sessions, grouped by project (cwd).
 */
export async function scanAllSessions() {
  const rolloutFiles = await findRolloutFiles(SESSIONS_DIR);

  // Also check for archived sessions
  const archivedDir = join(CODEX_HOME, 'archived_sessions');
  const archivedFiles = await findRolloutFiles(archivedDir);
  const allFiles = [...rolloutFiles, ...archivedFiles];

  if (allFiles.length === 0) {
    return [];
  }

  const sessions = await parseSessionsConcurrent(allFiles);

  // Group sessions by project path (cwd)
  const projectMap = new Map();

  for (const session of sessions) {
    const projectKey = session.cwd || session.projectPath || 'unknown';
    if (!projectMap.has(projectKey)) {
      projectMap.set(projectKey, {
        path: projectKey,
        sessions: [],
      });
    }
    projectMap.get(projectKey).sessions.push(session);
  }

  // Convert to array and sort
  const projects = Array.from(projectMap.values());

  for (const project of projects) {
    // Sort sessions by last active time (newest first)
    project.sessions.sort((a, b) => (b.lastActiveTime || 0) - (a.lastActiveTime || 0));
    project.totalSessions = project.sessions.length;
  }

  // Sort projects by most recent session activity
  projects.sort((a, b) => {
    const aTime = a.sessions[0]?.lastActiveTime || 0;
    const bTime = b.sessions[0]?.lastActiveTime || 0;
    return bTime - aTime;
  });

  return projects;
}

/**
 * Read the session index file if it exists.
 */
export async function readSessionIndex() {
  const entries = [];
  try {
    for await (const obj of readJsonlFile(SESSION_INDEX)) {
      entries.push(obj);
    }
  } catch {
    // Index file may not exist
  }
  return entries;
}

// Direct execution for testing
if (process.argv[1] && process.argv[1].endsWith('scanner.js') && process.argv[2] === '--test') {
  console.log('🔍 Scanning Codex sessions...\n');

  const projects = await scanAllSessions();
  const activeProcesses = await getActiveProcesses();

  console.log(`Found ${projects.length} projects:\n`);

  for (const project of projects) {
    console.log(`📁 ${project.path}`);
    console.log(`   Sessions: ${project.totalSessions}`);

    for (const session of project.sessions) {
      const start = session.startTime ? new Date(session.startTime).toLocaleString() : 'unknown';
      const last = session.lastActiveTime ? new Date(session.lastActiveTime).toLocaleString() : 'unknown';
      console.log(`\n   📝 Session: ${session.id}`);
      console.log(`      Status: ${session.status}`);
      console.log(`      Started: ${start}`);
      console.log(`      Last active: ${last}`);
      console.log(`      Model: ${session.model || 'unknown'}`);
      console.log(`      Provider: ${session.modelProvider || 'unknown'}`);
      console.log(`      Turns: ${session.totalTurns} (user: ${session.userMessages}, assistant: ${session.assistantMessages})`);
      console.log(`      Tools: ${session.tools.join(', ') || 'none'}`);
      console.log(`      First message: ${session.firstUserMessage || 'N/A'}`);
      console.log(`      Tokens: in=${session.totalInputTokens.toLocaleString()}, out=${session.totalOutputTokens.toLocaleString()}`);
      console.log(`      Version: ${session.cliVersion || 'unknown'}`);
    }
    console.log('');
  }

  if (activeProcesses.length > 0) {
    console.log('\n🟢 Active processes:');
    for (const proc of activeProcesses) {
      console.log(`   PID: ${proc.pid}, Command: ${proc.command}`);
    }
  } else {
    console.log('\n⚪ No active Codex processes found');
  }
}
