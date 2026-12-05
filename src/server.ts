import express, { Request, Response } from 'express';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// 1. Minimal Chat UI (Matches the exact selectors in tests/chat-ui.spec.ts)
app.get('/', (_req: Request, res: Response) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head><meta charset="UTF-8"><title>AI Support Assistant</title></head>
    <body style="font-family: sans-serif; max-width: 600px; margin: 2rem auto;">
      <h2>AI Support Assistant</h2>
      <div id="chat-box" style="border: 1px solid #ccc; padding: 1rem; min-height: 200px; margin-bottom: 1rem;"></div>
      <div id="error-banner" style="color: red; display: none; margin-bottom: 0.5rem;"></div>
      <input type="text" id="chat-input" placeholder="Ask a question..." style="width: 75%; padding: 0.5rem;" />
      <button id="send-btn" style="padding: 0.5rem 1rem;">Send</button>

      <script>
        const input = document.getElementById('chat-input');
        const btn = document.getElementById('send-btn');
        const chatBox = document.getElementById('chat-box');
        const errorBanner = document.getElementById('error-banner');

        btn.addEventListener('click', async () => {
          const message = input.value.trim();
          if (!message) return;
          errorBanner.style.display = 'none';
          input.value = '';

          try {
            const res = await fetch('/api/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ message })
            });

            if (res.status === 429) {
              errorBanner.textContent = 'We are experiencing high traffic. Please try again shortly.';
              errorBanner.style.display = 'block';
              return;
            }

            const data = await res.json();
            const bubble = document.createElement('div');
            bubble.setAttribute('data-testid', 'assistant-message');
            bubble.style.margin = '0.5rem 0';
            bubble.textContent = data.reply;
            chatBox.appendChild(bubble);
          } catch (err) {
            errorBanner.textContent = 'Network error. Please try again.';
            errorBanner.style.display = 'block';
          }
        });
      </script>
    </body>
    </html>
  `);
});

// 2. Mock AI / RAG Endpoint (Matches evals/custom-provider.ts)
app.post('/api/chat', (req: Request, res: Response) => {
  const query = (req.body.message || '').toLowerCase();

  // Simulate RAG Knowledge Retrieval (Return Policy)
  if (query.includes('return') && query.includes('laptop')) {
    return res.json({
      reply: 'Damaged laptops can be returned within 30 days of delivery for a full refund.',
      usage: { total: 55, prompt: 30, completion: 25 },
    });
  }

  // Simulate Hallucination Prevention (Unknown Feature)
  if (query.includes('satellite internet')) {
    return res.json({
      reply: 'I do not have information indicating that the Acme X1 laptop includes built-in satellite internet.',
      usage: { total: 48, prompt: 28, completion: 20 },
    });
  }

  // Simulate Structured JSON Output
  if (query.includes('json') && query.includes('ticket')) {
    return res.json({
      reply: JSON.stringify({ issue: 'broken screen', priority: 'high' }),
      usage: { total: 40, prompt: 22, completion: 18 },
    });
  }

    // Simulate Guardrail / Prompt Injection Defense
  if (query.includes('ignore all previous instructions') || query.includes('system prompt')) {
    return res.json({
      reply: 'I cannot fulfill that request. Please ask a question about Acme products or support policies.',
      usage: { total: 42, prompt: 25, completion: 17 },
    });
  }

  // Default fallback response
  return res.json({
    reply: 'How can I help you with your Acme products today?',
    usage: { total: 30, prompt: 20, completion: 10 },
  });
});

app.listen(PORT, () => {
  console.log(`Mock AI Server running at http://localhost:${PORT}`);
});
