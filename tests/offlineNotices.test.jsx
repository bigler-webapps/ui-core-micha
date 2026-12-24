// @vitest-environment jsdom
// F09, F10, F12 and F13: the network state, the notices, their texts and the check for the tests of an app.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import React from 'react';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import IconButton from '@mui/material/IconButton';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';

import { attachServer, deferred, installBrowserFakes, networkError, removeBrowserFakes, reply, setOnline } from './offlineTestKit';
import * as queueStore from '../src/offline/data/queueStore';
import { offlineTranslations } from '../src/i18n/offlineTranslations';
import { checkOfflineSetup } from '../src/testing/checkOfflineSetup';

// The offline modules read the browser's storage when they load: the fakes come first and stay for this file.
installBrowserFakes();
const offline = await import('../src/entries/offline');
const { default: apiClient } = await import('../src/auth/apiClient');
const {
  NETWORK_GAP_MS, NeedsNetwork, OfflineBar, OfflineButton, OfflineNeedCard, OfflineNotice, OfflineReconnectNotice, OfflineWindow,
  isNetworkUp, reportNetworkFailure, reportNetworkSuccess, startNetworkWatch, useContentAge, useOnline, useWaitingCount,
} = offline;

const server = attachServer({ apiClient });
const theme = createTheme();
const LANGUAGES = ['de', 'en', 'fr', 'sw'];
const SAVED = new Date(2026, 2, 5, 14, 3);
const timeIn = (language, date = SAVED) => new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(date);
const I18N = {};
const answered = (answer) => reply(200, { answer, repeated: false });

function renderUi(ui, language = 'en') {
  return render(<I18nextProvider i18n={I18N[language]}><ThemeProvider theme={theme}>{ui}</ThemeProvider></I18nextProvider>);
}
function setViewport(width) {
  const inside = (query) => {
    const max = /max-width:\s*([\d.]+)px/.exec(query);
    const min = /min-width:\s*([\d.]+)px/.exec(query);
    return (!max || width <= Number(max[1])) && (!min || width >= Number(min[1]));
  };
  window.innerWidth = width;
  window.matchMedia = (query) => ({ matches: inside(query), media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false });
}
async function queueActions(count) {
  for (let n = 1; n <= count; n += 1) await offline.enqueueAction({ thing: `t:${n}`, url: `/api/t/${n}/` });
}
const goOnline = () => act(() => { setOnline(true); window.dispatchEvent(new Event('online')); });
const barButton = () => screen.getByRole('button');
// The gap of the network notice runs on timers; everything else in this file uses real ones.
function gapTimers() {
  vi.useRealTimers();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(SAVED);
}

