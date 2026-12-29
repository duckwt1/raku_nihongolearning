import { expect, it, vi } from 'vitest';
import { BUILTIN_CONVERSATION_SCENARIOS } from '@raku/core';
import worker from './index.js';

vi.mock('./auth.js', () => ({
  extractBearerToken: () => 'test',
  verifyFirebaseIdToken: async () => ({ uid: 'test' })
}));

const generate = vi.hoisted(() => vi.fn());
vi.mock('./aiProvider.js', () => ({
  resolveAiProvider: (env: { AI_PROVIDER?: string }) => ({
    name: env.AI_PROVIDER === 'gemini' ? 'Google Gemini' : 'Groq',
    generateText: generate
  })
}));

function reply(provider?: string) {
  const req = new Request('https://local/api/ai/conversation/reply', {
    method: 'POST', body: JSON.stringify({
      scenario: BUILTIN_CONVERSATION_SCENARIOS[0], userMessage: '一人です。'
    })
  });
  return worker.fetch(req, { AI_PROVIDER: provider, GEMINI_API_KEY: 'test' }, {} as ExecutionContext);
}

it('retries a rate-limited automatic provider once and respects an explicit selection', async () => {
  const error = Error('API error [429]: private provider details');
  generate.mockRejectedValueOnce(error).mockResolvedValueOnce(JSON.stringify({
    replyJp: 'こちらへどうぞ。', replyVi: 'Mời bạn đi lối này.',
    coach: { status: 'great', noteVi: 'Đúng.', issues: [] }
  }));
  expect((await reply()).status).toBe(200);
  expect(generate).toHaveBeenCalledTimes(2);
  generate.mockRejectedValueOnce(error);
  const res = await reply('groq');
  expect(res.status).toBe(429);
  expect(await res.text()).not.toContain('private provider details');
  expect(generate).toHaveBeenCalledTimes(3);
});
