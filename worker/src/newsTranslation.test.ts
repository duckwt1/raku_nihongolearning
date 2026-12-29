import { describe, expect, it, vi } from 'vitest';
import worker from './index.js';

const generateText = vi.hoisted(() => vi.fn());
vi.mock('./auth.js', () => ({
  extractBearerToken: () => 'test-token',
  verifyFirebaseIdToken: async () => ({ uid: 'test' })
}));
vi.mock('./aiProvider.js', () => ({ resolveAiProvider: () => ({ generateText }) }));

function translate(text: string) {
  return worker.fetch(new Request('https://local/api/news/translate', {
    method: 'POST', body: JSON.stringify({ text })
  }), {}, {} as ExecutionContext);
}

describe('authenticated sentence translation', () => {
  it('rejects empty or oversized sentences before contacting the provider', async () => {
    expect((await translate(' ')).status).toBe(400);
    expect((await translate('日'.repeat(1201))).status).toBe(400);
    expect(generateText).not.toHaveBeenCalled();
  });
  it('sends only the selected sentence and returns a private Vietnamese translation', async () => {
    generateText.mockResolvedValueOnce(JSON.stringify({translation: 'Hôm nay trời mưa.'}));
    const response = await translate('今日は雨です。');
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.json()).toEqual({translation:'Hôm nay trời mưa.'});
    expect(JSON.parse(generateText.mock.calls[0]![0].userPrompt)).toEqual({sentence:'今日は雨です。'});
  });
  it('rejects malformed model replies', async () => {
    generateText.mockResolvedValueOnce('{}');
    expect((await translate('雨。')).status).toBe(502);
  });
});