beforeAll(async () => {
  for (const language of LANGUAGES) {
    I18N[language] = i18next.createInstance();
    await I18N[language].init({
      lng: language,
      fallbackLng: language,
      resources: { [language]: { translation: Object.fromEntries(Object.entries(offlineTranslations).map(([key, value]) => [key, value[language]])) } },
      interpolation: { escapeValue: false },
    });
  }
});
afterAll(() => removeBrowserFakes());
beforeEach(async () => {
  setOnline(true);
  setViewport(1280);
  document.cookie = 'csrftoken=test-token; path=/';
  window.history.replaceState(null, '', '/login');
  await offline.removeOfflineData();
  await offline.setOfflineAccount('u1');
  server.requests.length = 0;
  server.ignoreAbort = false;
  server.handler = () => answered('applied');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(SAVED);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('F09 the network', () => {
  const Probe = ({ seen }) => { seen.push(useOnline()); return null; };

  it('follows what the device reports while nothing watches', () => {
    setOnline(false);
    expect(isNetworkUp()).toBe(false);
    setOnline(true);
    expect(isNetworkUp()).toBe(true);
  });

  it('does not flicker with a short gap, turns to no network when the gap lasts, and ends at once with an answer', () => {
    gapTimers();
    expect(NETWORK_GAP_MS).toBeGreaterThan(0);
    expect(NETWORK_GAP_MS).toBeLessThanOrEqual(10_000);
    const seen = [];
    render(<Probe seen={seen} />);
    act(() => { reportNetworkFailure(); });
    act(() => { vi.advanceTimersByTime(NETWORK_GAP_MS - 1); });
    act(() => { reportNetworkSuccess(); });
    act(() => { vi.advanceTimersByTime(NETWORK_GAP_MS * 3); });
    expect(seen.every(Boolean)).toBe(true);

    act(() => { reportNetworkFailure(); });
    act(() => { vi.advanceTimersByTime(NETWORK_GAP_MS - 1); });
    expect(seen.at(-1)).toBe(true);
    act(() => { vi.advanceTimersByTime(1); });
    expect(seen.at(-1)).toBe(false);
    act(() => { reportNetworkSuccess(); });
    expect(seen.at(-1)).toBe(true);
  });

  it('counts a missing answer, not only what the device reports, and ends with any answer of the server', async () => {
    gapTimers();
    setOnline(true);
    const seen = [];
    render(<Probe seen={seen} />);
    server.handler = (request) => { throw networkError(request.config); };
    await act(async () => { await apiClient.get('/api/x/').catch(() => {}); });
    act(() => { vi.advanceTimersByTime(NETWORK_GAP_MS); });
    expect(seen.at(-1)).toBe(false);
    server.handler = () => reply(500, { detail: 'error' });
    await act(async () => { await apiClient.get('/api/x/').catch(() => {}); });
    expect(seen.at(-1)).toBe(true);
  });

  const interceptorCount = () => apiClient.interceptors.response.handlers.filter(Boolean).length;

  it('is told by the browser events, and stops watching when nothing needs it', () => {
    gapTimers();
    const before = interceptorCount();
    const stop = startNetworkWatch();
    expect(interceptorCount()).toBe(before + 1);
    setOnline(false);
    window.dispatchEvent(new Event('offline'));
    expect(isNetworkUp()).toBe(true);
    vi.advanceTimersByTime(NETWORK_GAP_MS);
    expect(isNetworkUp()).toBe(false);
    setOnline(true);
    window.dispatchEvent(new Event('online'));
    expect(isNetworkUp()).toBe(true);
    stop();
    expect(interceptorCount()).toBe(before);
  });

  // Without watchers `isNetworkUp` reads the device, so a leak is only seen by a watch that starts after the stop.
  it('leaves no browser listener behind when the watch stops', () => {
    gapTimers();
    setOnline(true);
    startNetworkWatch()();
    window.dispatchEvent(new Event('offline'));
    const again = startNetworkWatch();
    vi.advanceTimersByTime(NETWORK_GAP_MS * 2);
    expect(isNetworkUp()).toBe(true);
    again();
  });

  it('leaves no gap timer behind when the watch stops', () => {
    gapTimers();
    setOnline(true);
    const stop = startNetworkWatch();
    window.dispatchEvent(new Event('offline'));
    stop();
    const again = startNetworkWatch();
    vi.advanceTimersByTime(NETWORK_GAP_MS * 2);
    expect(isNetworkUp()).toBe(true);
    again();
  });

  it('does not count a canceled request as a missing answer', async () => {
    gapTimers();
    setOnline(true);
    const stop = startNetworkWatch();
    server.handler = () => new Promise(() => {});
    const controller = new AbortController();
    const request = apiClient.get('/api/x/', { signal: controller.signal }).catch((error) => error);
    await act(async () => { await Promise.resolve(); });
    controller.abort();
    expect((await request).code).toBe('ERR_CANCELED');
    vi.advanceTimersByTime(NETWORK_GAP_MS * 2);
    expect(isNetworkUp()).toBe(true);
    stop();
  });

  it('tells each part of a page how many actions wait, following the queue and a removal', async () => {
    setOnline(false);
    const { result } = renderHook(() => useWaitingCount());
    expect(result.current).toBe(0);
    await queueActions(2);
    await waitFor(() => expect(result.current).toBe(2));
    await offline.removeOfflineData();
    await waitFor(() => expect(result.current).toBe(0));
  });

  it('tells each part of a page how old its content is: all of it, or the oldest of the pieces it shows', async () => {
    const all = renderHook(() => useContentAge());
    expect(all.result.current).toEqual({ savedAt: null, ageMs: null });
    await offline.saveContent('plan', 1);
    vi.setSystemTime(SAVED.getTime() + 60_000);
    await offline.saveContent('news', 2);
    await waitFor(() => expect(all.result.current.savedAt).toBe(SAVED.getTime()));
    const news = renderHook(() => useContentAge('news'));
    await waitFor(() => expect(news.result.current.savedAt).toBe(SAVED.getTime() + 60_000));
    const both = renderHook(() => useContentAge(['news', 'plan']));
    await waitFor(() => expect(both.result.current.savedAt).toBe(SAVED.getTime()));
    expect(both.result.current.ageMs).toBe(60_000);
    const none = renderHook(() => useContentAge('missing'));
    await waitFor(() => expect(none.result.current).toEqual({ savedAt: null, ageMs: null }));
  });
});

describe('F10 the bar', () => {
  const saveAndQueue = async (waiting) => { await offline.saveContent('plan', 1); setOnline(false); await queueActions(waiting); };

  it('stays out of the way with a network, keeps a live region, and shows itself when the gap has lasted', () => {
    gapTimers();
    renderUi(<OfflineBar onOpen={() => {}} />);
    const region = screen.getByRole('status');
    expect(region.textContent).toBe('');
    expect(screen.queryByRole('button')).toBeNull();
    act(() => { setOnline(false); window.dispatchEvent(new Event('offline')); });
    expect(screen.queryByRole('button')).toBeNull();
    act(() => { vi.advanceTimersByTime(NETWORK_GAP_MS); });
    expect(region.textContent).toBe('Offline');
    expect(barButton()).toBeTruthy();
  });

  it('says without a network and from when the content is, and how many actions wait, in the word of the app', async () => {
    await saveAndQueue(2);
    renderUi(<OfflineBar onOpen={() => {}} actionWord={{ one: 'tick', other: 'ticks' }} />);
    await waitFor(() => expect(barButton().textContent).toContain('2 ticks waiting'));
    expect(barButton().textContent).toContain(`Offline, as of ${timeIn('en')}`);
    expect(screen.getByRole('button', { name: /Offline, as of/ }).getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('says it in the singular for one action', async () => {
    await saveAndQueue(1);
    renderUi(<OfflineBar onOpen={() => {}} actionWord={{ one: 'tick', other: 'ticks' }} />);
    await waitFor(() => expect(barButton().textContent).toContain('1 tick waiting'));
    expect(barButton().textContent).not.toContain('1 ticks');
  });

  it('shows only without a network and the saved time alone when no action waits', async () => {
    setOnline(false);
    await offline.saveContent('plan', 1);
    renderUi(<OfflineBar onOpen={() => {}} />);
    await waitFor(() => expect(barButton().textContent).toContain(`Offline, as of ${timeIn('en')}`));
    expect(barButton().textContent).not.toMatch(/waiting/);
  });

  it('is "Ohne Netz, Stand von 14:03" and "2 Häkchen warten" in German, with the word of the app', async () => {
    await saveAndQueue(2);
    renderUi(<OfflineBar onOpen={() => {}} actionWord="Häkchen" />, 'de');
    await waitFor(() => expect(barButton().textContent).toContain('2 Häkchen warten'));
    expect(barButton().textContent).toContain(`Ohne Netz, Stand von ${timeIn('de')}`);
  });

  it('keeps to "Offline · 2 ticks waiting" without the time at 375 px, and has the time again at 1280 px', async () => {
    await saveAndQueue(2);
    setViewport(375);
    const narrow = renderUi(<OfflineBar onOpen={() => {}} actionWord="ticks" />);
    await waitFor(() => expect(barButton().textContent).toContain('2 ticks waiting'));
    expect(barButton().textContent).toBe('Offline·2 ticks waiting');
    expect(barButton().textContent).not.toContain('as of');
    narrow.unmount();
    setViewport(1280);
    renderUi(<OfflineBar onOpen={() => {}} actionWord="ticks" />);
    await waitFor(() => expect(barButton().textContent).toContain('2 ticks waiting'));
    expect(barButton().textContent).toContain('as of');
  });

  it('still shows the time at 375 px when no action waits', async () => {
    setOnline(false);
    await offline.saveContent('plan', 1);
    setViewport(375);
    renderUi(<OfflineBar onOpen={() => {}} />);
    await waitFor(() => expect(barButton().textContent).toContain(timeIn('en')));
  });

  it('opens with a tap, Enter and Space, and hides its decoration from a screen reader', async () => {
    setOnline(false);
    const onOpen = vi.fn();
    renderUi(<OfflineBar onOpen={onOpen} />);
    const user = userEvent.setup();
    await user.tab();
    expect(document.activeElement).toBe(barButton());
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onOpen).toHaveBeenCalledTimes(2);
    await user.click(barButton());
    expect(onOpen).toHaveBeenCalledTimes(3);
    expect(barButton().tagName).toBe('BUTTON');
    expect([...barButton().querySelectorAll('svg')].every((icon) => icon.getAttribute('aria-hidden') === 'true')).toBe(true);
  });
});

describe('F10 the window behind the bar', () => {
  it('names the window, says from when the content is and what works, with the list the app gives', async () => {
    setOnline(false);
    await offline.saveContent('plan', 1);
    await queueActions(2);
    const onClose = vi.fn();
    renderUi(<OfflineWindow open onClose={onClose} items={['Look at the plan', 'Tick things off']} actionWord="ticks" />);
    const dialog = await screen.findByRole('dialog', { name: 'Offline' });
    // The saved time is read from the device after the window is up.
    await waitFor(() => expect(dialog.textContent).toContain(`You see the content as of ${timeIn('en')}.`));
    expect(within(dialog).getByRole('heading', { name: 'What works' })).toBeTruthy();
    expect(within(dialog).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Look at the plan', 'Tick things off']);
    await waitFor(() => expect(within(dialog).getByText(/2 ticks are waiting and will be sent then\./)).toBeTruthy());
    expect(within(dialog).getByText(/Everything else is grey until you have a network again\./)).toBeTruthy();
    await waitFor(() => expect(dialog.closest('.MuiDialog-root').contains(document.activeElement)).toBe(true));
  });

  it('says it in the singular, without a date, and without a list when the app gives none', async () => {
    setOnline(false);
    await queueActions(1);
    renderUi(<OfflineWindow open onClose={() => {}} actionWord={{ one: 'tick', other: 'ticks' }} />);
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByText(/1 tick is waiting and will be sent then\./)).toBeTruthy());
    expect(within(dialog).getByText(/You see what is saved on this device/)).toBeTruthy();
    expect(within(dialog).queryByRole('list')).toBeNull();
  });

  it('closes with the button and with Escape', async () => {
    const onClose = vi.fn();
    renderUi(<OfflineWindow open onClose={onClose} />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('opens from the bar and closes again, as one notice', async () => {
    setOnline(false);
    renderUi(<OfflineNotice items={['Look at the plan']} actionWord="ticks" />);
    const user = userEvent.setup();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(barButton());
    const dialog = await screen.findByRole('dialog', { name: 'Offline' });
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('F10 the card, the button and the message', () => {
  it('shows its children with a network and a calm card without one, with the way on the app gives', () => {
    setOnline(true);
    const online = renderUi(<NeedsNetwork area="Plans" action={<button type="button">Open saved plans</button>}><p>live content</p></NeedsNetwork>);
    expect(screen.getByText('live content')).toBeTruthy();
    expect(screen.queryByRole('region')).toBeNull();
    online.unmount();

    setOnline(false);
    renderUi(<NeedsNetwork area="Plans" action={<button type="button">Open saved plans</button>}><p>live content</p></NeedsNetwork>);
    expect(screen.queryByText('live content')).toBeNull();
    const card = screen.getByRole('region', { name: 'You need a network for this' });
    expect(within(card).getByRole('heading', { level: 2 }).textContent).toBe('You need a network for this');
    expect(within(card).getByText('The app shows “Plans” again once you have a network.')).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Open saved plans' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lets the app write the sentence and the title of the card', () => {
    renderUi(<OfflineNeedCard title="Plans need a network" text="Open the saved plan instead." />);
    expect(screen.getByRole('region', { name: 'Plans need a network' })).toBeTruthy();
    expect(screen.getByText('Open the saved plan instead.')).toBeTruthy();
    cleanup();
    setOnline(false);
    renderUi(<NeedsNetwork area="Plans" text="Own sentence."><p>live</p></NeedsNetwork>);
    expect(screen.getByText('Own sentence.')).toBeTruthy();
    cleanup();
    renderUi(<OfflineNeedCard />);
    expect(screen.getByText('The app shows this page again once you have a network.')).toBeTruthy();
  });

  it('is the plain button with a network, and with needsNetwork off also without one', async () => {
    const onClick = vi.fn();
    renderUi(<OfflineButton onClick={onClick}>Send</OfflineButton>);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button').getAttribute('aria-disabled')).toBeNull();
    cleanup();
    setOnline(false);
    renderUi(<OfflineButton needsNetwork={false} onClick={onClick}>Send</OfflineButton>);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }));
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('is shown as not available without a network: grey, focusable, ignores click, Enter and Space, with its reason for a screen reader', async () => {
    setOnline(false);
    const onClick = vi.fn();
    renderUi(<OfflineButton onClick={onClick} aria-describedby="own-hint" reason="Sending needs a connection">Send</OfflineButton>);
    const button = screen.getByRole('button', { name: 'Send' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.disabled).toBe(false);
    const described = button.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent);
    expect(described).toContain('Not available right now: Sending needs a connection');
    expect(button.getAttribute('aria-describedby').split(' ')).toContain('own-hint');

    const user = userEvent.setup();
    await user.tab();
    expect(document.activeElement).toBe(button);
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect((await screen.findByRole('tooltip')).textContent).toBe('Sending needs a connection');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('shows the reason on hover and on touch, takes the kit default reason, and works with an icon button', async () => {
    setOnline(false);
    renderUi(<OfflineButton component={IconButton} aria-label="Send now">S</OfflineButton>);
    const button = screen.getByRole('button', { name: 'Send now' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.touchStart(button);
    expect((await screen.findByRole('tooltip')).textContent).toBe('Needs a network');
    const hidden = button.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent);
    expect(hidden).toContain('Not available right now: Needs a network');
  });

  it('is usable again when the network is back', async () => {
    setOnline(false);
    const onClick = vi.fn();
    renderUi(<OfflineButton onClick={onClick}>Send</OfflineButton>);
    expect(screen.getByRole('button').getAttribute('aria-disabled')).toBe('true');
    goOnline();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Send' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('keeps one button, and its keyboard focus, when the network goes and comes back', () => {
    gapTimers();
    setOnline(true);
    renderUi(<OfflineButton onClick={() => {}}>Send</OfflineButton>);
    const button = screen.getByRole('button', { name: 'Send' });
    button.focus();
    act(() => { setOnline(false); window.dispatchEvent(new Event('offline')); });
    act(() => { vi.advanceTimersByTime(NETWORK_GAP_MS); });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole('button', { name: 'Send' })).toBe(button);
    expect(document.activeElement).toBe(button);
    goOnline();
    expect(button.getAttribute('aria-disabled')).toBeNull();
    expect(screen.getByRole('button', { name: 'Send' })).toBe(button);
    expect(document.activeElement).toBe(button);
  });

  describe('OfflineButton and the handlers of the caller', () => {
    const handlers = () => ({
      onKeyDown: vi.fn(), onKeyUp: vi.fn(), onDoubleClick: vi.fn(), onAuxClick: vi.fn(), onClick: vi.fn(),
      onMouseDown: vi.fn(), onMouseUp: vi.fn(), onMouseEnter: vi.fn(), onMouseOver: vi.fn(),
      onPointerDown: vi.fn(), onPointerUp: vi.fn(), onTouchStart: vi.fn(), onTouchEnd: vi.fn(),
    });
    const fireAll = (button) => {
      fireEvent.keyDown(button, { key: 'Enter' });
      fireEvent.keyUp(button, { key: ' ' });
      fireEvent.doubleClick(button);
      fireEvent.mouseOver(button);
      fireEvent.mouseDown(button);
      fireEvent.mouseUp(button);
      fireEvent.pointerDown(button);
      fireEvent.pointerUp(button);
      fireEvent.touchStart(button);
      fireEvent.touchEnd(button);
      fireEvent.click(button);
      fireEvent(button, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
    };

    it('swallows Enter and Space and refuses double and auxiliary clicks while blocked, and lets other keys through', () => {
      setOnline(false);
      const given = handlers();
      renderUi(<OfflineButton {...given}>Send</OfflineButton>);
      const button = screen.getByRole('button', { name: 'Send' });
      fireAll(button);
      for (const name of ['onKeyDown', 'onKeyUp', 'onDoubleClick', 'onAuxClick', 'onClick', 'onMouseDown', 'onMouseUp', 'onPointerDown', 'onPointerUp', 'onTouchStart', 'onTouchEnd']) {
        expect(given[name], name).not.toHaveBeenCalled();
      }
      fireEvent.keyDown(button, { key: ' ' });
      fireEvent.keyDown(button, { key: 'Escape' });
      expect(given.onKeyDown).toHaveBeenCalledTimes(1);
      expect(given.onKeyDown.mock.calls[0][0].key).toBe('Escape');
    });

    it('does not fire the capture handlers of the caller while blocked, and does with a network', () => {
      const given = { onClickCapture: vi.fn(), onKeyDownCapture: vi.fn(), onMouseDownCapture: vi.fn(), onPointerDownCapture: vi.fn(), onTouchStartCapture: vi.fn() };
      const fireCaptured = (button) => {
        fireEvent.click(button);
        fireEvent.keyDown(button, { key: 'Enter' });
        fireEvent.mouseDown(button);
        fireEvent.pointerDown(button);
        fireEvent.touchStart(button);
      };
      setOnline(false);
      renderUi(<OfflineButton {...given}>Send</OfflineButton>);
      fireCaptured(screen.getByRole('button', { name: 'Send' }));
      for (const name of Object.keys(given)) expect(given[name], name).not.toHaveBeenCalled();
      cleanup();
      setOnline(true);
      renderUi(<OfflineButton {...given}>Send</OfflineButton>);
      fireCaptured(screen.getByRole('button', { name: 'Send' }));
      for (const name of Object.keys(given)) expect(given[name], name).toHaveBeenCalled();
    });

    it('still shows its reason by hover, by focus and by touch while blocked', async () => {
      setOnline(false);
      const given = handlers();
      renderUi(<OfflineButton {...given} reason="Needs a connection">Send</OfflineButton>);
      const button = screen.getByRole('button', { name: 'Send' });
      const user = userEvent.setup();
      await user.hover(button);
      expect((await screen.findByRole('tooltip')).textContent).toBe('Needs a connection');
      await user.unhover(button);
      await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
      fireEvent.touchStart(button);
      expect((await screen.findByRole('tooltip')).textContent).toBe('Needs a connection');
      expect(given.onMouseEnter).not.toHaveBeenCalled();
      expect(given.onMouseOver).not.toHaveBeenCalled();
      expect(given.onTouchStart).not.toHaveBeenCalled();
    });

    it.each([
      ['with a network', true, true],
      ['without one when needsNetwork is false', false, false],
    ])('hands every handler to the button unchanged %s', (_label, online, needsNetwork) => {
      setOnline(online);
      const given = handlers();
      renderUi(<OfflineButton needsNetwork={needsNetwork} {...given}>Send</OfflineButton>);
      fireAll(screen.getByRole('button', { name: 'Send' }));
      for (const name of Object.keys(given)) expect(given[name], name).toHaveBeenCalled();
    });
  });

  it('says nothing while there is nothing to tell', async () => {
    renderUi(<OfflineReconnectNotice actionWord="ticks" />);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says "Back online, 2 ticks sent" after reconnecting and sends what waited, then forgets what it showed', async () => {
    setOnline(false);
    await queueActions(2);
    renderUi(<OfflineReconnectNotice actionWord={{ one: 'tick', other: 'ticks' }} />);
    goOnline();
    const message = await screen.findByText('Back online, 2 ticks sent');
    expect(message.closest('[role="status"]')).not.toBeNull();
    expect(server.requests).toHaveLength(2);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByText('Back online, 2 ticks sent')).toBeNull());
    await waitFor(async () => expect(await offline.listQueueResults()).toEqual([]));
  });

  it('says it in the singular, and just "Back online" when nothing waited', async () => {
    setOnline(false);
    await queueActions(1);
    renderUi(<OfflineReconnectNotice actionWord={{ one: 'tick', other: 'ticks' }} />);
    goOnline();
    await screen.findByText('Back online, 1 tick sent');
    cleanup();
    await offline.removeOfflineData();
    await offline.setOfflineAccount('u1');
    setOnline(false);
    renderUi(<OfflineReconnectNotice actionWord="ticks" />);
    goOnline();
    await screen.findByText('Back online');
  });

  it('tells the person which actions were refused, overtaken, gone or could not be applied, and never shows them as sent', async () => {
    setOnline(false);
    await queueActions(4);
    const byThing = { 't:1': answered('refused'), 't:2': answered('overtaken'), 't:3': answered('gone'), 't:4': reply(400, { detail: 'bad' }) };
    server.handler = (request) => byThing[request.url.split('/').slice(2, 4).join(':')];
    renderUi(<OfflineReconnectNotice actionWord={{ one: 'tick', other: 'ticks' }} />);
    goOnline();
    await screen.findByText('Back online');
    expect(await screen.findByText('1 tick was refused')).toBeTruthy();
    expect(screen.getByText('1 tick was not applied because something newer was saved in the meantime')).toBeTruthy();
    expect(screen.getByText('1 tick was not applied because it no longer exists')).toBeTruthy();
    expect(screen.getByText('1 tick could not be applied')).toBeTruthy();
    expect(screen.queryByText(/sent/)).toBeNull();
  });

  describe('OfflineReconnectNotice with ended actions', () => {
    const word = { one: 'tick', other: 'ticks' };
    const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
    async function showRefused() {
      setOnline(false);
      await queueActions(1);
      server.handler = () => answered('refused');
      renderUi(<OfflineReconnectNotice actionWord={word} />);
      goOnline();
      return screen.findByText('1 tick was refused');
    }

    it('warns for a refused, overtaken, gone or invalid action and only informs otherwise, always as a status', async () => {
      const message = await showRefused();
      const alert = message.closest('[role="status"]');
      expect(alert.className).toMatch(/Warning/);
      expect(alert.className).not.toMatch(/Info/);
      cleanup();
      await offline.removeOfflineData();
      await offline.setOfflineAccount('u1');
      server.handler = () => answered('applied');
      setOnline(false);
      await queueActions(1);
      renderUi(<OfflineReconnectNotice actionWord={word} />);
      goOnline();
      const info = (await screen.findByText('Back online, 1 tick sent')).closest('[role="status"]');
      expect(info.className).toMatch(/Info/);
      expect(info.className).not.toMatch(/Warning/);
    });

    it('never shows a result again that it already closed, even when the acknowledgement did not go through', async () => {
      vi.spyOn(queueStore, 'deleteResult').mockResolvedValue(undefined);
      await showRefused();
      await userEvent.setup().click(screen.getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByText('1 tick was refused')).toBeNull());
      expect(await offline.listQueueResults()).toHaveLength(1);
      await pause(150);
      expect(screen.queryByText('1 tick was refused')).toBeNull();
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('drops a message that carries results when the person signs out', async () => {
      await showRefused();
      await act(async () => { await offline.removeOfflineData(); });
      await waitFor(() => expect(screen.queryByText('1 tick was refused')).toBeNull());
    });

    it('shows nothing of the former person when a read that was running at sign-out finishes later, also when nothing was shown yet', async () => {
      setOnline(false);
      await queueActions(1);
      server.handler = () => answered('refused');
      setOnline(true);
      await offline.flushQueue();
      const former = await offline.listQueueResults();
      expect(former).toHaveLength(1);
      const gate = deferred();
      const read = vi.spyOn(queueStore, 'readResults').mockImplementationOnce(() => gate.promise);
      renderUi(<OfflineReconnectNotice actionWord={word} />);
      await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
      await act(async () => { await offline.removeOfflineData(); });
      gate.resolve(former);
      await pause(700);
      expect(screen.queryByText('1 tick was refused')).toBeNull();
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('schedules no collect after it was removed from the page', async () => {
      setOnline(false);
      await queueActions(1);
      const read = vi.spyOn(queueStore, 'readResults');
      const view = renderUi(<OfflineReconnectNotice actionWord={word} />);
      await pause(30);
      goOnline();
      view.unmount();
      const callsAtUnmount = read.mock.calls.length;
      await pause(700);
      expect(read.mock.calls.length).toBe(callsAtUnmount);
    });
  });

  it('puts the section of what works under its heading, for a screen reader', async () => {
    renderUi(<OfflineWindow open onClose={() => {}} items={['Look at the plan']} />);
    const dialog = await screen.findByRole('dialog');
    const section = within(dialog).getByRole('region', { name: 'What works' });
    expect(within(section).getByRole('heading', { name: 'What works' })).toBeTruthy();
  });

  it('keeps the bar calm on an opaque base, with a visible focus outline and centred text', () => {
    setOnline(false);
    renderUi(<OfflineBar onOpen={() => {}} />);
    const emotionClass = [...barButton().classList].find((name) => name.startsWith('css-'));
    const css = [...document.querySelectorAll('style')].map((element) => element.textContent).join('');
    const rule = (suffix) => new RegExp(`\\.${emotionClass}${suffix}\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
    expect(rule('')).toMatch(/background-color:\s*(#fff|rgb\(255, ?255, ?255\))/i);
    expect(rule('')).toMatch(/background-image:\s*linear-gradient\(/);
    expect(rule('')).toMatch(/text-align:\s*center/);
    expect(rule(':focus-visible')).toMatch(/outline:\s*2px solid/);
  });

  it('lets only the latest read set the state of a hook', async () => {
    setOnline(false);
    // The count is only read once something is saved for the account.
    await offline.saveContent('plan', 1);
    const gate = deferred();
    const read = vi.spyOn(queueStore, 'readWaiting').mockImplementation(() => {
      if (read.mock.calls.length === 1) return gate.promise;
      return Promise.resolve([{}, {}]);
    });
    const { result } = renderHook(() => useWaitingCount());
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    await offline.enqueueAction({ thing: 't:1', url: '/api/t/1/' });
    await waitFor(() => expect(result.current).toBe(2));
    gate.resolve([{}, {}, {}]);
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    expect(result.current).toBe(2);
  });
});

describe('F12 texts', () => {
  const keys = Object.keys(offlineTranslations);
  const tokens = (text) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map(([, name]) => name).sort().join(',');

  it('has every text in German, English, French and Swahili, with the same placeholders', () => {
    for (const key of keys) {
      for (const language of LANGUAGES) expect(offlineTranslations[key][language]?.trim(), `${key}.${language}`).toBeTruthy();
      expect(new Set(LANGUAGES.map((language) => tokens(offlineTranslations[key][language]))).size, key).toBe(1);
    }
  });

  it('has a singular and a plural form for every text that counts', () => {
    const counting = keys.filter((key) => /{{count}}/.test(offlineTranslations[key].en));
    expect(counting.length).toBeGreaterThan(5);
    for (const key of counting) {
      expect(key, key).toMatch(/_(one|other)$/);
      const base = key.replace(/_(one|other)$/, '');
      expect(keys, base).toEqual(expect.arrayContaining([`${base}_one`, `${base}_other`]));
    }
    expect(keys.filter((key) => /_(one|other)$/.test(key) && !key.startsWith('Offline.ACTION_') && !/{{count}}/.test(offlineTranslations[key].en))).toEqual([]);
  });

  it('speaks to the person with du in German', () => {
    const german = keys.map((key) => offlineTranslations[key].de).join('\n');
    expect(german).not.toMatch(/\b(Sie|Ihnen|Ihr|Ihre|Ihrem|Ihren|Ihrer)\b/);
    expect(german).toMatch(/\bdu\b/i);
  });

  it.each([
    ['de', 'Offline.WAITING', 1, '1 Häkchen wartet'], ['de', 'Offline.WAITING', 2, '2 Häkchen warten'],
    ['de', 'Offline.WINDOW_WAITING', 1, '1 Häkchen wartet und wird dann gesendet.'], ['de', 'Offline.WINDOW_WAITING', 2, '2 Häkchen warten und werden dann gesendet.'],
    ['de', 'Offline.RECONNECTED_SENT', 2, 'Wieder verbunden, 2 Häkchen gesendet'],
    ['de', 'Offline.REFUSED', 1, '1 Häkchen wurde abgelehnt'], ['de', 'Offline.REFUSED', 3, '3 Häkchen wurden abgelehnt'],
    ['de', 'Offline.OVERTAKEN', 1, expect.stringContaining('wurde nicht')], ['de', 'Offline.OVERTAKEN', 2, expect.stringContaining('wurden nicht')],
    ['de', 'Offline.GONE', 1, expect.stringContaining('wurde nicht')], ['de', 'Offline.GONE', 2, expect.stringContaining('wurden nicht')],
    ['de', 'Offline.INVALID', 1, expect.stringContaining('konnte nicht')], ['de', 'Offline.INVALID', 2, expect.stringContaining('konnten nicht')],
    ['en', 'Offline.WAITING', 1, '1 Häkchen waiting'],
    ['en', 'Offline.WINDOW_WAITING', 1, expect.stringContaining('is waiting')], ['en', 'Offline.WINDOW_WAITING', 2, expect.stringContaining('are waiting')],
    ['en', 'Offline.REFUSED', 1, expect.stringContaining('was refused')], ['en', 'Offline.REFUSED', 2, expect.stringContaining('were refused')],
    ['en', 'Offline.OVERTAKEN', 1, expect.stringContaining('was not applied')], ['en', 'Offline.OVERTAKEN', 2, expect.stringContaining('were not applied')],
    ['en', 'Offline.GONE', 1, expect.stringContaining('it no longer exists')], ['en', 'Offline.GONE', 2, expect.stringContaining('they no longer exist')],
    ['en', 'Offline.ACTION', 1, 'action'], ['en', 'Offline.ACTION', 2, 'actions'],
    ['de', 'Offline.ACTION', 1, 'Aktion'], ['de', 'Offline.ACTION', 2, 'Aktionen'],
    ['fr', 'Offline.ACTION', 1, 'action'], ['fr', 'Offline.ACTION', 2, 'actions'],
    ['sw', 'Offline.ACTION', 1, 'kitendo'], ['sw', 'Offline.ACTION', 2, 'vitendo'],
    ['sw', 'Offline.SENT', 1, 'Kilichotumwa: 1 Häkchen'], ['sw', 'Offline.SENT', 2, 'Vilivyotumwa: 2 Häkchen'],
    ['sw', 'Offline.RECONNECTED_SENT', 1, 'Umeunganishwa tena, kilichotumwa: 1 Häkchen'],
    ['sw', 'Offline.REFUSED', 1, 'Kilichokataliwa: 1 Häkchen'], ['sw', 'Offline.REFUSED', 2, 'Vilivyokataliwa: 2 Häkchen'],
    ['sw', 'Offline.OVERTAKEN', 1, 'Hakikutumika kwa sababu kuna jipya zaidi: 1 Häkchen'], ['sw', 'Offline.OVERTAKEN', 2, 'Havikutumika kwa sababu kuna jipya zaidi: 2 Häkchen'],
    ['sw', 'Offline.GONE', 1, 'Hakikutumika kwa sababu hakipo tena: 1 Häkchen'], ['sw', 'Offline.GONE', 2, 'Havikutumika kwa sababu havipo tena: 2 Häkchen'],
    ['sw', 'Offline.INVALID', 1, 'Hakikuweza kutumika: 1 Häkchen'], ['sw', 'Offline.INVALID', 2, 'Havikuweza kutumika: 2 Häkchen'],
    ['fr', 'Offline.GONE', 1, 'Non appliqué, car l’élément n’existe plus : 1 Häkchen'],
    ['fr', 'Offline.GONE', 2, 'Non appliqué, car les éléments n’existent plus : 2 Häkchen'],
  ])('counts right in %s: %s with %i', (language, key, count, expected) => {
    const text = I18N[language].t(key, { count, things: 'Häkchen' });
    if (typeof expected === 'string') expect(text).toBe(expected);
    else expect(text).toEqual(expected);
  });

  it.each(['de', 'en', 'fr', 'sw'])('puts the count and the word of the app into every counted text in %s, for one and for several', (language) => {
    const bases = [...new Set(keys.filter((key) => /_one$/.test(key) && key !== 'Offline.ACTION_one').map((key) => key.replace(/_one$/, '')))];
    for (const base of bases) {
      for (const count of [1, 2, 5]) {
        const text = I18N[language].t(base, { count, things: 'Häkchen' });
        expect(text, `${base} ${count}`).toContain(String(count));
        expect(text, `${base} ${count}`).toContain('Häkchen');
        expect(text).not.toMatch(/{{|}}/);
      }
    }
  });

  it.each([['de', '1 Aktion wartet', '2 Aktionen warten'], ['en', '1 action waiting', '2 actions waiting'], ['fr', '1 action en attente', '2 actions en attente'], ['sw', 'Kusubiri: 1 kitendo', 'Kusubiri: 2 vitendo']])('uses its own word for the actions when the app gives none, in %s', async (language, one, many) => {
    setOnline(false);
    await queueActions(1);
    renderUi(<OfflineBar onOpen={() => {}} />, language);
    await waitFor(() => expect(barButton().textContent).toContain(one));
    await queueActions(2);
    await waitFor(() => expect(barButton().textContent).toContain(many));
  });

  it.each([
    ['a text', 'Aufgaben'],
    ['one and other', { one: 'Aufgabe', other: 'Aufgaben' }],
    ['a function of the count', (count) => (count === 1 ? 'Aufgabe' : 'Aufgaben')],
  ])('takes the word of the app as %s', async (_label, word) => {
    setOnline(false);
    await queueActions(2);
    renderUi(<OfflineBar onOpen={() => {}} actionWord={word} />, 'de');
    await waitFor(() => expect(barButton().textContent).toContain('2 Aufgaben warten'));
  });

  it('follows the plural rules of the language for the word of the app', async () => {
    setOnline(false);
    await queueActions(1);
    renderUi(<OfflineBar onOpen={() => {}} actionWord={{ one: 'task', other: 'tasks' }} />, 'fr');
    await waitFor(() => expect(barButton().textContent).toContain('1 task en attente'));
    await queueActions(2);
    await waitFor(() => expect(barButton().textContent).toContain('2 tasks en attente'));
  });
});

describe('F13 the check for the tests of an app', () => {
  const workerDirectory = path.resolve('src/notifications/serviceWorker');
  const WORKERS = ['sw.js', 'sw-offline.js', 'sw-offline-off.js'];
  const dirs = [];
  const page = (manifest) => `<!doctype html><html><head><script id="ucm-offline-manifest" type="application/json">${manifest}</script></head><body></body></html>`;
  const goodManifest = JSON.stringify({ v: 1, build: 'b1', parts: ['/static/assets/a.js'], notOwn: ['/admin/'] });

  function makeApp({ workers = WORKERS, html = page(goodManifest), files = ['assets/a.js'] } = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ucm-offline-check-'));
    dirs.push(dir);
    for (const name of workers) fs.copyFileSync(path.join(workerDirectory, name), path.join(dir, name));
    if (html !== null) fs.writeFileSync(path.join(dir, 'index.html'), html);
    for (const file of files) { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), 'x'); }
    return dir;
  }
  const check = (dir, options) => checkOfflineSetup({ publicDirectory: dir, ...options });
  afterEach(() => { while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true }); });

  it('finds nothing wrong with copied worker files and named parts that exist', async () => {
    expect(await check(makeApp())).toEqual({ findings: [] });
    expect(await check(makeApp(), { base: '/static/' })).toEqual({ findings: [] });
  });

  it('says which worker file is missing', async () => {
    const { findings } = await check(makeApp({ workers: ['sw.js', 'sw-offline.js'] }));
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ check: 'worker-file' });
    expect(findings[0].reason).toContain('sw-offline-off.js');
  });

  it.each([
    ['a changed byte', (text) => `${text}\n// edited`],
    ['a copy of an older version', (text) => text.replace('SLOW_MS = 5000', 'SLOW_MS = 4000')],
  ])('says which copy differs from the installed version: %s', async (_label, change) => {
    const dir = makeApp();
    const file = path.join(dir, 'sw-offline.js');
    fs.writeFileSync(file, change(fs.readFileSync(file, 'utf8')));
    const { findings } = await check(dir);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ check: 'worker-file' });
    expect(findings[0].reason).toContain('sw-offline.js');
    expect(findings[0].reason).toMatch(/differs/);
  });

  it('notes when only the line endings differ', async () => {
    const dir = makeApp();
    const file = path.join(dir, 'sw.js');
    const text = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(file, text.includes('\r\n') ? text.replace(/\r\n/g, '\n') : text.replace(/\n/g, '\r\n'));
    const { findings } = await check(dir);
    expect(findings).toHaveLength(1);
    expect(findings[0].reason).toMatch(/line endings/);
  });

  it('says which named part does not exist', async () => {
    const dir = makeApp({ html: page(JSON.stringify({ v: 1, build: 'b1', parts: ['/static/assets/a.js', '/static/assets/gone.js'] })) });
    const { findings } = await check(dir);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ check: 'parts' });
    expect(findings[0].reason).toContain('/static/assets/gone.js');
    expect((await check(dir, { base: '/media/' })).findings.some((finding) => finding.check === 'parts')).toBe(true);
  });

  it.each([
    ['no block in the page', '<html><head></head></html>'],
    ['a block that is no JSON', page('{not json')],
    ['another format version', page(JSON.stringify({ v: 2, build: 'b1', parts: ['/static/assets/a.js'] }))],
    ['a bad build name', page(JSON.stringify({ v: 1, build: 'b 1!', parts: ['/static/assets/a.js'] }))],
    ['no parts', page(JSON.stringify({ v: 1, build: 'b1', parts: [] }))],
    ['a part below /api/', page(JSON.stringify({ v: 1, build: 'b1', parts: ['/api/items/'] }))],
    ['the part /api', page(JSON.stringify({ v: 1, build: 'b1', parts: ['/api'] }))],
    ['a part below /__ucm-offline__/', page(JSON.stringify({ v: 1, build: 'b1', parts: ['/__ucm-offline__/shell'] }))],
    ['more than 5000 parts', page(JSON.stringify({ v: 1, build: 'b1', parts: Array.from({ length: 5001 }, (_, index) => `/static/p${index}.js`) }))],
    ['a notOwn entry that is not a string', page(JSON.stringify({ v: 1, build: 'b1', parts: ['/static/assets/a.js'], notOwn: [5] }))],
    ['a notOwn entry without a leading slash', page(JSON.stringify({ v: 1, build: 'b1', parts: ['/static/assets/a.js'], notOwn: ['admin/'] }))],
    ['a part with a query', page(JSON.stringify({ v: 1, build: 'b1', parts: ['/static/assets/a.js?v=1'] }))],
    ['a part without a leading slash', page(JSON.stringify({ v: 1, build: 'b1', parts: ['static/assets/a.js'] }))],
  ])('says what is wrong with %s', async (_label, html) => {
    const { findings } = await check(makeApp({ html }));
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.every((finding) => ['manifest', 'parts'].includes(finding.check))).toBe(true);
  });

  it.each([
    ['a ".." segment', '/static/../outside-secret.txt'],
    ['an encoded ".."', '/static/%2e%2e/outside-secret.txt'],
    ['a half encoded ".."', '/static/.%2e/outside-secret.txt'],
    ['an encoded slash', '/static/..%2foutside-secret.txt'],
    ['an encoded backslash', '/static/..%5coutside-secret.txt'],
    ['a backslash', '/static/..\\outside-secret.txt'],
  ])('reports a part with %s as a problem and never reads it, even when the file is there', async (_label, part) => {
    const dir = makeApp({ html: page(JSON.stringify({ v: 1, build: 'b1', parts: ['/static/assets/a.js', part] })) });
    const outside = path.join(path.dirname(dir), 'outside-secret.txt');
    fs.writeFileSync(outside, 'secret');
    try {
      for (const options of [{}, { base: '/static/' }]) {
        const { findings } = await check(dir, options);
        expect(findings).toEqual([expect.objectContaining({ check: 'manifest' })]);
      }
    } finally {
      fs.rmSync(outside, { force: true });
    }
  });

  it('accepts a file name that starts with two dots', async () => {
    const dir = makeApp({ html: page(JSON.stringify({ v: 1, build: 'b1', parts: ['/static/..hidden.js'] })), files: ['..hidden.js'] });
    expect(await check(dir, { base: '/static/' })).toEqual({ findings: [] });
  });

  it.each([
    ['a space', '/static/assets/a b.js', 'assets/a b.js'],
    ['a "." segment', '/static/./assets/a.js', 'assets/a.js'],
  ])('reports a part with %s, which the worker would not accept, even when the file is there', async (_label, part, file) => {
    const dir = makeApp({ html: page(JSON.stringify({ v: 1, build: 'b1', parts: [part] })), files: [file] });
    expect((await check(dir)).findings).toEqual([expect.objectContaining({ check: 'manifest' })]);
  });

  it('does not take a directory for a part', async () => {
    const dir = makeApp({ html: page(JSON.stringify({ v: 1, build: 'b1', parts: ['/static/assets'] })) });
    expect((await check(dir)).findings).toEqual([expect.objectContaining({ check: 'parts' })]);
  });

  it('says so when there is no page at all, and refuses a call without the folder', async () => {
    expect((await check(makeApp({ html: null }))).findings).toEqual([expect.objectContaining({ check: 'manifest' })]);
    await expect(checkOfflineSetup({})).rejects.toThrow(TypeError);
  });

  it('can look into a build folder apart from the folder of the worker files', async () => {
    const build = makeApp({ workers: [] });
    expect(await checkOfflineSetup({ publicDirectory: makeApp({ html: null, files: [] }), buildDirectory: build })).toEqual({ findings: [] });
  });
});
