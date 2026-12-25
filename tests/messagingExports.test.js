import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as core from '../src/index';
import { AttachmentList, Composer, ConversationLaunchers, ConversationList, ConversationRow, DirectMessageLauncher, MessageBubble, MessagingProvider, MessagingScopeConfig, messagingTranslations, PollCard, ReactionBar, ReadTicks, Thread, useMessaging } from '../src/index';

const messagingRoot = path.resolve(import.meta.dirname, '..', 'src', 'messaging');

// Everything the barrel exported before this version. None may disappear.
const EXISTING_EXPORTS = [
  'MessagingProvider', 'useMessaging', 'ConversationList', 'ConversationLaunchers', 'DirectMessageLauncher', 'Thread', 'MessageBubble',
  'ReadTicks', 'Composer', 'AttachmentList', 'ReactionBar', 'PollCard', 'MessagingScopeConfig', 'messagingTranslations',
  'listConversations', 'createDirectConversation', 'createGroupConversation', 'createBroadcastConversation', 'createManagedConversation',
  'createObjectThreadConversation', 'getConversationConfig', 'patchConversationConfig', 'archiveConversation', 'patchConversationPreferences',
  'listMessages', 'createMessage', 'uploadAttachments', 'createPoll', 'getMessage', 'patchMessage', 'deleteMessage', 'addReaction', 'removeReaction',
  'listThread', 'markThreadRead', 'markConversationRead', 'getReadStatus', 'votePoll', 'closePoll', 'getAttachment', 'getAttachmentThumbnail', 'getUnreadCount',
];

describe('messaging barrel exports', () => {
  it('exports the provider, hook, standalone list and launchers', () => {
    expect(MessagingProvider).toBeDefined();
    expect(useMessaging).toBeDefined();
    expect(ConversationList).toBeDefined();
    expect(ConversationLaunchers).toBeDefined();
    expect(DirectMessageLauncher).toBeDefined();
    expect(Thread).toBeDefined();
    expect(MessageBubble).toBeDefined();
    expect(ReadTicks).toBeDefined();
    expect(Composer).toBeDefined();
    expect(AttachmentList).toBeDefined();
    expect(ReactionBar).toBeDefined();
    expect(PollCard).toBeDefined();
    expect(MessagingScopeConfig).toBeDefined();
    expect(messagingTranslations).toBeDefined();
  });

  it('keeps every name that was exported before', () => {
    expect(EXISTING_EXPORTS.filter((name) => core[name] === undefined)).toEqual([]);
  });

  it('exports the row of the list of chats as a new name, usable on its own', () => {
    expect(typeof ConversationRow).toBe('function');
    expect(core.ConversationRow).toBe(ConversationRow);
  });

  it('exports the name of a chat for a head an app draws itself', () => {
    const conversation = { kind: 'direct', other_user_deleted: true };
    expect(core.conversationTitle(conversation, (key) => key)).toBe('MessagingThread.DELETED_ACCOUNT');
  });

  it('exports every call of the messaging api, the new ones included', () => {
    const apiSource = fs.readFileSync(path.join(messagingRoot, 'api.js'), 'utf8');
    const names = [...apiSource.matchAll(/export function (\w+)\(/g)].map((match) => match[1]);
    expect(names).toEqual(expect.arrayContaining(['getConversation', 'getReadStatusBatch', 'getAnnouncementMail']));
    expect(names.filter((name) => typeof core[name] !== 'function')).toEqual([]);
  });
});
