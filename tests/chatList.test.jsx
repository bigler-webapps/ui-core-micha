// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('@mui/icons-material', () => ({ MoreVert: () => null }));

import ChatList from '../src/chat/ChatList';

afterEach(cleanup);

const chats = [{ id: 1, title: 'Budget' }, { id: 2, title: 'Ideas' }];
const archivedChats = [{ id: 3, title: 'Old notes', archived_at: '2026-10-01T00:00:00Z' }];

function setup(props = {}) {
  const handlers = { onSelect: vi.fn(), onNew: vi.fn(), onRename: vi.fn(), onArchive: vi.fn(), onRestore: vi.fn(), onDelete: vi.fn() };
  render(<ChatList chats={chats} archivedChats={archivedChats} {...handlers} {...props} />);
  return handlers;
}
const rowMenu = (index) => fireEvent.click(screen.getAllByRole('button', { name: 'Chat.actions' })[index]);

describe('ChatList', () => {
  it('groups local dates across midnight and the seven-day boundary', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 2, 31, 0, 1));
      setup({ chats: [0, 1, 7, 8].map((days) => ({
        id: days, title: String(days), updated_at: new Date(2026, 2, 31 - days, days ? 23 : 0, days ? 59 : 0).toISOString(),
      })) });
      ['today', 'yesterday', 'previous7Days', 'older'].forEach((key, index) => {
        expect(screen.getByText('Chat.' + key).nextElementSibling.textContent).toBe(String([0, 1, 7, 8][index]));
      });
    } finally { vi.useRealTimers(); }
  });

  it.each([['Escape', 'Changed'], ['Enter', '  ']])('keeps the title on %s with %s', (key, value) => {
    const { onRename } = setup();
    rowMenu(0);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Chat.rename' }));
    const input = screen.getByRole('textbox', { name: 'Chat.renameLabel' });
    fireEvent.change(input, { target: { value } });
    fireEvent.keyDown(input, { key });
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByText('Budget')).toBeTruthy();
  });
  it('selects and creates chats', () => {
    const { onSelect, onNew } = setup();
    fireEvent.click(screen.getByText('Ideas'));
    expect(onSelect).toHaveBeenCalledWith(chats[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Chat.newChat' }));
    expect(onNew).toHaveBeenCalled();
  });

  it('returns focus after dismissing the menu and saving or cancelling a rename', async () => {
    setup({ onHide: vi.fn() });
    const newChat = screen.getByRole('button', { name: 'Chat.newChat' });
    expect(newChat.querySelector('svg')).toBeTruthy();
    expect(getComputedStyle(newChat).justifyContent).toBe('flex-start');
    const action = screen.getAllByRole('button', { name: 'Chat.actions' })[0];
    fireEvent.click(action);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await waitFor(() => expect(document.activeElement).toBe(action));
    for (const key of ['Enter', 'Escape']) {
      fireEvent.click(screen.getAllByRole('button', { name: 'Chat.actions' })[0]);
      fireEvent.click(screen.getByRole('menuitem', { name: 'Chat.rename' }));
      const field = screen.getByRole('textbox', { name: 'Chat.renameLabel' });
      fireEvent.change(field, { target: { value: 'Revised' } });
      fireEvent.keyDown(field, { key });
      expect(document.activeElement.textContent).toBe('Budget');
    }
  });

  it('renames inline with Enter', () => {
    const { onRename } = setup();
    rowMenu(0);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Chat.rename' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Chat.renameLabel' }), { target: { value: ' Budget 2027 ' } });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Chat.renameLabel' }), { key: 'Enter' });
    expect(onRename).toHaveBeenCalledWith(chats[0], 'Budget 2027');
  });

  it('archives from the row menu', () => {
    const { onArchive } = setup();
    rowMenu(1);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Chat.archive' }));
    expect(onArchive).toHaveBeenCalledWith(chats[1]);
  });

  it('asks for confirmation before deleting and does nothing on cancel', () => {
    const { onDelete } = setup();
    rowMenu(0);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Chat.delete' }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByText('Chat.deleteConfirm')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Chat.cancel' }));
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('deletes after the confirmation', () => {
    const { onDelete } = setup();
    rowMenu(0);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Chat.delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chat.delete' }));
    expect(onDelete).toHaveBeenCalledWith(chats[0]);
  });

  it('hides archived chats behind the Archived entry with its count and restores from there', () => {
    const { onRestore } = setup();
    expect(screen.queryByText('Old notes')).toBeNull();
    const toggle = screen.getByRole('button', { name: /Chat.archived/ });
    expect(toggle.textContent).toContain('1');
    fireEvent.click(toggle);
    expect(screen.getByText('Old notes')).toBeTruthy();
    rowMenu(0);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Chat.restore' }));
    expect(onRestore).toHaveBeenCalledWith(archivedChats[0]);
  });

  it('offers more chats by cursor', () => {
    const onLoadMore = vi.fn();
    setup({ hasMore: true, onLoadMore });
    fireEvent.click(screen.getByRole('button', { name: 'Chat.loadMore' }));
    expect(onLoadMore).toHaveBeenCalled();
  });
});
