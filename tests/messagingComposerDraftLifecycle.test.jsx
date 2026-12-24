// @vitest-environment jsdom
// The field and its windows over the life of a draft: "replace my text" by a new field, the
// person who owns the drafts, a send that outlives its person, windows that belong to one
// chat, one request id per content, focus, failed sends and the answer target.
import React, { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => (options && Object.keys(options).length ? `${key}:${JSON.stringify(options)}` : key) }) }));
vi.mock('../src/notifications/realtime', () => ({ useRealtime: () => ({ subscribe: () => () => {}, onReconnect: () => () => {} }) }));

import { AuthContext } from '../src/auth/AuthContext';
import { AnnouncementDialog } from '../src/messaging/AnnouncementDialog';
import { Composer } from '../src/messaging/Composer';
import { readComposerDraft, resetComposerDrafts, updateComposerDraft } from '../src/messaging/composerDrafts';
import { MessagingProvider } from '../src/messaging/MessagingProvider';
import { PollDialog } from '../src/messaging/PollDialog';

function deferred() {
  let resolve; let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}
function makeApi(extra = {}) {
  return {
    listConversations: vi.fn().mockResolvedValue({ results: [] }),
    listMessages: vi.fn().mockResolvedValue({ results: [] }),
    getUnreadCount: vi.fn().mockResolvedValue({ unread_count: 0, by_conversation: {} }),
    createMessage: vi.fn().mockResolvedValue({ id: 100, conversation_id: 7 }),
    ...extra,
  };
}
function Wrap({ api, userId = 1, children }) {
  return <AuthContext.Provider value={{ user: { id: userId } }}><MessagingProvider api={api} active={false}>{children}</MessagingProvider></AuthContext.Provider>;
}
const field = () => screen.getByLabelText('MessagingComposer.MESSAGE');
const type = (text) => fireEvent.change(field(), { target: { value: text } });
const send = () => fireEvent.click(screen.getByLabelText('MessagingComposer.SEND'));
const flush = () => act(async () => {});

beforeEach(() => { resetComposerDrafts(); });
afterEach(cleanup);

describe('"replace my text" by a new field', () => {
  // The first consumer's page: a new `key` for an empty field and a new request in one click.
  function ReplacePage({ onHandled }) {
    const [api] = useState(() => makeApi());
    const [composerKey, setComposerKey] = useState(0);
    const [show, setShow] = useState(true);
    const [prefill, setPrefill] = useState(null);
    return (
      <Wrap api={api}>
        {show && <Composer key={composerKey} conversationId={7} composerPrefill={prefill} onComposerPrefillHandled={onHandled} />}
        <button type="button" onClick={() => { setComposerKey((key) => key + 1); setPrefill({ id: 2, conversationId: 7, text: 'replacement' }); }}>replace</button>
        <button type="button" onClick={() => setComposerKey((key) => key + 1)}>remount</button>
        <button type="button" onClick={() => setShow(false)}>hide</button>
        <button type="button" onClick={() => { setShow(true); setPrefill({ id: 3, conversationId: 7, text: 'later' }); }}>show</button>
      </Wrap>
    );
  }

  it('starts the draft from empty with the new text and reports it applied', async () => {
    const onHandled = vi.fn();
    render(<ReplacePage onHandled={onHandled} />);
    type('my own words');
    act(() => { updateComposerDraft(7, { replyTarget: { id: 'r1' }, files: [new File(['x'], 'a.txt')], error: { kind: 'send', message: 'x' }, failed: { requestId: 'q', body: 'my own words', fileCount: 1 } }); });
    fireEvent.click(screen.getByText('replace'));
    await waitFor(() => expect(field().value).toBe('replacement'));
    expect(onHandled).toHaveBeenLastCalledWith({ id: 2, applied: true });
    expect(readComposerDraft(7)).toMatchObject({ body: 'replacement', files: [], replyTarget: null, error: null, failed: null });
  });

  it('keeps the draft when the field is mounted anew without a new request', async () => {
    const onHandled = vi.fn();
    render(<ReplacePage onHandled={onHandled} />);
    type('keep me');
    fireEvent.click(screen.getByText('remount'));
    await flush();
    expect(field().value).toBe('keep me');
    expect(onHandled).not.toHaveBeenCalled();
  });

  it('reports applied false for a request that arrives with a later mount while the field holds text', async () => {
    const onHandled = vi.fn();
    render(<ReplacePage onHandled={onHandled} />);
    type('own text');
    fireEvent.click(screen.getByText('hide'));
    await flush();
    fireEvent.click(screen.getByText('show'));
    await flush();
    expect(onHandled).toHaveBeenCalledWith({ id: 3, applied: false });
    expect(field().value).toBe('own text');
  });

  it('does not count the double run of effects under StrictMode as a replacement', async () => {
    const onHandled = vi.fn();
    updateComposerDraft(7, { body: 'own text' });
    const api = makeApi();
    const Page = () => <StrictMode><Wrap api={api}><Composer conversationId={7} composerPrefill={{ id: 9, conversationId: 7, text: 'asked' }} onComposerPrefillHandled={onHandled} /></Wrap></StrictMode>;
    render(<Page />);
    await flush();
    expect(onHandled).toHaveBeenCalledTimes(1);
    expect(onHandled).toHaveBeenCalledWith({ id: 9, applied: false });
    expect(field().value).toBe('own text');
  });
});

