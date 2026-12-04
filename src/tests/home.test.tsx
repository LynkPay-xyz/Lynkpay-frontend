// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import Home from '@/app/page';

test('shows the LynkPay product headline', () => {
  render(<Home />);
  expect(screen.getByRole('heading', { name: "Send money to anyone. They don't need a wallet." })).toBeTruthy();
});
