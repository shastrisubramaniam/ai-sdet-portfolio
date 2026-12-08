import { test, expect } from '@playwright/test';

test.describe('AI Streaming UI (SSE Token Handling)', () => {
  test('reassembles chunked SSE tokens cleanly without raw data prefixes', async ({ page }) => {
    const sseBody = [
      'data: {"token": "Your "}\n\n',
      'data: {"token": "refund "}\n\n',
      'data: {"token": "is approved."}\n\n',
      'data: [DONE]\n\n',
    ].join('');

    await page.route('**/api/chat/stream', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseBody,
      });
    });

    await page.goto('http://localhost:3000');

    await page.getByPlaceholder('Ask a question...').fill('Check refund status');
    const streamBtn = page.getByRole('button', { name: 'Stream' });
    await streamBtn.click();

    const streamBubble = page.getByTestId('streaming-message').last();
    await expect(streamBubble).toBeVisible();
    await expect(streamBubble).toHaveText('Your refund is approved.');
    await expect(streamBtn).toBeEnabled();
  });

  test('displays error banner when SSE stream cuts off prematurely without [DONE]', async ({ page }) => {
    // Simulate a dropped network stream missing the final "data: [DONE]\n\n" terminator
    const truncatedSseBody = [
      'data: {"token": "Your "}\n\n',
      'data: {"token": "refund "}\n\n',
    ].join('');

    await page.route('**/api/chat/stream', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: truncatedSseBody,
      });
    });

    await page.goto('http://localhost:3000');

    await page.getByPlaceholder('Ask a question...').fill('Check refund status');
    await page.getByRole('button', { name: 'Stream' }).click();

    // Partial tokens render, and UI alerts the user that the stream was cut off
    await expect(page.getByTestId('streaming-message').last()).toHaveText('Your refund ');
    await expect(page.getByText('Stream interrupted before completion.')).toBeVisible();
  });
});