describe('the person who owns the drafts', () => {
  it('is remembered for the page, also when no provider stayed mounted between sign-out and the next sign-in', async () => {
    const api = makeApi();
    const first = render(<Wrap api={api} userId={1}><Composer conversationId={7} /></Wrap>);
    type('private words');
    first.unmount();
    render(<Wrap api={api} userId={2}><Composer conversationId={7} /></Wrap>);
    await waitFor(() => expect(field().value).toBe(''));
  });

  it('is not written to by a send of the previous person that fails after the change', async () => {
    const answer = deferred();
    const api = makeApi({ createMessage: vi.fn(() => answer.promise) });
    const view = render(<Wrap api={api} userId={1}><Composer conversationId={7} /></Wrap>);
    type('secret');
    send();
    await waitFor(() => expect(api.createMessage).toHaveBeenCalled());
    view.rerender(<Wrap api={api} userId={2}><Composer conversationId={7} /></Wrap>);
    await waitFor(() => expect(field().value).toBe(''));
    await act(async () => { answer.reject(new Error('nope')); });
    expect(readComposerDraft(7)).toMatchObject({ body: '', error: null, failed: null, sending: false });
    expect(screen.queryByText('MessagingComposer.RETRY')).toBeNull();
  });

  it('keeps what the next person typed when the send of the previous person succeeds', async () => {
    const answer = deferred();
    const api = makeApi({ createMessage: vi.fn(() => answer.promise) });
    const view = render(<Wrap api={api} userId={1}><Composer conversationId={7} /></Wrap>);
    type('secret');
    send();
    await waitFor(() => expect(api.createMessage).toHaveBeenCalled());
    view.rerender(<Wrap api={api} userId={2}><Composer conversationId={7} /></Wrap>);
    await waitFor(() => expect(field().value).toBe(''));
    type('mine');
    await act(async () => { answer.resolve({ id: 5, conversation_id: 7 }); });
    expect(field().value).toBe('mine');
  });
});

describe('the windows of the plus belong to one chat', () => {
  const rows = [
    { name: 'poll', menu: 'MessagingComposer.MENU_POLL', input: /^MessagingPoll\.QUESTION/, cancel: 'MessagingPoll.CANCEL' },
    { name: 'announcement', menu: 'MessagingComposer.MENU_ANNOUNCEMENT', input: /^MessagingAnnouncement\.TITLE/, cancel: 'MessagingAnnouncement.CANCEL' },
  ];
  rows.forEach(({ name, menu, input, cancel }) => {
    it(`does not carry what was typed into the ${name} window of one chat into another`, async () => {
      const api = makeApi();
      const tree = (id) => <Wrap api={api}><Composer conversationId={id} allowAnnouncement /></Wrap>;
      const view = render(tree(7));
      fireEvent.click(screen.getByLabelText('MessagingComposer.ADD'));
      fireEvent.click(await screen.findByText(menu));
      fireEvent.change(await screen.findByLabelText(input), { target: { value: 'typed in chat 7' } });
      fireEvent.click(screen.getByText(cancel));
      await flush();
      view.rerender(tree(8));
      fireEvent.click(screen.getByLabelText('MessagingComposer.ADD'));
      fireEvent.click(await screen.findByText(menu));
      expect((await screen.findByLabelText(input)).value).toBe('');
    });
  });
});

describe('one request id per content', () => {
  it('keeps the id of an announcement that is sent again unchanged, and takes a new one when the content changed', async () => {
    const api = makeApi({ createMessage: vi.fn().mockRejectedValueOnce(new Error('lost')).mockRejectedValueOnce(new Error('lost')).mockResolvedValue({ id: 1, conversation_id: 7 }) });
    render(<Wrap api={api}><AnnouncementDialog open onClose={vi.fn()} conversationId={7} textRequired /></Wrap>);
    fireEvent.change(screen.getByLabelText(/^MessagingAnnouncement\.TITLE/), { target: { value: 'Title' } });
    fireEvent.change(screen.getByLabelText(/^MessagingAnnouncement\.BODY/), { target: { value: 'Text' } });
    fireEvent.click(screen.getByText('MessagingAnnouncement.SEND'));
    await waitFor(() => expect(api.createMessage).toHaveBeenCalledTimes(1));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByText('MessagingAnnouncement.SEND'));
    await waitFor(() => expect(api.createMessage).toHaveBeenCalledTimes(2));
    const [first, second] = api.createMessage.mock.calls.map(([, payload]) => payload.client_request_id);
    expect(second).toBe(first);
    await screen.findByRole('alert');
    fireEvent.change(screen.getByLabelText(/^MessagingAnnouncement\.BODY/), { target: { value: 'Other text' } });
    fireEvent.click(screen.getByText('MessagingAnnouncement.SEND'));
    await waitFor(() => expect(api.createMessage).toHaveBeenCalledTimes(3));
    expect(api.createMessage.mock.calls[2][1].client_request_id).not.toBe(first);
  });

  it('keeps the id of a poll that is sent again unchanged', async () => {
    const api = makeApi({ createPoll: vi.fn().mockRejectedValueOnce(new Error('lost')).mockResolvedValue({ id: 'p1', message_id: 'm1', conversation_id: 7 }) });
    render(<Wrap api={api}><PollDialog open onClose={vi.fn()} conversationId={7} /></Wrap>);
    fireEvent.change(screen.getByLabelText(/^MessagingPoll\.QUESTION/), { target: { value: 'Lunch?' } });
    fireEvent.change(screen.getByLabelText('MessagingPoll.OPTION:{"count":1}'), { target: { value: 'Pizza' } });
    fireEvent.change(screen.getByLabelText('MessagingPoll.OPTION:{"count":2}'), { target: { value: 'Soup' } });
    fireEvent.click(screen.getByText('MessagingPoll.SEND'));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByText('MessagingPoll.SEND'));
    await waitFor(() => expect(api.createPoll).toHaveBeenCalledTimes(2));
    const [first, second] = api.createPoll.mock.calls.map(([, payload]) => payload.client_request_id);
    expect(second).toBe(first);
  });
});

