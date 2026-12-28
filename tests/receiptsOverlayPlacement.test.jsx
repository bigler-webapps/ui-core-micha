// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }) }));
vi.mock('../src/receipts/ReceiptReviewDialog', () => ({ default: () => null }));
import { ReceiptCaptureCard } from '../src/receipts/ReceiptCaptureCard';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('anchors the reading and review overlays to the displayed image', async () => {
  let resolveRead;
  const api = {
    getConsent: vi.fn().mockResolvedValue({ granted: true }),
    readReceipts: vi.fn(() => new Promise((resolve) => { resolveRead = resolve; })),
  };
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn() });
  const boxes = [{ x: 0.1, y: 0.2, w: 0.7, h: 0.6 }, { x: 0.2, y: 0.3, w: 0.4, h: 0.1 }, { x: 0.3, y: 0.5, w: 0.5, h: 0.1 }];
  render(<ReceiptCaptureCard api={api} />);
  await screen.findByRole('button', { name: 'Receipts.CAMERA' });
  fireEvent.change(document.querySelector('input[type=file][accept*="application/pdf"]'), { target: { files: [new File(['x'], 'photo.png', { type: 'image/png' })] } });
  await screen.findByAltText('photo.png');
  await waitFor(() => expect(api.readReceipts).toHaveBeenCalled());

  const checkWrapper = (expectedBoxes) => {
    const image = screen.getByAltText('photo.png');
    const wrapper = image.parentElement;
    const style = getComputedStyle(wrapper);
    expect(style.position).toBe('relative');
    // A flex item: jsdom 31 computes `inline-block` to `block` here, as browsers do.
    expect(style.display).toBe('block');
    expect(style.maxWidth).toBe('100%');
    expect(style.alignSelf).toBe('flex-start');
    expect(image.style.maxWidth).toBe('100%');
    expect(image.style.maxHeight).toBe('360px');
    const frames = [...wrapper.children].filter((child) => child !== image);
    expect(frames).toHaveLength(expectedBoxes.length);
    frames.forEach((frame, index) => {
      const box = expectedBoxes[index];
      const frameStyle = getComputedStyle(frame);
      expect(frameStyle.position).toBe('absolute');
      expect(frameStyle.left).toBe(`${box.x * 100}%`);
      expect(frameStyle.top).toBe(`${box.y * 100}%`);
      expect(frameStyle.width).toBe(`${box.w * 100}%`);
      expect(frameStyle.height).toBe(`${box.h * 100}%`);
    });
  };
  checkWrapper([]);
  await act(async () => resolveRead([{ box: boxes[0], items: boxes.slice(1).map((box) => ({ box })) }]));
  checkWrapper(boxes);
  vi.unstubAllGlobals();
});
