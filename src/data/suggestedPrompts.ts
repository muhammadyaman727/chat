import type { ModelOption, PromptCategory, SuggestedPrompt } from '../types/chat';

export const BOT_MODELS: ModelOption[] = [
  {
    id: 'gemini-4-hydrogen',
    name: 'CHAT Standard',
    shortName: 'CHAT Standard',
    description: 'Balanced speed and deep reasoning for everyday and complex tasks',
    supportsReasoning: true,
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'CHAT Fast',
    shortName: 'CHAT Fast',
    description: 'Low-latency model optimized for quick answers and drafting',
    supportsReasoning: false,
  },
];

export const PROMPT_CATEGORIES: PromptCategory[] = [
  'General Questions',
  'Programming',
  'Writing',
  'Technology',
  'Education',
  'Problem Solving',
];

export const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  {
    id: 'gen-1',
    category: 'General Questions',
    title: 'Compare electric and hybrid vehicles',
    subtitle: 'Long-term maintenance, range, and ownership cost',
    prompt: 'Compare battery electric vehicles and plug-in hybrids across maintenance, real-world range, charging convenience, and 5-year ownership cost.',
  },
  {
    id: 'gen-2',
    category: 'General Questions',
    title: 'Plan a 3-day Kyoto itinerary',
    subtitle: 'Balanced pace with transit and food tips',
    prompt: 'Create a well-paced 3-day itinerary for Kyoto focusing on quieter morning visits, neighborhood walks, transit tips, and local dining recommendations.',
  },
  {
    id: 'prog-1',
    category: 'Programming',
    title: 'Design a TypeScript rate limiter',
    subtitle: 'Token bucket implementation with unit tests',
    prompt: 'Write a clean, framework-agnostic TypeScript token-bucket rate limiter class with sliding refill logic and include example usage.',
  },
  {
    id: 'prog-2',
    category: 'Programming',
    title: 'Explain React server vs client boundaries',
    subtitle: 'When state, effects, and bundles split',
    prompt: 'Explain how to decide where to place client boundaries in a modern React app, with concrete examples of passing serializable props and avoiding unnecessary client JavaScript.',
  },
  {
    id: 'write-1',
    category: 'Writing',
    title: 'Draft a clear product release note',
    subtitle: 'Turn technical changes into customer benefits',
    prompt: 'Help me write a concise, friendly product release note announcing faster search indexing, dark theme support, and keyboard shortcuts without sounding overly promotional.',
  },
  {
    id: 'write-2',
    category: 'Writing',
    title: 'Tighten an executive project update',
    subtitle: 'Structured summary with risks and next steps',
    prompt: 'Give me a reusable 4-section template for a weekly project status update that highlights progress, blockers, decisions needed, and next week priorities in under 200 words.',
  },
  {
    id: 'tech-1',
    category: 'Technology',
    title: 'How HTTP/3 and QUIC improve latency',
    subtitle: 'Connection setup and head-of-line blocking',
    prompt: 'Explain how HTTP/3 over QUIC differs from HTTP/2 over TCP, specifically addressing handshake latency, packet loss recovery, and connection migration on mobile networks.',
  },
  {
    id: 'tech-2',
    category: 'Technology',
    title: 'Local-first sync architecture trade-offs',
    subtitle: 'CRDTs, conflict resolution, and offline queues',
    prompt: 'Outline the main architectural trade-offs between last-write-wins, operational transformation, and CRDTs for an offline-capable web application.',
  },
  {
    id: 'edu-1',
    category: 'Education',
    title: 'Teach Bayes’ theorem intuitively',
    subtitle: 'Medical testing example without heavy notation',
    prompt: 'Explain Bayes’ theorem using a concrete everyday example and step-by-step numbers so someone new to probability can understand why base rates matter.',
  },
  {
    id: 'edu-2',
    category: 'Education',
    title: 'Build a 4-week SQL study roadmap',
    subtitle: 'From joins and aggregations to query plans',
    prompt: 'Design a practical 4-week study plan to go from basic SELECT queries to window functions, indexing strategies, and reading EXPLAIN output.',
  },
  {
    id: 'prob-1',
    category: 'Problem Solving',
    title: 'Debug a slow database dashboard',
    subtitle: 'Systematic bottleneck isolation checklist',
    prompt: 'Walk me through a systematic checklist for diagnosing why an analytics dashboard page suddenly takes 8 seconds to load, covering network, API, query, and frontend rendering.',
  },
  {
    id: 'prob-2',
    category: 'Problem Solving',
    title: 'Prioritize competing roadmap requests',
    subtitle: 'Decision framework for small teams',
    prompt: 'Suggest a practical scoring framework a 4-person product team can use to weigh customer requests, technical debt, and new features without overcomplicating planning.',
  },
];
