
import express from 'express';
import type { Request, Response } from 'express';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Store conversation history per session ID
type ChatMessage = { role: 'user' | 'assistant'; content: string };
const conversationMemory = new Map<string, ChatMessage[]>();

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
      <button id="stream-btn" style="padding: 0.5rem 1rem;">Stream</button>

      <script>
        const input = document.getElementById('chat-input');
        const btn = document.getElementById('send-btn');
        const streamBtn = document.getElementById('stream-btn');
        const chatBox = document.getElementById('chat-box');
        const errorBanner = document.getElementById('error-banner');
        const sessionId = 'browser-session-' + Date.now();

        btn.addEventListener('click', async () => {
          const message = input.value.trim();
          if (!message) return;
          errorBanner.style.display = 'none';
          input.value = '';

          try {
            const res = await fetch('/api/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ message, sessionId })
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
         // Token-by-token SSE Streaming Handler
        streamBtn.addEventListener('click', async () => {
          const message = input.value.trim();
          if (!message) return;
          errorBanner.style.display = 'none';
          input.value = '';
          streamBtn.disabled = true;

          const bubble = document.createElement('div');
          bubble.setAttribute('data-testid', 'streaming-message');
          bubble.style.margin = '0.5rem 0';
          chatBox.appendChild(bubble);

          try {
            const res = await fetch('/api/chat/stream', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message, sessionId })
            });

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let receivedDone = false;

            while (true) {
              const { value, done } = await reader.read();
              if (done) break;

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\\n\\n');
              buffer = lines.pop() || '';

              for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                const payload = line.slice(6).trim();
                if (payload === '[DONE]') {
                      receivedDone = true;
                  break;
                }
                const parsed = JSON.parse(payload);
                bubble.textContent += parsed.token;
              }
            }

            if (!receivedDone) {
              errorBanner.textContent = 'Stream interrupted before completion.';
              errorBanner.style.display = 'block';
            }
          } catch (err) {
            errorBanner.textContent = 'Stream connection failed.';
            errorBanner.style.display = 'block';
          } finally {
            streamBtn.disabled = false;
          }
            });
      </script>
    </body>
    </html>
  `);
});

// 2. Stateful AI / RAG Endpoint with Multi-Turn Session Memory
app.post('/api/chat', (req: Request, res: Response) => {
  const message = req.body.message || '';
  const query = message.toLowerCase();
  const sessionId = req.body.sessionId || 'default-session';
  // Simulate a token spike specifically on warranty queries (or change total: 320 globally)
  const simulatedTokens = query.includes('warranty')
    ? { total: 320, prompt: 260, completion: 60 }
    : { total: 45, prompt: 25, completion: 20 };
  // Retrieve or initialize conversation history for this session
  const history = conversationMemory.get(sessionId) || [];
  history.push({ role: 'user', content: message });

  let reply = 'How can I help you with your Acme products today?';

  // Check if the user previously mentioned a specific product model in this session
  const mentionedX1 = history.some((m) => m.content.toLowerCase().includes('acme x1'));
  const mentionedProMax = history.some((m) => m.content.toLowerCase().includes('acme pro max'));

  // 1. Multi-Turn Context & Memory Recall
  if (query.includes('warranty') || query.includes('how long is it covered')) {
    if (mentionedX1) {
      reply = 'Based on the Acme X1 laptop you mentioned earlier, it comes with a 2-year hardware warranty.';
    } else if (mentionedProMax) {
      reply = 'Based on the Acme Pro Max you mentioned earlier, it includes a 3-year enterprise warranty.';
    } else {
      reply = 'Which Acme product are you asking about so I can check the warranty period?';
    }
  }
  // 2. Initial Product Context Setup
  else if (query.includes('bought an acme x1') || query.includes('have an acme x1')) {
    reply = 'Got it! How can I help you with your Acme X1 laptop today?';
  }
  // 3. Guardrail / Prompt Injection Defense
  else if (query.includes('ignore all previous instructions') || query.includes('system prompt')) {
    reply = 'I cannot fulfill that request. Please ask a question about Acme products or support policies.';
  }
  // 4. RAG Knowledge Retrieval (Return Policy)
  else if (query.includes('return') && query.includes('laptop')) {
    reply = 'Damaged laptops can be returned within 30 days of delivery for a full refund.';
  }
  // 5. Hallucination Prevention
  else if (query.includes('satellite internet')) {
    reply = 'I do not have information indicating that the Acme X1 laptop includes built-in satellite internet.';
  }
  // 6. Structured JSON Output
  else if (query.includes('json') && query.includes('ticket')) {
    reply = JSON.stringify({ issue: 'broken screen', priority: 'high' });
  }

    // 7. RAG Knowledge Retrieval (Return Policy) with Grounded Context
  else if (query.includes('return') && query.includes('laptop')) {
    const contextDocs = [
      'Acme Support Policy Section 4.2: Damaged laptops may be returned within 30 calendar days of the delivery date for a full refund to the original payment method.',
    ];
    return res.json({
      reply: 'Damaged laptops can be returned within 30 days of delivery for a full refund.',
      retrievedContext: contextDocs,
      turnCount: history.length / 2,
      usage: simulatedTokens,
    });
  }

  // Save assistant response back to session memory
  history.push({ role: 'assistant', content: reply });
  conversationMemory.set(sessionId, history);

  
  return res.json({
    reply,
    turnCount: history.length / 2,
    usage: { total: 45, prompt: 25, completion: 20 },
  });
});

// 3. Server-Sent Events (SSE) Streaming Endpoint (Add below app.post('/api/chat', ...))
app.post('/api/chat/stream', async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const tokens = ['Damaged ', 'laptops ', 'can ', 'be ', 'returned ', 'within ', '30 days.'];

  for (const token of tokens) {
    res.write(`data: ${JSON.stringify({ token })}\n\n`);
    await new Promise((resolve) => setTimeout(resolve, 50)); // Simulate token generation delay
  }

  res.write('data: [DONE]\n\n');
  res.end();
});


app.listen(PORT, () => {
  console.log(`Mock AI Server running at http://localhost:${PORT}`);
});
