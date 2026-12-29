/* Serverless proxy to the Messages API.

   The browser never holds the key unless the user chose to paste one. Priority:
   the ANTHROPIC_API_KEY env var on the deployment, else an x-user-key header
   from the client's own settings. If neither is present we return 501 and the
   client falls back to its offline opponent. */

const ALLOWED_MODELS = new Set(['claude-opus-5', 'claude-sonnet-5', 'claude-haiku-4-5']);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }

  const key = process.env.ANTHROPIC_API_KEY || req.headers['x-user-key'];
  if (!key) {
    res.status(501).json({ error: 'No API key configured. Set ANTHROPIC_API_KEY or add one in settings.' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { res.status(400).json({ error: 'bad json' }); return; }
  }
  if (!body?.messages?.length) {
    res.status(400).json({ error: 'messages required' });
    return;
  }

  // Only forward the shape this app uses, and cap the cost of any single call.
  const model = ALLOWED_MODELS.has(body.model) ? body.model : 'claude-opus-5';
  const payload = {
    model,
    max_tokens: Math.min(body.max_tokens || 1600, 4000),
    messages: body.messages,
    thinking: { type: 'adaptive' },
    output_config: { effort: body.output_config?.effort === 'low' ? 'low' : 'medium' }
  };

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(payload)
    });

    const data = await r.json();

    if (!r.ok) {
      res.status(r.status).json({ error: data?.error?.message || 'upstream error' });
      return;
    }

    // A safety refusal comes back as a normal 200, so check before returning.
    if (data.stop_reason === 'refusal') {
      res.status(200).json({
        content: [{
          type: 'text',
          text: 'The model declined to generate a rebuttal on this motion. Falling back to the offline opponent.'
        }],
        refused: true
      });
      return;
    }

    res.status(200).json({ content: data.content, usage: data.usage, model: data.model });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
}
