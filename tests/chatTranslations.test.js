import { describe, expect, it } from 'vitest';
import { chatTranslations } from '../src/i18n/chatTranslations';

const LOCALES = ['de', 'en', 'fr', 'sw'];

describe('chatTranslations', () => {
  it('has every key in all four languages', () => {
    for (const [key, value] of Object.entries(chatTranslations)) {
      for (const locale of LOCALES) {
        expect(typeof value[locale], `${key}.${locale}`).toBe('string');
        expect(value[locale].trim(), `${key}.${locale}`).not.toBe('');
      }
    }
  });

  it('uses the Envelope copy verbatim in English', () => {
    expect(chatTranslations['Chat.usageLimit'].en).toBe('Usage limit reached for {{model}}. Choose another model or try again later.');
    expect(chatTranslations['Chat.unavailable'].en).toBe('Chat is not available');
    expect(chatTranslations['Chat.noModel'].en).toBe('No language model is configured on this server.');
    expect(chatTranslations['Chat.interrupted'].en).toBe('Interrupted');
    expect(chatTranslations['Chat.reconnecting'].en).toBe('Reconnecting');
    expect(chatTranslations['Chat.archived'].en).toBe('Archived');
    expect(chatTranslations['Chat.notAvailableHere'].en).toBe('The assistant is not available here.');
    expect(Object.keys(chatTranslations).some((key) => key.startsWith('Chat.historyTrimmed'))).toBe(false);
    expect(chatTranslations['Chat.sidePanel'].en).toBe('Details');
  });

  it('pins the compact picker copy (UCM-CHAT-12)', () => {
    expect(chatTranslations['Chat.pickerTitle']).toMatchObject({ de: 'Modell', en: 'Model' });
    expect(chatTranslations['Chat.subscriptionShort']).toMatchObject({ de: 'Abo', en: 'Subscription' });
    expect(chatTranslations['Chat.effortLabel']).toMatchObject({ de: 'Aufwand', en: 'Effort' });
  });

  it('includes the redesigned picker copy in all locales', () => {
    for (const key of ['Chat.pickerTitle', 'Chat.subscriptionShort', 'Chat.estimateTokensShort', 'Chat.effortLabel', 'Chat.longChatShort', 'Chat.summaryUntilHere', 'Chat.sourcesAndTools', 'Chat.sourceCountOne', 'Chat.toolCount', 'Chat.previous7Days']) {
      for (const locale of LOCALES) expect(chatTranslations[key][locale].trim(), `${key}.${locale}`).not.toBe('');
    }
  });

  it('words the settings window, the quiet answer note and the protected mark as drawn', () => {
    expect(chatTranslations['Chat.settingsTitle'].de).toBe('Einstellungen für diesen Chat');
    expect(chatTranslations['Chat.settings'].de).toBe('Einstellungen');
    expect(chatTranslations['Chat.selectAll'].de).toBe('Alle wählen');
    expect(chatTranslations['Chat.selectNone'].de).toBe('Alle abwählen');
    expect(chatTranslations['Chat.askInNewChat'].de).toBe('In neuem Chat fragen');
    expect(chatTranslations['Chat.noAnswerTitle'].de).toBe('Keine Antwort erhalten');
    expect(chatTranslations['Chat.noAnswerReason'].de_informal).toBe('Deine Frage ist noch da.');
    expect(chatTranslations['Chat.historyUnusableTitle'].de).toBe('Hier geht es nicht weiter');
    expect(chatTranslations['Chat.protectedMark'].de).toBe('geschützt');
    for (const gone of ['Chat.grants', 'Chat.grantsScope', 'Chat.grantsSaved', 'Chat.answerIncomplete', 'Chat.longChat', 'Chat.newConversation']) expect(chatTranslations[gone], gone).toBeUndefined();
  });

  it('names dictation in the words of the prototype (UCM-CHAT-39)', () => {
    expect(chatTranslations['Chat.dictation.start']).toMatchObject({ de: 'Diktat starten', en: 'Start dictation' });
    expect(chatTranslations['Chat.dictation.problem.blocked'].de_informal).toBe('Das Mikrofon ist blockiert. Erlaube den Zugriff in den Browser-Einstellungen.');
    expect(chatTranslations['Chat.dictation.notice'].de_informal).toBe('Deine Aufnahme geht zur Texterkennung an {{provider}} in den USA und kann dort gespeichert werden.');
    expect(chatTranslations['Chat.dictation.noticeKeepsApp'].de_informal).toBe('Die App behält nur den Text, den du sendest.');
    expect(chatTranslations['Chat.dictation.problem.limit'].de).toBe('Das KI-Limit ist erreicht. Diktieren geht im Moment nicht.');
    expect(chatTranslations['Chat.dictation.inserted'].de).toBe('Diktat als Entwurf eingefügt.');
    expect(chatTranslations['Chat.dictation.cancelled'].de).toBe('Diktat abgebrochen.');
    for (const [key, value] of Object.entries(chatTranslations)) {
      if (key.startsWith('Chat.dictation.')) {
        expect(`${value.de}${value.de_informal ?? ''}`, key).not.toContain('ß');
        if (value.de_informal) expect(value.de_informal, key).not.toBe(value.de);
      }
    }
  });

  it('keeps interpolation placeholders in every language', () => {
    for (const [key, value] of Object.entries(chatTranslations)) {
      const wanted = [...value.en.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
      for (const locale of LOCALES) {
        const found = [...value[locale].matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
        expect(found, `${key}.${locale}`).toEqual(wanted);
      }
    }
  });
});
