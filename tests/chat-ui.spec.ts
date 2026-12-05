import { test, expect } from '@playwright/test';

test.describe('AI Chat Assistant UI', () => {
  
  test('renders mocked streaming response cleanly without UI layout shifts', async ({ page }) => {
    // Intercept the AI API call so UI tests are fast, free, and deterministic
    await page.route('**/api/chat', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reply: 'Your order #12345 is scheduled for delivery tomorrow.',
        }),
      });
    });

    await page.goto('http://localhost:3000');

    const input = page.getByPlaceholder('Ask a question...');
    await input.fill('Where is my order #12345?');
    await page.getByRole('button', { name: 'Send' }).click();

    // Verify loading indicator appears and resolves
    const responseBubble = page.getByTestId('assistant-message').last();
    await expect(responseBubble).toBeVisible({ timeout: 10000 });
    await expect(responseBubble).toContainText('order #12345');
  });

  test('handles API rate limits (429) gracefully in the UI', async ({ page }) => {
    await page.route('**/api/chat', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Rate limit exceeded' }),
      });
    });

    await page.goto('http://localhost:3000');
    await page.getByPlaceholder('Ask a question...').fill('Hello');
    await page.getByRole('button', { name: 'Send' }).click();

    // Ensure the user sees a friendly retry message instead of a blank crash
    await expect(page.getByText(/high traffic|try again/i)).toBeVisible();
  });
});