describe('the poll window', () => {
  it('adds an answer by a button with an icon and an accessible name, and removes one with focus on the answer before it', async () => {
    render(<Wrap api={makeApi()}><PollDialog open onClose={vi.fn()} conversationId={7} /></Wrap>);
    const add = screen.getByRole('button', { name: 'MessagingPoll.ADD_OPTION_LABEL' });
    expect(add.querySelector('svg')).toBeTruthy();
    fireEvent.click(add);
    fireEvent.click(screen.getByLabelText('MessagingPoll.REMOVE_OPTION:{"count":3}'));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('MessagingPoll.OPTION:{"count":2}')));
  });
});

describe('the field while sending and after a failure', () => {
  it('is read-only, not disabled, while a send is running', async () => {
    const answer = deferred();
    render(<Wrap api={makeApi({ createMessage: vi.fn(() => answer.promise) })}><Composer conversationId={7} /></Wrap>);
    type('hello');
    send();
    await waitFor(() => expect(field().readOnly).toBe(true));
    expect(field().disabled).toBe(false);
    await act(async () => { answer.resolve({ id: 1, conversation_id: 7 }); });
    await waitFor(() => expect(field().readOnly).toBe(false));
  });

  it('drops the error and the retry button of a failed send when the field is emptied', async () => {
    render(<Wrap api={makeApi({ createMessage: vi.fn().mockRejectedValue(new Error('offline')) })}><Composer conversationId={7} /></Wrap>);
    type('hello');
    send();
    await screen.findByText('MessagingComposer.RETRY');
    expect(screen.getByRole('alert')).toBeTruthy();
    type('');
    expect(screen.queryByText('MessagingComposer.RETRY')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lets a long file name without spaces shrink and break inside the chip', () => {
    render(<Wrap api={makeApi()}><Composer conversationId={7} /></Wrap>);
    const name = `${'x'.repeat(120)}.pdf`;
    fireEvent.change(screen.getByLabelText('MessagingComposer.ADD_ATTACHMENT'), { target: { files: [new File(['x'], name, { type: 'application/pdf' })] } });
    const label = screen.getByText(name);
    expect(getComputedStyle(label).minWidth).toBe('0px');
    expect(getComputedStyle(label.parentElement).maxWidth).toBe('100%');
  });
});

describe('the answer target of a chat', () => {
  const target = { id: 'm1', conversation_id: 7, body: 'quoted', sender: { id: 2, display_name: 'Ava' } };
  function Host({ onChange }) {
    const [api] = useState(() => makeApi());
    const [chat, setChat] = useState(7);
    const [replyTarget, setReplyTarget] = useState(target);
    return (
      <Wrap api={api}>
        <Composer conversationId={chat} replyTarget={replyTarget} onReplyTargetChange={(next) => { onChange?.(next); setReplyTarget(next); }} />
        <button type="button" onClick={() => setReplyTarget(null)}>host clears</button>
        <button type="button" onClick={() => { setChat(8); setReplyTarget(null); }}>to 8</button>
        <button type="button" onClick={() => { setChat(7); setReplyTarget(null); }}>to 7</button>
      </Wrap>
    );
  }

  it('is cleared with the host target within the same chat and not handed back to the host', async () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await screen.findByTestId('composer-reply');
    fireEvent.click(screen.getByText('host clears'));
    await flush();
    expect(screen.queryByTestId('composer-reply')).toBeNull();
    expect(readComposerDraft(7).replyTarget).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('comes back for its chat when the chat changes away and back', async () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await screen.findByTestId('composer-reply');
    fireEvent.click(screen.getByText('to 8'));
    await flush();
    expect(screen.queryByTestId('composer-reply')).toBeNull();
    fireEvent.click(screen.getByText('to 7'));
    await screen.findByTestId('composer-reply');
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
  });
});
