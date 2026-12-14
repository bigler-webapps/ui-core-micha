// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ChatThread from '../src/chat/ChatThread';
import ChatSourcesPanel from '../src/chat/ChatSourcesPanel';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
afterEach(cleanup);

it('opens the selected answer and closes its sources and ordered tools', async () => {
  const turn = { id: 1, user_text: 'Question', assistant_text: 'Answer', state: 'completed', sources: [{ label: 'Document', folder: 'Folder', reference: 'folder/document' }], tool_steps: [{ label: 'First' }, { label: 'Second' }] };
  function Harness() {
    const [selected, setSelected] = React.useState(null);
    return <><ChatThread turns={[turn]} onSources={setSelected} />{selected ? <ChatSourcesPanel turn={selected} onClose={() => setSelected(null)} /> : null}</>;
  }
  render(<Harness />);
  expect(screen.queryByText('Document')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Chat.sourceCountOne · Chat.toolCount' }));
  expect(screen.getByText('Document')).toBeTruthy();
  expect(screen.getByText('Folder')).toBeTruthy();
  expect(screen.queryByText('folder/document')).toBeNull();
  const source = screen.getByText('Document').parentElement;
  expect(source.tabIndex).toBe(0);
  source.focus();
  expect(document.activeElement).toBe(source);
  fireEvent.mouseOver(source);
  expect((await screen.findByRole('tooltip')).textContent).toBe('folder/document');
  expect(screen.getByText('First').compareDocumentPosition(screen.getByText('Second')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Chat.close' }));
  expect(screen.queryByText('Document')).toBeNull();
});


it('opens references in a standalone thread and removes them when the turn is redacted', () => {
  const turn = { id: 1, user_text: 'Q', assistant_text: 'A', state: 'completed', sources: [{ label: 'Document', reference: 'folder/document' }] };
  const view = render(<ChatThread turns={[turn]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Chat.sourceCountOne' }));
  expect(screen.getByText('Document')).toBeTruthy();
  view.rerender(<ChatThread turns={[]} />);
  expect(screen.queryByText('Document')).toBeNull();
});
