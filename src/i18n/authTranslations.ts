// ui-core-micha/src/i18n/authTranslations.js
import { signInTexts } from './auth/signInTexts';

export const authTranslations = {
  ...signInTexts,
  "Auth.INVALID_CREDENTIALS": {
    "de": "E-Mail-Adresse oder Passwort ist falsch.",
    "fr": "Adresse e-mail ou mot de passe incorrect.",
    "en": "Email address or password is incorrect.",
    "sw": "Barua pepe au nenosiri sio sahihi."
  },
  "Auth.RECOVERY_TOKEN_INVALID": {
    "de": "Der Recovery-Link ist ungültig oder wurde bereits verwendet.",
    "fr": "Le lien de récupération est invalide ou a déjà été utilisé.",
    "en": "The recovery link is invalid or has already been used.",
    "sw": "Kiungo cha urejesho si halali au tayari kimetumika."
  },
  "Auth.RECOVERY_TOKEN_EXPIRED": {
    "de": "Der Recovery-Link ist abgelaufen. Bitte fordere einen neuen an.",
    "fr": "Le lien de récupération a expiré. Demandes-en un nouveau.",
    "en": "The recovery link has expired. Please request a new one.",
    "sw": "Kiungo cha urejesho kimeisha muda wake. Tafadhali omba kipya."
  },
  "Auth.RECOVERY_LINK_VALIDATING": {
    "de": "Recovery-Link wird geprüft…",
    "fr": "Vérification du lien de récupération…",
    "en": "Validating recovery link…",
    "sw": "Inathibitisha kiungo cha urejesho..."
  },
  "Auth.RECOVERY_LOGIN_WARNING": {
    "de": "Recovery-Link validiert. Bitte gib dein Passwort ein.",
    "fr": "Lien de récupération validé. Saisis ton mot de passe.",
    "en": "Recovery link validated. Please enter your password.",
    "sw": "Kiungo cha urejesho kimethibitishwa. Tafadhali weka nenosiri lako."
  },
  "Auth.TWO_FACTOR_REQUIRED_HINT": {
    "de": "Diese App benötigt zwei Authentifizierungsfaktoren für vollen Zugriff.",
    "fr": "Cette application requiert deux facteurs d’authentification pour un accès complet.",
    "en": "This app requires two authentication factors for full access.",
    "sw": "Programu hii inahitaji vipengele viwili vya uthibitisho kwa ufikiaji kamili."
  },
  "Auth.PASSKEY_FAILED": {
    "de": "Die Anmeldung mit Passkey ist fehlgeschlagen.",
    "fr": "La connexion avec passkey a échoué.",
    "en": "Passkey sign-in failed.",
    "sw": "Kuingia kwa kutumia Passkey kumeshindwa."
  },

  "Auth.SIGNUP_NOT_ALLOWED": {
    "de": "Registrierungen sind für dieses Konto nicht erlaubt.",
    "fr": "Les inscriptions ne sont pas autorisées pour ce compte.",
    "en": "Sign-ups are not allowed for this account.",
    "sw": "Usajili hauruhusiwi kwa akaunti hii."
  },

  "Auth.INVITATION_REQUIRED": {
    "de": "Für den Zugriff ist eine Einladung erforderlich.",
    "fr": "Une invitation est requise pour accéder à ce service.",
    "en": "An invitation is required to access this service.",
    "sw": "Mwaliko unahitajika ili kufikia huduma hii."
  },

  "Auth.INVITE_PERMISSION_DENIED": {
    "de": "Du hast keine Berechtigung, Einladungen zu versenden.",
    "fr": "Tu n'as pas l'autorisation d'envoyer des invitations.",
    "en": "You do not have permission to send invitations.",
    "sw": "Huna ruhusa ya kutuma mialiko."
  },

  "Auth.SELF_SIGNUP_DISABLED": {
    "de": "Selbstregistrierung ist derzeit deaktiviert.",
    "fr": "L'auto-inscription est actuellement désactivée.",
    "en": "Self sign-up is currently disabled.",
    "sw": "Kujisajili mwenyewe kumezimwa kwa sasa."
  },

  "Auth.ACCESS_CODE_REQUIRED": {
    "de": "Ein Zugangscode ist erforderlich.",
    "fr": "Un code d'accès est requis.",
    "en": "An access code is required.",
    "sw": "Msimbo wa ufikiaji unahitajika."
  },

  "Auth.ACCESS_CODE_INVALID_OR_INACTIVE": {
    "de": "Der Zugangscode ist ungültig oder nicht mehr aktiv.",
    "fr": "Le code d'accès est invalide ou n'est plus actif.",
    "en": "The access code is invalid or no longer active.",
    "sw": "Msimbo wa ufikiaji si sahihi au hauko hai tena."
  },

  "Auth.ACCESS_CODE_CREATED": {
    "de": "Der Zugangscode wurde erstellt.",
    "fr": "Le code d'accès a été créé.",
    "en": "The access code has been created.",
    "sw": "Msimbo wa ufikiaji umeundwa."
  },

  "Auth.ACCESS_CODE_UPDATED": {
    "de": "Der Zugangscode wurde aktualisiert.",
    "fr": "Le code d'accès a été mis à jour.",
    "en": "The access code has been updated.",
    "sw": "Msimbo wa ufikiaji umesasishwa."
  },

  "Auth.INVITE_SENT": {
    "de": "Der Link an {{email}} ist unterwegs. Damit wählst du dein Passwort.",
    "fr": "Le lien envoyé à {{email}} est en route. Il te permet de choisir ton mot de passe.",
    "en": "The link to {{email}} is on its way. With it you choose your password.",
    "sw": "Kiungo kwa {{email}} kiko njiani. Kwa kiungo hicho utachagua nenosiri lako."
  },

  "Auth.RESET_REQUEST_ACCEPTED": {
    "de": "Wenn es zu {{email}} ein Konto gibt, ist der Link unterwegs.",
    "fr": "S’il existe un compte pour {{email}}, le lien est en route.",
    "en": "If there is an account for {{email}}, the link is on its way.",
    "sw": "Ikiwa kuna akaunti ya {{email}}, kiungo kiko njiani."
  },

  "Auth.RESET_LINK_VALID": {
    "de": "Der Link ist gültig. Du kannst ein neues Passwort setzen.",
    "fr": "Le lien est valide. Tu peux définir un nouveau mot de passe.",
    "en": "The link is valid. You can set a new password.",
    "sw": "Viungo ni sahihi. Unaweza kuweka nenosiri jipya."
  },

  "Auth.RESET_LINK_INVALID": {
    "de": "Er ist abgelaufen oder wurde schon benutzt. Wir schicken dir einen neuen.",
    "fr": "Il a expiré ou a déjà été utilisé. Nous t’en envoyons un nouveau.",
    "en": "It has expired or has already been used. We send you a new one.",
    "sw": "Muda wake umeisha au kimeshatumika. Tutakutumia kipya."
  },

  "Auth.RESET_PASSWORD_REQUIRED": {
    "de": "Bitte gib ein neues Passwort ein.",
    "fr": "Saisis un nouveau mot de passe.",
    "en": "Please enter a new password.",
    "sw": "Tafadhali ingiza nenosiri jipya."
  },

  "Auth.RESET_PASSWORD_INVALID": {
    "de": "Das neue Passwort erfüllt die Anforderungen nicht.",
    "fr": "Le nouveau mot de passe ne respecte pas les exigences.",
    "en": "The new password does not meet the requirements.",
    "sw": "Nenosiri jipya halikidhi mahitaji."
  },

  "Auth.RESET_PASSWORD_SUCCESS": {
    "de": "Das Passwort wurde erfolgreich geändert.",
    "fr": "Le mot de passe a été modifié avec succès.",
    "en": "The password has been changed successfully.",
    "sw": "Nenosiri limebadilishwa kwa mafanikio."
  },
  "Auth.GENERIC_ERROR": {
    "de": "Es ist ein Fehler aufgetreten. Bitte versuche es erneut.",
    "fr": "Une erreur s'est produite. Réessaie.",
    "en": "An error occurred. Please try again.",
    "sw": "Hitilafu imetokea. Tafadhali jaribu tena."
  },

  "Auth.PROFILE_UPDATE_FAILED": {
    "de": "Die Profildaten konnten nicht gespeichert werden.",
    "fr": "Les données du profil n'ont pas pu être enregistrées.",
    "en": "Profile data could not be saved.",
    "sw": "Data ya wasifu haikuweza kuhifadhiwa."
  },

  "Auth.RESET_REQUEST_FAILED": {
    "de": "Die Anfrage zum Zurücksetzen des Passworts ist fehlgeschlagen.",
    "fr": "La demande de réinitialisation du mot de passe a échoué.",
    "en": "The password reset request failed.",
    "sw": "Ombi la kuweka upya nenosiri limeshindwa."
  },

  "Auth.RESET_WITH_KEY_FAILED": {
    "de": "Das Zurücksetzen des Passworts mit dem Schlüssel ist fehlgeschlagen.",
    "fr": "La réinitialisation du mot de passe avec la clé a échoué.",
    "en": "Password reset with the key failed.",
    "sw": "Kuweka upya nenosiri kwa kutumia ufunguo kumeshindwa."
  },

  "Auth.PASSWORD_CHANGE_FAILED": {
    "de": "Das Passwort konnte nicht geändert werden.",
    "fr": "Le mot de passe n'a pas pu être modifié.",
    "en": "The password could not be changed.",
    "sw": "Nenosiri halikuweza kubadilishwa."
  },

  "Auth.RESET_PASSWORD_FAILED": {
    "de": "Das neue Passwort konnte nicht gesetzt werden.",
    "fr": "Le nouveau mot de passe n'a pas pu être défini.",
    "en": "The new password could not be set.",
    "sw": "Nenosiri jipya halikuweza kuwekwa."
  },

  "Auth.INVITE_FAILED": {
    "de": "Die Einladung konnte nicht versendet werden.",
    "fr": "L'invitation n'a pas pu être envoyée.",
    "en": "The invitation could not be sent.",
    "sw": "Mwaliko haukuweza kutumwa."
  },

  "Auth.LOGIN_FAILED": {
    "de": "Die Anmeldung ist fehlgeschlagen.",
    "fr": "La connexion a échoué.",
    "en": "Login failed.",
    "sw": "Kuingia kumeshindwa."
  },

  "Auth.PASSKEY_NOT_SUPPORTED": {
    "de": "Passkeys werden von diesem Gerät oder Browser nicht unterstützt.",
    "fr": "Les passkeys ne sont pas pris en charge par cet appareil ou ce navigateur.",
    "en": "Passkeys are not supported by this device or browser.",
    "sw": "Passkeys hazitumiki kwenye kifaa au kivinjari hiki."
  },

  "Auth.PASSKEY_JSON_HELPERS_UNAVAILABLE": {
    "de": "Passkey-Unterstützung ist in diesem Browser nicht vollständig verfügbar.",
    "fr": "La prise en charge des passkeys n'est pas entièrement disponible dans ce navigateur.",
    "en": "Passkey support is not fully available in this browser.",
    "sw": "Usaidizi wa Passkey haupatikani kikamilifu katika kivinjari hiki."
  },

  "Auth.PASSKEY_CREATION_CANCELLED": {
    "de": "Die Erstellung des Passkeys wurde abgebrochen.",
    "fr": "La création du passkey a été annulée.",
    "en": "Passkey creation was cancelled.",
    "sw": "Uundaji wa Passkey umeghairiwa."
  },

  "Auth.PASSKEY_AUTH_CANCELLED": {
    "de": "Die Passkey-Anmeldung wurde abgebrochen.",
    "fr": "La connexion avec passkey a été annulée.",
    "en": "Passkey authentication was cancelled.",
    "sw": "Uthibitishaji wa Passkey umeghairiwa."
  },

  "Auth.PASSKEY_CANCELLED": {
    "de": "Der Passkey-Vorgang wurde abgebrochen.",
    "fr": "L'opération avec le passkey a été annulée.",
    "en": "The passkey operation was cancelled.",
    "sw": "Operesheni ya Passkey imeghairiwa."
  },

  "Auth.PASSKEY_LIST_FAILED": {
    "de": "Die gespeicherten Passkeys konnten nicht geladen werden.",
    "fr": "Les passkeys enregistrés n'ont pas pu être chargés.",
    "en": "Saved passkeys could not be loaded.",
    "sw": "Passkeys zilizohifadhiwa hazikuweza kupakiwa."
  },

  "Auth.PASSKEY_DELETE_FAILED": {
    "de": "Der Passkey konnte nicht gelöscht werden.",
    "fr": "Le passkey n'a pas pu être supprimé.",
    "en": "The passkey could not be deleted.",
    "sw": "Passkey haikuweza kufutwa."
  },

  "Auth.SOCIAL_LOGIN_NOT_IN_BROWSER": {
    "de": "Social Login ist nur in einer Browser-Umgebung verfügbar.",
    "fr": "La connexion via un fournisseur externe n'est disponible que dans un navigateur.",
    "en": "Social login is only available in a browser environment.",
    "sw": "Kuingia kwa mitandao ya kijamii kunapatikana tu katika mazingira ya kivinjari."
  },

  "Auth.MFA_AUTHENTICATE_FAILED": {
    "de": "Die Zwei-Faktor-Authentifizierung ist fehlgeschlagen.",
    "fr": "L'authentification à deux facteurs a échoué.",
    "en": "Two-factor authentication failed.",
    "sw": "Uthibitishaji wa hatua mbili umeshindwa."
  },

  "Auth.MFA_CHALLENGE_FAILED": {
    "de": "Die Zwei-Faktor-Challenge konnte nicht angefordert werden.",
    "fr": "Le défi d'authentification à deux facteurs n'a pas pu être demandé.",
    "en": "The two-factor challenge could not be requested.",
    "sw": "Changamoto ya uthibitishaji wa hatua mbili haikuweza kuombwa."
  },

  "Auth.TOTP_REQUEST_FAILED": {
    "de": "Die TOTP-Einrichtung konnte nicht gestartet werden.",
    "fr": "La configuration TOTP n'a pas pu être démarrée.",
    "en": "TOTP setup could not be started.",
    "sw": "Usanidi wa TOTP haukuweza kuanzishwa."
  },

  "Auth.TOTP_ACTIVATE_FAILED": {
    "de": "Der TOTP-Code konnte nicht aktiviert werden.",
    "fr": "Le code TOTP n'a pas pu être activé.",
    "en": "The TOTP code could not be activated.",
    "sw": "Msimbo wa TOTP haukuweza kuwezeshwa."
  },

  "Auth.TOTP_DEACTIVATE_FAILED": {
    "de": "TOTP konnte nicht deaktiviert werden.",
    "fr": "Le TOTP n'a pas pu être désactivé.",
    "en": "TOTP could not be deactivated.",
    "sw": "TOTP haikuweza kuzimwa."
  },

  "Auth.RECOVERY_CODES_FETCH_FAILED": {
    "de": "Die Wiederherstellungscodes konnten nicht geladen werden.",
    "fr": "Les codes de récupération n'ont pas pu être chargés.",
    "en": "Recovery codes could not be loaded.",
    "sw": "Misimbo ya urejesho haikuweza kupakiwa."
  },

  "Auth.RECOVERY_CODES_GENERATE_FAILED": {
    "de": "Die Wiederherstellungscodes konnten nicht neu erstellt werden.",
    "fr": "Les codes de récupération n'ont pas pu être regénérés.",
    "en": "Recovery codes could not be regenerated.",
    "sw": "Misimbo ya urejesho haikuweza kuundwa upya."
  },

  "Auth.RECOVERY_LOGIN_FAILED": {
    "de": "Die Anmeldung über den Wiederherstellungslink ist fehlgeschlagen.",
    "fr": "La connexion via le lien de récupération a échoué.",
    "en": "Recovery login failed.",
    "sw": "Kuingia kwa njia ya urejeshaji kumeshindwa."
  },
  "Auth.PAGE_CHANGE_PASSWORD_SUBTITLE": {
    "de": "Gib dein aktuelles und ein neues Passwort ein.",
    "fr": "Saisis ton mot de passe actuel et un nouveau mot de passe.",
    "en": "Enter your current password and a new password.",
    "sw": "Ingiza nenosiri lako la sasa na nenosiri jipya."
  },
  "Auth.PAGE_CHECKING_LINK_TITLE": {
    "de": "Link wird geprüft…",
    "fr": "Vérification du lien…",
    "en": "Checking link…",
    "sw": "Kiungo kinakaguliwa..."
  },
  "Auth.PAGE_CHECKING_LINK_TEXT": {
    "de": "Wir prüfen gerade die Gültigkeit deines Links.",
    "fr": "Nous vérifions la validité de ton lien.",
    "en": "We are validating your link.",
    "sw": "Tunathibitisha uhalali wa kiungo chako."
  },

  "Auth.PAGE_INVITE_TITLE": {
    "de": "Willkommen",
    "fr": "Bienvenue",
    "en": "Welcome",
    "sw": "Karibu"
  },
  "Auth.PAGE_INVITE_SUBTITLE": {
    "de": "Wähle ein Passwort, dann ist dein Konto bereit.",
    "fr": "Choisis un mot de passe et ton compte est prêt.",
    "en": "Choose a password and your account is ready.",
    "sw": "Chagua nenosiri, kisha akaunti yako iko tayari."
  },

  "Auth.PAGE_RESET_PASSWORD_TITLE": {
    "de": "Passwort zurücksetzen",
    "fr": "Réinitialiser le mot de passe",
    "en": "Reset password",
    "sw": "Weka upya nenosiri"
  },

  "Auth.RESET_PASSWORD_SUCCESS_INVITE": {
    "de": "Dein Konto ist bereit. Melde dich jetzt an.",
    "fr": "Ton compte est prêt. Connecte-toi maintenant.",
    "en": "Your account is ready. Sign in now.",
    "sw": "Akaunti yako iko tayari. Ingia sasa."
  },
  "Auth.RESET_PASSWORD_SUCCESS_RESET": {
    "de": "Dein neues Passwort ist gespeichert.",
    "fr": "Ton nouveau mot de passe est enregistré.",
    "en": "Your new password is saved.",
    "sw": "Nenosiri lako jipya limehifadhiwa."
  },
  "Auth.PAGE_RESET_REQUEST_SUBTITLE": {
    "de": "Wir schicken dir einen Link, mit dem du ein neues Passwort wählst.",
    "fr": "Nous t’envoyons un lien qui te permet de choisir un nouveau mot de passe.",
    "en": "We send you a link with which you choose a new password.",
    "sw": "Tutakutumia kiungo cha kuchagua nenosiri jipya."
  },
  "Auth.EMAIL_REQUIRED": {
    "de": "Bitte gib eine E-Mail-Adresse ein.",
    "fr": "Saisis une adresse e-mail.",
    "en": "Please enter an email address.",
    "sw": "Tafadhali ingiza anwani ya barua pepe."
  },
  "Auth.SIGNUP_QR_INVALID": {
    "de": "Dieser QR-Link ist ungültig oder fehlt.",
    "fr": "Ce lien QR est invalide ou manquant.",
    "en": "This QR link is invalid or missing.",
    "sw": "Kiungo hiki cha QR si sahihi au hakipo."
  },
  "Auth.SIGNUP_QR_TOKEN_LABEL": {
    "de": "QR-Token",
    "fr": "Jeton QR",
    "en": "QR token",
    "sw": "Tokeni ya QR"
  },

  "Auth.EMAIL_LABEL": {
    "de": "E-Mail-Adresse",
    "fr": "Adresse e-mail",
    "en": "Email address",
    "sw": "Anwani ya barua pepe"
  },
  "Auth.SIGNUP_SUBMIT": {
    "de": "Weiter",
    "fr": "Continuer",
    "en": "Continue",
    "sw": "Endelea"
  },
  "Auth.SIGNUP_SUBMITTING": {
    "de": "Sende…",
    "fr": "Envoi…",
    "en": "Submitting…",
    "sw": "Inatuma..."
  },

  "Auth.SIGNUP_ALREADY_HAVE_ACCOUNT": {
    "de": "Du hast schon ein Konto?",
    "fr": "Tu as déjà un compte ?",
    "en": "Already have an account?",
    "sw": "Je, tayari una akaunti?"
  },
  "Auth.SIGNUP_GO_TO_LOGIN": {
    "de": "Anmelden",
    "fr": "Se connecter",
    "en": "Sign in",
    "sw": "Ingia"
  },
  "Auth.SIGNUP_ACCESS_CODE_REQUIRED": {
    "de": "Bitte gib einen Zugangscode ein.",
    "fr": "Saisis un code d'accès.",
    "en": "Please enter an access code.",
    "sw": "Tafadhali ingiza msimbo wa ufikiaji."
  },

  "Auth.INVITE_REQUEST_SUCCESS": {
    "de": "Falls der Zugangscode für dieses Projekt gültig ist, wurde ein Einladungslink an {{email}} gesendet.",
    "fr": "Si le code d'accès est valide pour ce projet, un lien d'invitation a été envoyé à {{email}}.",
    "en": "If the access code is valid for this project, an invitation link has been sent to {{email}}.",
    "sw": "Ikiwa msimbo wa ufikiaji ni sahihi kwa mradi huu, kiungo cha mwaliko kimetumwa kwa {{email}}."
  },
  "Auth.PAGE_LOGIN_TITLE": {
    "de": "Anmelden",
    "fr": "Connexion",
    "en": "Login",
    "sw": "Ingia"
  },
  "Auth.ACCESS_CODE_SECTION_ACTIVE": {
    "de": "Aktive Zugangscodes",
    "fr": "Codes d'accès actifs",
    "en": "Active access codes",
    "sw": "Misimbo ya ufikiaji inayotumika"
  },
  "Auth.ACCESS_CODE_NONE": {
    "de": "Es sind keine Zugangscodes definiert.",
    "fr": "Aucun code d'accès n'est défini.",
    "en": "No access codes defined.",
    "sw": "Hakuna misimbo ya ufikiaji iliyofafanuliwa."
  },
  "Auth.ACCESS_CODE_SECTION_GENERATE": {
    "de": "Neuen Code generieren",
    "fr": "Générer un nouveau code",
    "en": "Generate new code",
    "sw": "Tengeneza msimbo mpya"
  },
  "Auth.ACCESS_CODE_LENGTH_LABEL": {
    "de": "Länge: {{length}}",
    "fr": "Longueur : {{length}}",
    "en": "Length: {{length}}",
    "sw": "Urefu: {{length}}"
  },
  "Auth.ACCESS_CODE_GENERATE_BUTTON": {
    "de": "Code generieren",
    "fr": "Générer un code",
    "en": "Generate code",
    "sw": "Tengeneza msimbo"
  },
  "Auth.ACCESS_CODE_SECTION_MANUAL": {
    "de": "Code manuell hinzufügen",
    "fr": "Ajouter un code manuellement",
    "en": "Add code manually",
    "sw": "Ongeza msimbo mwenyewe"
  },
  "Auth.ACCESS_CODE_MANAGER_TITLE": {
    "de": "Zugangscodes",
    "fr": "Codes d'accès",
    "en": "Access Codes",
    "sw": "Misimbo ya ufikiaji"
  },
  "Auth.ACCESS_CODE_LABEL": {
    "de": "Zugangscode",
    "fr": "Code d'accès",
    "en": "Access code",
    "sw": "Msimbo wa ufikiaji"
  },
  "Auth.ACCESS_CODE_ADD_BUTTON": {
    "de": "Hinzufügen",
    "fr": "Ajouter",
    "en": "Add",
    "sw": "Ongeza"
  },
  "Auth.ACCESS_CODE_COPY_BUTTON": {
    "de": "Kopieren",
    "fr": "Copier",
    "en": "Copy",
    "sw": "Nakili"
  },
  "Auth.ACCESS_CODE_COPY_SUCCESS": {
    "de": "Code kopiert.",
    "fr": "Code copié.",
    "en": "Code copied.",
    "sw": "Msimbo umenakiliwa."
  },
  "Auth.ACCESS_CODE_COPY_FALLBACK": {
    "de": "Code markieren und mit Strg+C kopieren.",
    "fr": "Sélectionne le code et copie-le avec Ctrl+C.",
    "en": "Select the code and copy it with Ctrl+C.",
    "sw": "Chagua msimbo na unakili kwa Ctrl+C."
  },
  "Auth.ACCESS_CODE_LIST_FAILED": {
    "de": "Zugangscodes konnten nicht geladen werden.",
    "fr": "Impossible de charger les codes d'accès.",
    "en": "Could not load access codes.",
    "sw": "Misimbo ya ufikiaji haikuweza kupakiwa."
  },
  "Auth.ACCESS_CODE_SAVE_SUCCESS": {
    "de": "Zugangscode wurde gespeichert.",
    "fr": "Le code d'accès a été enregistré.",
    "en": "Access code has been saved.",
    "sw": "Msimbo wa ufikiaji umehifadhiwa."
  },
  "Auth.ACCESS_CODE_SAVE_FAILED": {
    "de": "Zugangscode konnte nicht gespeichert werden.",
    "fr": "Impossible d'enregistrer le code d'accès.",
    "en": "Could not save access code.",
    "sw": "Msimbo wa ufikiaji haukuweza kuhifadhiwa."
  },
  "Auth.ACCESS_CODE_DELETE_SUCCESS": {
    "de": "Zugangscode wurde gelöscht.",
    "fr": "Le code d'accès a été supprimé.",
    "en": "Access code has been deleted.",
    "sw": "Msimbo wa ufikiaji umefutwa."
  },
  "Auth.ACCESS_CODE_DELETE_FAILED": {
    "de": "Zugangscode konnte nicht gelöscht werden.",
    "fr": "Impossible de supprimer le code d'accès.",
    "en": "Could not delete access code.",
    "sw": "Msimbo wa ufikiaji haukuweza kufutwa."
  },
  "Auth.LOGIN_PASSWORD_LABEL": {
    "de": "Passwort",
    "fr": "Mot de passe",
    "en": "Password",
    "sw": "Nenosiri"
  },
  "Auth.LOGIN_SIGNUP_BUTTON": {
    "de": "Registrieren",
    "fr": "Créer un compte",
    "en": "Sign up",
    "sw": "Jisajili"
  },
  "Auth.LOGIN_FORGOT_PASSWORD_BUTTON": {
    "de": "Passwort vergessen?",
    "fr": "Mot de passe oublié ?",
    "en": "Forgot password?",
    "sw": "Umesahau nenosiri?"
  },
  "Auth.LOGIN_USE_PASSKEY_BUTTON": {
    "de": "Passkey verwenden",
    "fr": "Utiliser une clé d’accès",
    "en": "Use passkey",
    "sw": "Tumia Passkey"
  },
  "Auth.LOGIN_SOCIAL_GOOGLE": {
    "de": "Mit Google fortfahren",
    "fr": "Continuer avec Google",
    "en": "Continue with Google",
    "sw": "Endelea na Google"
  },
  "Auth.LOGIN_SOCIAL_MICROSOFT": {
    "de": "Mit Microsoft fortfahren",
    "fr": "Continuer avec Microsoft",
    "en": "Continue with Microsoft",
    "sw": "Endelea na Microsoft"
  },
  "Auth.MFA_TOTP_TITLE": {
    "de": "Authenticator-App (TOTP)",
    "fr": "Application d’authentification (TOTP)",
    "en": "Authenticator app (TOTP)",
    "sw": "Programu ya Authenticator (TOTP)"
  },
  "Auth.MFA_TOTP_DESCRIPTION": {
    "de": "Nutze eine App wie Google Authenticator oder Microsoft Authenticator, um Anmeldecodes zu erzeugen.",
    "fr": "Utilise une application comme Google Authenticator ou Microsoft Authenticator pour générer des codes de vérification.",
    "en": "Use an app like Google Authenticator or Microsoft Authenticator to generate verification codes.",
    "sw": "Tumia programu kama Google Authenticator au Microsoft Authenticator kutengeneza misimbo ya uthibitishaji."
  },
  "Auth.MFA_TOTP_ALREADY_ACTIVE": {
    "de": "Die Authenticator-App ist bereits aktiviert.",
    "fr": "L’application d’authentification est déjà activée.",
    "en": "The authenticator app is already active.",
    "sw": "Programu ya Authenticator tayari imewezeshwa."
  },
  "Auth.MFA_TOTP_DISABLE_CONFIRM": {
    "de": "Authenticator-App deaktivieren? Deine Anmeldung ist danach weniger geschützt.",
    "fr": "Désactiver l’application d’authentification ? Ton compte sera moins protégé.",
    "en": "Disable the authenticator app? Your account will be less secure afterwards.",
    "sw": "Je, unataka kuzima programu ya Authenticator? Akaunti yako itakuwa na ulinzi mdogo baada ya hapo."
  },
  "Auth.MFA_TOTP_STATUS_ACTIVE": {
    "de": "Aktiv",
    "fr": "Actif",
    "en": "Active",
    "sw": "Inatumika"
  },
  "Auth.MFA_TOTP_BUTTON_DISABLE": {
    "de": "Deaktivieren",
    "fr": "Désactiver",
    "en": "Disable",
    "sw": "Zima"
  },
  "Auth.MFA_TOTP_BUTTON_SETUP": {
    "de": "Authenticator-App einrichten",
    "fr": "Configurer l’application d’authentification",
    "en": "Set up authenticator app",
    "sw": "Sanidi programu ya Authenticator"
  },
  "Auth.MFA_TOTP_QR_TITLE": {
    "de": "Diesen QR-Code scannen",
    "fr": "Scanne ce code QR",
    "en": "Scan this QR code",
    "sw": "Changanua msimbo huu wa QR"
  },
  "Auth.MFA_TOTP_MANUAL_HINT": {
    "de": "Kannst du nicht scannen? Gib diesen Schlüssel manuell ein:",
    "fr": "Tu ne peux pas scanner ? Saisis cette clé manuellement :",
    "en": "Cannot scan? Enter this key manually:",
    "sw": "Huwezi kuchanganua? Ingiza ufunguo huu mwenyewe:"
  },
  "Auth.MFA_TOTP_CODE_LABEL": {
    "de": "Bestätigungscode (6 Stellen)",
    "fr": "Code de vérification (6 chiffres)",
    "en": "Verification code (6 digits)",
    "sw": "Msimbo wa uthibitishaji (tarakimu 6)"
  },
  "Auth.MFA_TOTP_VERIFY_BUTTON": {
    "de": "Bestätigen & aktivieren",
    "fr": "Vérifier et activer",
    "en": "Verify & activate",
    "sw": "Thibitisha na uwezeshe"
  },
  "Auth.MFA_TOTP_VERIFY_BUTTON_LOADING": {
    "de": "Wird geprüft…",
    "fr": "Vérification…",
    "en": "Verifying…",
    "sw": "Inathibitisha..."
  },
  "Auth.MFA_TOTP_CANCEL_BUTTON": {
    "de": "Abbrechen",
    "fr": "Annuler",
    "en": "Cancel",
    "sw": "Ghairi"
  },

  "Auth.MFA_RECOVERY_TITLE": {
    "de": "Recovery Codes",
    "fr": "Codes de récupération",
    "en": "Recovery codes",
    "sw": "Misimbo ya Urejesho (Recovery codes)"
  },
  "Auth.MFA_RECOVERY_DESCRIPTION": {
    "de": "Wenn du dein Gerät verlierst, sind diese Codes der einzige Weg, wieder Zugriff auf dein Konto zu bekommen.",
    "fr": "Si tu perds ton appareil, ces codes sont le seul moyen d’accéder à ton compte.",
    "en": "If you lose your device, these codes are the only way to access your account.",
    "sw": "Ukipoteza kifaa chako, misimbo hii ndiyo njia pekee ya kufikia akaunti yako."
  },
  "Auth.MFA_RECOVERY_VIEW_BUTTON": {
    "de": "Recovery Codes anzeigen/erzeugen",
    "fr": "Afficher/générer les codes de récupération",
    "en": "View / generate recovery codes",
    "sw": "Tazama / tengeneza misimbo ya urejesho"
  },
  "Auth.MFA_RECOVERY_WARNING": {
    "de": "Speichere diese Codes an einem sicheren Ort (z. B. im Passwortmanager). Jeder Code kann nur einmal verwendet werden.",
    "fr": "Enregistre ces codes dans un endroit sûr (par exemple dans un gestionnaire de mots de passe). Chaque code ne peut être utilisé qu’une seule fois.",
    "en": "Store these codes in a safe place (for example in a password manager). Each code can be used only once.",
    "sw": "Hifadhi misimbo hii mahali salama (kwa mfano kwenye meneja wa nenosiri). Kila msimbo unaweza kutumika mara moja tu."
  },
  "Auth.MFA_RECOVERY_COPY_TOOLTIP": {
    "de": "Kopieren",
    "fr": "Copier",
    "en": "Copy",
    "sw": "Nakili"
  },
  "Auth.MFA_RECOVERY_GENERATE_NEW": {
    "de": "Neue Codes generieren",
    "fr": "Générer de nouveaux codes",
    "en": "Generate new codes",
    "sw": "Tengeneza misimbo mipya"
  },
  "Auth.PASSKEYS_TITLE": {
    "de": "Passkeys",
    "fr": "Passkeys",
    "en": "Passkeys",
    "sw": "Passkeys"
  },
  "Auth.PASSKEYS_DESCRIPTION": {
    "de": "Verwende Passkeys für eine passwortlose Anmeldung auf diesem Gerät.",
    "fr": "Utilise des passkeys pour une connexion sans mot de passe sur cet appareil.",
    "en": "Use passkeys for passwordless sign-in on this device.",
    "sw": "Tumia Passkeys kuingia bila nenosiri kwenye kifaa hiki."
  },
  "Auth.PASSKEYS_DISABLED_PROJECT": {
    "de": "Passkeys sind für dieses Projekt deaktiviert.",
    "fr": "Les passkeys sont désactivés pour ce projet.",
    "en": "Passkeys are disabled for this project.",
    "sw": "Passkeys zimezimwa kwa mradi huu."
  },
  "Auth.PASSKEY_BROWSER_NOT_SUPPORTED": {
    "de": "Passkeys werden in diesem Browser nicht unterstützt.",
    "fr": "Les passkeys ne sont pas pris en charge dans ce navigateur.",
    "en": "Passkeys are not supported in this browser.",
    "sw": "Passkeys hazitumiki katika kivinjari hiki."
  },
  "Auth.PASSKEY_NOT_AVAILABLE_ENV": {
    "de": "Passkeys sind in dieser Umgebung nicht verfügbar.",
    "fr": "Les passkeys ne sont pas disponibles dans cet environnement.",
    "en": "Passkeys are not available in this environment.",
    "sw": "Passkeys hazipatikani katika mazingira haya."
  },

  "Auth.PASSKEY_NAME_LABEL": {
    "de": "Name des Passkeys",
    "fr": "Nom du passkey",
    "en": "Passkey name",
    "sw": "Jina la Passkey"
  },
  "Auth.PASSKEY_NAME_PLACEHOLDER": {
    "de": "z. B. MacBook, iPhone",
    "fr": "p. ex. MacBook, iPhone",
    "en": "e.g. MacBook, iPhone",
    "sw": "mf. MacBook, iPhone"
  },
  "Auth.PASSKEY_ADD_BUTTON": {
    "de": "Passkey hinzufügen",
    "fr": "Ajouter un passkey",
    "en": "Add passkey",
    "sw": "Ongeza Passkey"
  },
  "Auth.PASSKEY_ADD_BUTTON_LOADING": {
    "de": "Wird hinzugefügt…",
    "fr": "Ajout en cours…",
    "en": "Adding…",
    "sw": "Inaongeza..."
  },

  "Auth.PASSKEY_EXISTING_TITLE": {
    "de": "Vorhandene Passkeys",
    "fr": "Passkeys existants",
    "en": "Existing passkeys",
    "sw": "Passkeys zilizopo"
  },
  "Auth.PASSKEY_NONE": {
    "de": "Noch keine Passkeys registriert.",
    "fr": "Aucun passkey enregistré pour le moment.",
    "en": "No passkeys registered yet.",
    "sw": "Hakuna Passkeys zilizosajiliwa bado."
  },
  "Auth.PASSKEY_DEFAULT_NAME": {
    "de": "Passkey",
    "fr": "Passkey",
    "en": "Passkey",
    "sw": "Passkey"
  },
  "Auth.PASSKEY_LAST_USED_AT": {
    "de": "Zuletzt verwendet: {{value}}",
    "fr": "Dernière utilisation : {{value}}",
    "en": "Last used: {{value}}",
    "sw": "Imetumika mwisho: {{value}}"
  },
  "Auth.PASSKEY_CREATED_AT": {
    "de": "Erstellt: {{value}}",
    "fr": "Créé : {{value}}",
    "en": "Created: {{value}}",
    "sw": "Imeundwa: {{value}}"
  },
  "Auth.PASSKEY_DELETE_TOOLTIP": {
    "de": "Passkey für dieses Gerät löschen",
    "fr": "Supprimer le passkey pour cet appareil",
    "en": "Delete passkey for this device",
    "sw": "Futa Passkey ya kifaa hiki"
  },

  "Auth.PASSKEY_CREATE_SUCCESS": {
    "de": "Passkey wurde erfolgreich hinzugefügt.",
    "fr": "Le passkey a été ajouté avec succès.",
    "en": "Passkey added successfully.",
    "sw": "Passkey imeongezwa kwa mafanikio."
  },
  "Auth.PASSKEY_CREATE_FAILED": {
    "de": "Der Passkey konnte nicht hinzugefügt werden.",
    "fr": "Échec de l’ajout du passkey.",
    "en": "Could not add passkey.",
    "sw": "Haikuweza kuongeza Passkey."
  },
  "Auth.PASSKEY_DELETE_SUCCESS": {
    "de": "Passkey wurde gelöscht.",
    "fr": "Le passkey a été supprimé.",
    "en": "Passkey deleted.",
    "sw": "Passkey imefutwa."
  },
  "Auth.CURRENT_PASSWORD_LABEL": {
    "de": "Aktuelles Passwort",
    "fr": "Mot de passe actuel",
    "en": "Current password",
    "sw": "Nenosiri la sasa"
  },
  "Auth.NEW_PASSWORD_LABEL": {
    "de": "Neues Passwort",
    "fr": "Nouveau mot de passe",
    "en": "New password",
    "sw": "Nenosiri jipya"
  },
  "Auth.CHANGE_PASSWORD_BUTTON": {
    "de": "Passwort ändern",
    "fr": "Modifier le mot de passe",
    "en": "Change password",
    "sw": "Badilisha nenosiri"
  },
  "Auth.CHANGE_PASSWORD_BUTTON_LOADING": {
    "de": "Änderung läuft…",
    "fr": "Modification en cours…",
    "en": "Changing…",
    "sw": "Inabadilisha..."
  },
  "Auth.RESET_REQUEST_BUTTON": {
    "de": "Link zum Zurücksetzen senden",
    "fr": "Envoyer le lien de réinitialisation",
    "en": "Send reset link",
    "sw": "Tuma kiungo cha kuweka upya"
  },
  "Auth.RESET_REQUEST_BUTTON_LOADING": {
    "de": "Sende Link…",
    "fr": "Envoi du lien…",
    "en": "Sending link…",
    "sw": "Inatuma kiungo..."
  },
  "Auth.PASSWORD_SET_BUTTON": {
    "de": "Passwort setzen",
    "fr": "Définir le mot de passe",
    "en": "Set password",
    "sw": "Weka nenosiri"
  },
  "Auth.PASSWORD_SET_BUTTON_LOADING": {
    "de": "Passwort wird gesetzt…",
    "fr": "Définition du mot de passe…",
    "en": "Setting password…",
    "sw": "Inaweka nenosiri..."
  },
  "Auth.PASSWORD_SET_LOCAL_REQUIRED": {
    "de": "Bitte gib ein Passwort ein.",
    "fr": "Saisis un mot de passe.",
    "en": "Please enter a password.",
    "sw": "Tafadhali ingiza nenosiri."
  },
  "Auth.PASSWORD_RULES_HINT": {
    "de": "Mindestens 8 Zeichen, nicht nur Zahlen, kein gängiges Passwort.",
    "fr": "Au moins 8 caractères, pas uniquement des chiffres, pas un mot de passe courant.",
    "en": "At least 8 characters, not entirely numeric, not a commonly used password.",
    "sw": "Angalau herufi 8, si tarakimu tu, si nenosiri linalotumika sana."
  },
  "Auth.PASSWORD_TOO_SHORT_LOCAL": {
    "de": "Das Passwort muss mindestens 8 Zeichen lang sein.",
    "fr": "Le mot de passe doit contenir au moins 8 caractères.",
    "en": "The password must be at least 8 characters long.",
    "sw": "Nenosiri linahitajika kuwa na angalau herufi 8."
  },
  "Auth.PASSWORD_NUMERIC_LOCAL": {
    "de": "Das Passwort darf nicht nur aus Zahlen bestehen.",
    "fr": "Le mot de passe ne peut pas être uniquement composé de chiffres.",
    "en": "The password cannot be entirely numeric.",
    "sw": "Nenosiri haliwezi kuwa na tarakimu tu."
  },
  "Auth.PROFILE_LOAD_FAILED": {
    "de": "Profil konnte nicht geladen werden.",
    "fr": "Le profil n’a pas pu être chargé.",
    "en": "Profile could not be loaded.",
    "sw": "Wasifu haukuweza kupakiwa."
  },
  "Profile.UPDATE_SUCCESS": {
    "de": "Profil wurde erfolgreich aktualisiert.",
    "fr": "Le profil a été mis à jour avec succès.",
    "en": "Profile updated successfully.",
    "sw": "Wasifu umesasishwa kwa mafanikio."
  },
  "Profile.NAME_LABEL": {
    "de": "Name",
    "fr": "Nom",
    "en": "Name",
    "sw": "Jina"
  },
  "Profile.USERNAME_LABEL": {
    "de": "Benutzername",
    "fr": "Nom d’utilisateur",
    "en": "Username",
    "sw": "Jina la mtumiaji"
  },
  "Profile.FIRST_NAME_LABEL": {
    "de": "Vorname",
    "fr": "Prénom",
    "en": "First name",
    "sw": "Jina la kwanza"
  },
  "Profile.LAST_NAME_LABEL": {
    "de": "Nachname",
    "fr": "Nom",
    "en": "Last name",
    "sw": "Jina la ukoo"
  },
  "Profile.PRIVACY_SECTION_TITLE": {
    "de": "Datenschutz und Cookies",
    "fr": "Protection des données et cookies",
    "en": "Privacy and cookies",
    "sw": "Faragha na vidakuzi"
  },
  "Profile.ACCEPT_PRIVACY_LABEL": {
    "de": "Ich stimme der Datenschutzerklärung zu.",
    "fr": "J’accepte la déclaration de confidentialité.",
    "en": "I agree with the privacy statement.",
    "sw": "Nakubaliana na taarifa ya faragha."
  },
  "Profile.ACCEPT_COOKIES_LABEL": {
    "de": "Ich erlaube Komfort-Cookies.",
    "fr": "J’autorise les cookies de confort.",
    "en": "I allow convenience cookies.",
    "sw": "Ninaruhusu vidakuzi vya urahisi."
  },
  "Profile.PRIVACY_STATEMENT_TITLE": {
    "de": "Datenschutzerklärung",
    "fr": "Déclaration de confidentialité",
    "en": "Privacy statement",
    "sw": "Taarifa ya faragha"
  },
  "Profile.COOKIES_STATEMENT_TITLE": {
    "de": "Cookie-Richtlinie",
    "fr": "Politique relative aux cookies",
    "en": "Cookie statement",
    "sw": "Taarifa ya vidakuzi"
  },
  "Profile.STATEMENT_LOADING": {
    "de": "Statement wird geladen...",
    "fr": "Chargement du document...",
    "en": "Loading statement...",
    "sw": "Inapakia taarifa..."
  },
  "Profile.PRIVACY_STATEMENT_EMPTY": {
    "de": "Die Datenschutzerklärung ist derzeit nicht verfügbar.",
    "fr": "La déclaration de confidentialité n'est actuellement pas disponible.",
    "en": "Privacy statement is currently unavailable.",
    "sw": "Taarifa ya faragha haipatikani kwa sasa."
  },
  "Profile.COOKIES_STATEMENT_EMPTY": {
    "de": "Die Cookie-Richtlinie ist derzeit nicht verfügbar.",
    "fr": "La politique relative aux cookies n'est actuellement pas disponible.",
    "en": "Cookie statement is currently unavailable.",
    "sw": "Taarifa ya vidakuzi haipatikani kwa sasa."
  },
  "Profile.SAVE_BUTTON": {
    "de": "Speichern",
    "fr": "Enregistrer",
    "en": "Save",
    "sw": "Hifadhi"
  },
  "Profile.SAVE_BUTTON_LOADING": {
    "de": "Speichern…",
    "fr": "Enregistrement…",
    "en": "Saving…",
    "sw": "Inahifadhi..."
  },
  "Security.RECOVERY_LOGIN_WARNING": {
    "de": "Du hast dich mit einem Recovery-Code angemeldet. Bitte überprüfe deine Sicherheitseinstellungen, richte eine Passkey- oder Authenticator-App ein und generiere neue Recovery-Codes.",
    "fr": "Tu t’es connecté avec un code de récupération. Vérifie tes paramètres de sécurité, configure une clé d’accès ou une application d’authentification et génère de nouveaux codes de récupération.",
    "en": "You have signed in using a recovery code. Please review your security settings, set up a passkey or authenticator app, and generate new recovery codes.",
    "sw": "Umeingia kwa kutumia msimbo wa urejesho. Tafadhali kagua mipangilio yako ya usalama, sanidi Passkey au programu ya Authenticator, na utengeneze misimbo mipya ya urejesho."
  },
  "Security.SOCIAL_SECTION_TITLE": {
    "de": "Soziale Logins",
    "fr": "Connexions sociales",
    "en": "Social logins",
    "sw": "Kuingia kwa jamii"
  },
  "Security.SOCIAL_SECTION_DESCRIPTION": {
    "de": "Melde dich mit einem verknüpften Google- oder Microsoft-Konto an.",
    "fr": "Connecte-toi avec un compte Google ou Microsoft lié.",
    "en": "Sign in using a connected Google or Microsoft account.",
    "sw": "Ingia kwa kutumia akaunti iliyounganishwa ya Google au Microsoft."
  },
  "Auth.SOCIAL_LOGIN_FAILED": {
    "de": "Die Anmeldung bei Google oder Microsoft hat nicht geklappt. Versuche es noch einmal.",
    "fr": "La connexion avec Google ou Microsoft n’a pas abouti. Réessaie.",
    "en": "Signing in with Google or Microsoft did not work. Try again.",
    "sw": "Kuingia kwa Google au Microsoft hakukufaulu. Jaribu tena."
  },
  "Auth.MFA_TITLE": {
    "de": "Zusätzliche Bestätigung erforderlich",
    "fr": "Vérification supplémentaire requise",
    "en": "Additional verification required",
    "sw": "Uthibitishaji wa ziada unahitajika"
  },
  "Auth.MFA_USE_PASSKEY": {
    "de": "Passkey / Sicherheitsschlüssel verwenden",
    "fr": "Utiliser une clé d’accès / clé de sécurité",
    "en": "Use passkey / security key",
    "sw": "Tumia Passkey / Ufunguo wa usalama"
  },
  "Auth.MFA_CODE_LABEL": {
    "de": "Code",
    "fr": "Code",
    "en": "Code",
    "sw": "Msimbo"
  },
  "Auth.MFA_VERIFY": {
    "de": "Bestätigen",
    "fr": "Vérifier",
    "en": "Verify",
    "sw": "Thibitisha"
  },
  "Auth.MFA_NEED_HELP": {
    "de": "Ich brauche Hilfe",
    "fr": "J’ai besoin d’aide",
    "en": "I need help",
    "sw": "Ninahitaji msaada"
  },
  "Security.WEAK_LOGIN_WARNING": {
    "de": "Dein aktueller Login erfüllt nicht die empfohlenen Sicherheitsanforderungen. Bitte richte eine zusätzliche Sicherheitskomponente (Passkey oder Authenticator-App) ein und generiere Recovery-Codes.",
    "fr": "Ta connexion actuelle ne satisfait pas aux exigences de sécurité recommandées. Configure un facteur de sécurité supplémentaire (clé d’accès ou application d’authentification) et génère des codes de récupération.",
    "en": "Your current sign-in does not meet the recommended security requirements. Please set up an additional security factor (passkey or authenticator app) and generate recovery codes.",
    "sw": "Kuingia kwako kwa sasa hakukidhi mahitaji ya usalama yaliyopendekezwa. Tafadhali sanidi kipengele cha ziada cha usalama (Passkey au programu ya Authenticator) na utengeneze misimbo ya urejesho."
  },
  "Auth.MFA_HELP_REQUEST_FAILED": {
    "de": "Die Support-Anfrage konnte nicht gesendet werden. Bitte versuche es später erneut oder kontaktiere den Support direkt.",
    "fr": "La demande d'assistance n'a pas pu être envoyée. Réessaie plus tard ou contacte le support directement.",
    "en": "Could not send the support request. Please try again later or contact support directly.",
    "sw": "Haikuweza kutuma ombi la usaidizi. Tafadhali jaribu tena baadaye au wasiliana na usaidizi moja kwa moja."
  },
  "Auth.LOGIN_OTHER_METHODS_TITLE": {
    "de": "Andere Anmeldemethoden",
    "fr": "Autres méthodes de connexion",
    "en": "Other sign-in methods",
    "sw": "Mbinu zingine za kuingia"
  },
  "Auth.LOGIN_ACCOUNT_RECOVERY_TITLE": {
    "de": "Konto-Wiederherstellung",
    "fr": "Récupération de compte",
    "en": "Account recovery",
    "sw": "Urejesho wa akaunti"
  },
  "Support.RECOVERY_APPROVE_DIALOG_TITLE": {
    "de": "Kontowiederherstellung bestätigen",
    "fr": "Confirmer la récupération du compte",
    "en": "Confirm account recovery",
    "sw": "Thibitisha urejesho wa akaunti"
  },
  "Support.RECOVERY_APPROVE_CONFIRM_QUESTION": {
    "de": "Bist du sicher, dass du diese Wiederherstellungsanfrage bewilligen möchtest?",
    "fr": "Es-tu sûr de vouloir approuver cette demande de récupération ?",
    "en": "Are you sure you want to approve this recovery request?",
    "sw": "Una uhakika unataka kuidhinisha ombi hili la urejesho?"
  },
  "Support.RECOVERY_APPROVE_NOTE_LABEL": {
    "de": "Begründung für diese Entscheidung",
    "fr": "Raison de cette décision",
    "en": "Reason for this decision",
    "sw": "Sababu ya uamuzi huu"
  },
  "Support.RECOVERY_APPROVE_NOTE_HELP": {
    "de": "Beschreibe kurz, warum du diese Anfrage bewilligst.",
    "fr": "Décris brièvement pourquoi tu approuves cette demande.",
    "en": "Briefly describe why you are approving this request.",
    "sw": "Eleza kwa ufupi kwa nini unaidhinisha ombi hili."
  },
  "Auth.MFA_HELP_MESSAGE_LABEL": {
    "de": "Was ist passiert?",
    "fr": "Que s’est-il passé ?",
    "en": "What happened?",
    "sw": "Nini kilitokea?"
  },
  "Auth.MFA_HELP_SUBMIT": {
    "de": "Anfrage senden",
    "fr": "Envoyer la demande",
    "en": "Send request",
    "sw": "Tuma ombi"
  },

  "Support.RECOVERY_NOTE_LABEL": {
    "de": "Begründung für diese Entscheidung",
    "fr": "Raison de cette décision",
    "en": "Reason for this decision",
    "sw": "Sababu ya uamuzi huu"
  },
  "Support.RECOVERY_NOTE_HELP": {
    "de": "Beschreibe kurz, warum du diese Anfrage genehmigst oder ablehnst.",
    "fr": "Décris brièvement pourquoi tu approuves ou rejettes cette demande.",
    "en": "Briefly describe why you are approving or rejecting this request.",
    "sw": "Eleza kwa ufupi kwa nini unaidhinisha au kukataa ombi hili."
  },
  "Support.RECOVERY_REJECT_DIALOG_TITLE": {
    "de": "Konto-Wiederherstellung ablehnen",
    "fr": "Refuser la récupération de compte",
    "en": "Reject account recovery",
    "sw": "Kataa urejesho wa akaunti"
  },
  "Support.RECOVERY_REJECT_SUBMIT": {
    "de": "Anfrage ablehnen",
    "fr": "Refuser la demande",
    "en": "Reject request",
    "sw": "Kataa ombi"
  },
  "Support.CANCEL": {
    "de": "Abbrechen",
    "fr": "Annuler",
    "en": "Cancel",
    "sw": "Ghairi"
  },
  "Support.RECOVERY_REQUESTS_TITLE": {
    "de": "Anfragen zur Kontowiederherstellung",
    "fr": "Demandes de récupération de compte",
    "en": "Account recovery requests",
    "sw": "Maombi ya urejesho wa akaunti"
  },
  "Support.RECOVERY_REQUESTS_DESCRIPTION": {
    "de": "Benutzer, die die MFA nicht abschliessen können, können hier eine Anfrage stellen. Du kannst die Anfrage prüfen und anschliessend akzeptieren oder ablehnen.",
    "fr": "Les utilisateurs qui ne peuvent pas terminer la MFA peuvent envoyer ici une demande. Tu peux examiner la demande puis l’accepter ou la refuser.",
    "en": "Users who cannot complete MFA can submit a request here. You can review the request and then approve or reject it.",
    "sw": "Watumiaji ambao hawawezi kukamilisha MFA wanaweza kutuma ombi hapa. Unaweza kukagua ombi na kisha kulikubali au kulikataa."
  },
  "Support.RECOVERY_ACCESS_DENIED": {
    "de": "Dieses Konto hat keinen Zugriff auf die Support-Funktionen.",
    "en": "This account does not have access to support features.",
    "fr": "Ce compte n’a pas accès aux fonctions d’assistance.",
    "sw": "Akaunti hii haina ufikiaji wa vipengele vya usaidizi."
  },
  "Support.RECOVERY_REQUESTS_LOAD_FAILED": {
    "de": "Die Anfragen zur Kontowiederherstellung konnten nicht geladen werden.",
    "fr": "Impossible de charger les demandes de récupération de compte.",
    "en": "Failed to load account recovery requests.",
    "sw": "Imeshindwa kupakia maombi ya urejesho wa akaunti."
  },
  "Support.RECOVERY_FILTER_PENDING": {
    "de": "Offen",
    "fr": "Ouvertes",
    "en": "Open",
    "sw": "Wazi"
  },
  "Support.RECOVERY_FILTER_APPROVED": {
    "de": "Akzeptiert",
    "fr": "Acceptées",
    "en": "Approved",
    "sw": "Imeidhinishwa"
  },
  "Support.RECOVERY_FILTER_REJECTED": {
    "de": "Abgelehnt",
    "fr": "Refusées",
    "en": "Rejected",
    "sw": "Imekataliwa"
  },
  "Support.RECOVERY_REQUESTS_EMPTY": {
    "de": "Für diesen Filter liegen keine Anfragen vor.",
    "fr": "Aucune demande pour ce filtre.",
    "en": "No recovery requests for this filter.",
    "sw": "Hakuna maombi ya urejesho kwa kichujio hiki."
  },
  "Support.RECOVERY_COL_CREATED": {
    "de": "Erstellt",
    "fr": "Créée le",
    "en": "Created",
    "sw": "Imeundwa"
  },
  "Support.RECOVERY_USER": {
    "de": "Benutzer",
    "fr": "Utilisateur",
    "en": "User",
    "sw": "Mtumiaji"
  },
  "Support.RECOVERY_COL_STATUS": {
    "de": "Status",
    "fr": "Statut",
    "en": "Status",
    "sw": "Hali"
  },
  "Support.RECOVERY_COL_ACTIONS": {
    "de": "Aktionen",
    "fr": "Actions",
    "en": "Actions",
    "sw": "Vitendo"
  },
  "Support.RECOVERY_ACTION_REVIEW": {
    "de": "Prüfen",
    "fr": "Examiner",
    "en": "Review",
    "sw": "Kagua"
  },

  "Support.RECOVERY_REVIEW_DIALOG_TITLE": {
    "de": "Anfrage zur Kontowiederherstellung prüfen",
    "fr": "Examiner la demande de récupération de compte",
    "en": "Review recovery request",
    "sw": "Kagua ombi la urejesho"
  },
  "Support.RECOVERY_REVIEW_CREATED": {
    "de": "Angefragt am",
    "fr": "Demandée le",
    "en": "Requested at",
    "sw": "Imeombwa saa"
  },
  "Support.RECOVERY_REVIEW_MESSAGE": {
    "de": "Begründung des Benutzers",
    "fr": "Explication de l’utilisateur",
    "en": "User’s explanation",
    "sw": "Maelezo ya mtumiaji"
  },
  "Support.RECOVERY_NO_MESSAGE": {
    "de": "Keine Begründung angegeben.",
    "fr": "Aucune explication fournie.",
    "en": "No message provided.",
    "sw": "Hakuna ujumbe uliotolewa."
  },
  "Support.RECOVERY_APPROVE_SUBMIT": {
    "de": "Akzeptieren und Link senden",
    "fr": "Accepter et envoyer le lien",
    "en": "Approve and send link",
    "sw": "Idhinisha na utume kiungo"
  },
  "Support.RECOVERY_REQUEST_REJECT_FAILED": {
    "de": "Die Anfrage konnte nicht abgelehnt werden.",
    "fr": "La demande n’a pas pu être refusée.",
    "en": "Failed to reject the recovery request.",
    "sw": "Imeshindwa kukataa ombi la urejesho."
  },
  "Support.RECOVERY_REQUEST_APPROVE_FAILED": {
    "de": "Die Anfrage konnte nicht akzeptiert werden.",
    "fr": "La demande n’a pas pu être acceptée.",
    "en": "Failed to approve the recovery request.",
    "sw": "Imeshindwa kuidhinisha ombi la urejesho."
  },
  "Auth.MFA_IDENTIFIER_REQUIRED": {
    "de": "Bitte gib eine E-Mail-Adresse an.",
    "fr": "Indique une adresse e-mail.",
    "en": "Please provide an email address.",
    "sw": "Tafadhali toa anwani ya barua pepe."
  },
  "Auth.MFA_HELP_REQUESTED": {
    "de": "Deine Anfrage ist unterwegs.",
    "fr": "Ta demande est en route.",
    "en": "Your request is on its way.",
    "sw": "Ombi lako liko njiani."
  },
  "Support.RECOVERY_STATUS_pending": {
    "de": "Offen",
    "fr": "En attente",
    "en": "Pending",
    "sw": "Inasubiri"
  },
  "Support.RECOVERY_STATUS_approved": {
    "de": "Genehmigt",
    "fr": "Approuvée",
    "en": "Approved",
    "sw": "Imeidhinishwa"
  },
  "Support.RECOVERY_STATUS_rejected": {
    "de": "Abgelehnt",
    "fr": "Refusée",
    "en": "Rejected",
    "sw": "Imekataliwa"
  },
  "Support.RECOVERY_STATUS_completed": {
    "de": "Abgeschlossen",
    "fr": "Terminée",
    "en": "Completed",
    "sw": "Imekamilika"
  },
  "Support.RECOVERY_STATUS_expired": {
    "de": "Abgelaufen",
    "fr": "Expirée",
    "en": "Expired",
    "sw": "Muda umekwisha"
  },
  "Account.INVITATIONS_UNAVAILABLE": {
    "de": "Einladungen konnten nicht geladen werden. Die Einstellungen bleiben unverändert.",
    "en": "Invitations could not be loaded. Settings remain unchanged.",
    "fr": "Impossible de charger les invitations. Les paramètres restent inchangés.",
    "sw": "Mialiko haikuweza kupakiwa. Mipangilio haijabadilika."
  },
  "Account.INVITATIONS_DENIED": {
    "de": "Dieses Konto hat keinen Zugriff auf die Einladungseinstellungen.",
    "en": "This account does not have access to invitation settings.",
    "fr": "Ce compte n’a pas accès aux paramètres d’invitation.",
    "sw": "Akaunti hii haina ufikiaji wa mipangilio ya mialiko."
  },
  "Account.RETRY": {
    "de": "Erneut versuchen",
    "en": "Retry",
    "fr": "Réessayer",
    "sw": "Jaribu tena"
  },
  "Auth.AUTH_POLICY_FETCH_FAILED": {
    "de": "Die Authentifizierungsrichtlinie konnte nicht geladen werden.",
    "fr": "Impossible de charger la politique d'authentification.",
    "en": "Could not load authentication policy.",
    "sw": "Haikuweza kupakia sera ya uthibitishaji."
  },
  "Auth.AUTH_POLICY_UPDATE_FAILED": {
    "de": "Die Authentifizierungseinstellungen konnten nicht gespeichert werden.",
    "fr": "Impossible d'enregistrer les paramètres d'authentification.",
    "en": "Could not save authentication settings.",
    "sw": "Haikuweza kuhifadhi mipangilio ya uthibitishaji."
  },
  "Auth.AUTH_POLICY_SAVE_SUCCESS": {
    "de": "Die Authentifizierungseinstellungen wurden gespeichert.",
    "fr": "Les paramètres d'authentification ont été enregistrés.",
    "en": "Authentication settings saved.",
    "sw": "Mipangilio ya uthibitishaji imehifadhiwa."
  },
  "Auth.AUTH_FACTOR_TITLE": {
    "de": "Authentifizierungsanforderungen",
    "fr": "Exigences d'authentification",
    "en": "Authentication Requirements",
    "sw": "Mahitaji ya uthibitishaji"
  },
  "Auth.AUTH_FACTOR_HINT": {
    "de": "Lege fest, wie viele Authentifizierungsfaktoren mindestens für die Anmeldung erforderlich sind.",
    "fr": "Définis le nombre minimal de facteurs d'authentification requis pour la connexion.",
    "en": "Define the minimum number of authentication factors required for sign-in.",
    "sw": "Weka idadi ya chini ya vipengele vya uthibitishaji vinavyohitajika ili kuingia."
  },
  "Auth.ONE_FACTOR_LABEL": {
    "de": "Single-Factor-Authentifizierung erlauben",
    "fr": "Autoriser l'authentification à un facteur",
    "en": "Allow single-factor authentication",
    "sw": "Ruhusu uthibitishaji wa kipengele kimoja"
  },
  "Auth.TWO_FACTOR_LABEL": {
    "de": "Zwei-Faktor-Authentifizierung erzwingen",
    "fr": "Exiger l'authentification à deux facteurs",
    "en": "Require two-factor authentication",
    "sw": "Hitaji uthibitishaji wa vipengele viwili"
  },
  "Auth.AUTH_FACTOR_SAVE_SUCCESS": {
    "de": "Die Anforderung für Authentifizierungsfaktoren wurde gespeichert.",
    "fr": "L'exigence relative aux facteurs d'authentification a été enregistrée.",
    "en": "Factor requirement saved.",
    "sw": "Hitaji la vipengele vya uthibitishaji limehifadhiwa."
  },
  "Auth.REGISTRATION_METHODS_TITLE": {
    "de": "Registrierungsmethoden",
    "fr": "Méthodes d'inscription",
    "en": "Registration Methods",
    "sw": "Mbinu za kujisajili"
  },
  "Auth.REGISTRATION_METHODS_HINT": {
    "de": "Wähle aus, welche Registrierungs- und Einladungswege für diese App aktiv sind.",
    "fr": "Choisis quels flux d'inscription et d'invitation sont actifs pour cette application.",
    "en": "Choose which signup and invite flows are active for this app.",
    "sw": "Chagua njia zipi za kujisajili na za mwaliko zimewashwa kwa programu hii."
  },
  "Auth.ADMIN_INVITE_LABEL": {
    "de": "Admin-Einladung",
    "fr": "Invitation admin",
    "en": "Admin invite",
    "sw": "Mwaliko wa msimamizi"
  },
  "Auth.SIGNUP_ACCESS_CODE_LABEL": {
    "de": "Selbstregistrierung mit Zugangscode",
    "fr": "Auto-inscription avec code d'accès",
    "en": "Self-signup with access code",
    "sw": "Kujisajili mwenyewe kwa msimbo wa ufikiaji"
  },
  "Auth.SIGNUP_OPEN_LABEL": {
    "de": "Offene Selbstregistrierung",
    "fr": "Auto-inscription ouverte",
    "en": "Open self-signup",
    "sw": "Kujisajili mwenyewe kwa wazi"
  },
  "Auth.SIGNUP_EMAIL_DOMAIN_LABEL": {
    "de": "Selbstregistrierung per E-Mail-Domain",
    "fr": "Auto-inscription par domaine e-mail",
    "en": "Self-signup by email domain",
    "sw": "Kujisajili mwenyewe kwa domeni ya barua pepe"
  },
  "Auth.SIGNUP_QR_LABEL": {
    "de": "Selbstregistrierung per QR",
    "fr": "Auto-inscription par QR",
    "en": "Self-signup by QR",
    "sw": "Kujisajili mwenyewe kwa QR"
  },
  "Auth.EMAIL_DOMAIN_CURRENTLY_BLOCKED_HINT": {
    "de": "Die Registrierung per E-Mail-Domain ist aktiviert, bleibt aber gesperrt, bis mindestens eine erlaubte Domain gespeichert ist.",
    "fr": "L'inscription par domaine e-mail est activée, mais reste bloquée tant qu'au moins un domaine autorisé n'est pas enregistré.",
    "en": "Email-domain signup is enabled, but it stays blocked until at least one allowed domain is saved.",
    "sw": "Usajili wa domeni ya barua pepe umewashwa, lakini unabaki kuzuiwa hadi angalau domeni moja iliyoidhinishwa ihifadhiwe."
  },
  "Auth.ALLOWED_EMAIL_DOMAINS_TITLE": {
    "de": "Erlaubte E-Mail-Domains",
    "fr": "Domaines e-mail autorisés",
    "en": "Allowed Email Domains",
    "sw": "Domeni za barua pepe zinazoruhusiwa"
  },
  "Auth.ALLOWED_EMAIL_DOMAINS_CARD_HINT": {
    "de": "Nur Adressen aus diesen Domains dürfen die Registrierung per E-Mail-Domain verwenden.",
    "fr": "Seules les adresses de ces domaines peuvent utiliser l'inscription par domaine e-mail.",
    "en": "Only addresses from these domains can use email-domain sign-up.",
    "sw": "Ni anwani kutoka kwenye domeni hizi tu zinaweza kutumia kujisajili kwa domeni ya barua pepe."
  },
  "Auth.ALLOWED_EMAIL_DOMAINS_LABEL": {
    "de": "Erlaubte E-Mail-Domains",
    "fr": "Domaines e-mail autorisés",
    "en": "Allowed email domains",
    "sw": "Domeni za barua pepe zinazoruhusiwa"
  },
  "Auth.ALLOWED_EMAIL_DOMAINS_HINT": {
    "de": "Eine Domain pro Zeile, z. B. example.org. Du kannst das Feld vorübergehend leer lassen.",
    "fr": "Un domaine par ligne, p. ex. example.org. Tu peux laisser ce champ vide temporairement.",
    "en": "One domain per line, e.g. example.org. You can leave this empty temporarily.",
    "sw": "Domeni moja kwa kila mstari, kwa mfano example.org. Unaweza kuiacha tupu kwa muda."
  },
  "Auth.SIGNUP_QR_MANAGER_TITLE": {
    "de": "QR-Registrierung",
    "fr": "Inscription par QR",
    "en": "QR Signup",
    "sw": "Usajili wa QR"
  },
  "Auth.SIGNUP_QR_MANAGER_HINT": {
    "de": "Erzeuge und teile hier QR-Registrierungslinks.",
    "fr": "Génère et partage ici des liens d'inscription QR.",
    "en": "Generate and share QR signup links below.",
    "sw": "Tengeneza na ushiriki viungo vya usajili wa QR hapa chini."
  },
  "Auth.SIGNUP_QR_VALIDITY_TITLE": {
    "de": "QR-Registrierung Gültigkeit",
    "fr": "Validité de l'inscription QR",
    "en": "QR Signup Validity",
    "sw": "Uhalali wa usajili wa QR"
  },
  "Auth.SIGNUP_QR_VALIDITY_HINT": {
    "de": "Lege die Standard-Gültigkeit für neu erzeugte QR-Registrierungslinks fest.",
    "fr": "Définis la validité par défaut des nouveaux liens d'inscription QR générés.",
    "en": "Set the default validity for newly generated QR signup links.",
    "sw": "Weka muda wa kawaida wa uhalali wa viungo vipya vya usajili wa QR."
  },
  "Auth.SIGNUP_QR_EXPIRY_DAYS_LABEL": {
    "de": "QR-Registrierung gültig (Tage)",
    "fr": "Validité de l'inscription QR (jours)",
    "en": "QR signup validity (days)",
    "sw": "Uhalali wa usajili wa QR (siku)"
  },
  "Auth.SIGNUP_QR_EXPIRY_DAYS_HINT": {
    "de": "Standard-Gültigkeit für neu erzeugte QR-Registrierungslinks.",
    "fr": "Validité par défaut des nouveaux liens d'inscription QR générés.",
    "en": "Default validity for newly generated QR signup links.",
    "sw": "Muda wa kawaida wa uhalali wa viungo vipya vya usajili wa QR."
  },
  "Auth.SIGNUP_QR_CREATE_SUCCESS": {
    "de": "Ein neuer QR-Registrierungslink wurde erstellt.",
    "fr": "Un nouveau lien d'inscription QR a été créé.",
    "en": "New QR signup link created.",
    "sw": "Kiungo kipya cha usajili wa QR kimetengenezwa."
  },
  "Auth.SIGNUP_QR_CREATE_FAILED": {
    "de": "Der QR-Registrierungslink konnte nicht erstellt werden.",
    "fr": "Impossible de créer le lien d'inscription QR.",
    "en": "Could not create signup QR.",
    "sw": "Haikuweza kuunda QR ya usajili."
  },
  "Auth.SIGNUP_QR_ACCESS_TITLE": {
    "de": "Registrierungszugang",
    "fr": "Accès à l'inscription",
    "en": "Signup Access",
    "sw": "Ufikiaji wa usajili"
  },
  "Auth.SIGNUP_QR_LINK_LABEL": {
    "de": "Registrierungslink",
    "fr": "Lien d'inscription",
    "en": "Signup link",
    "sw": "Kiungo cha usajili"
  },
  "Auth.SIGNUP_QR_VALID_UNTIL": {
    "de": "Gültig bis",
    "fr": "Valable jusqu'au",
    "en": "Valid until",
    "sw": "Halali hadi"
  },
  "Auth.SIGNUP_QR_NEW_BUTTON": {
    "de": "Neuer QR-Code",
    "fr": "Nouveau code QR",
    "en": "New QR-Code",
    "sw": "Msimbo mpya wa QR"
  },
  "Auth.SIGNUP_QR_COPY_BUTTON": {
    "de": "Link kopieren",
    "fr": "Copier le lien",
    "en": "Copy Link",
    "sw": "Nakili kiungo"
  },
  "Auth.SIGNUP_QR_PDF_BUTTON": {
    "de": "Als PDF speichern",
    "fr": "Enregistrer en PDF",
    "en": "Save as PDF",
    "sw": "Hifadhi kama PDF"
  },
  "Auth.SIGNUP_QR_LINK_COPIED": {
    "de": "Der Registrierungslink wurde kopiert.",
    "fr": "Le lien d'inscription a été copié.",
    "en": "Signup link copied.",
    "sw": "Kiungo cha usajili kimenakiliwa."
  },
  "Auth.SIGNUP_QR_COPY_UNAVAILABLE": {
    "de": "Das Kopieren des Links ist in diesem Browser nicht verfügbar.",
    "fr": "La copie du lien n'est pas disponible dans ce navigateur.",
    "en": "Copying the link is not available in this browser.",
    "sw": "Kunakili kiungo hakupatikani katika kivinjari hiki."
  },
  "Auth.SIGNUP_QR_PDF_NOT_READY": {
    "de": "Das QR-Bild ist noch nicht bereit. Bitte versuche es erneut.",
    "fr": "L'image QR n'est pas encore prête. Réessaie.",
    "en": "The QR image is not ready yet. Please try again.",
    "sw": "Picha ya QR bado haijawa tayari. Tafadhali jaribu tena."
  },
  "Auth.SIGNUP_QR_PDF_BLOCKED": {
    "de": "Popup blockiert. Bitte erlaube Popups, um die QR-Karte als PDF zu speichern.",
    "fr": "Fenêtre contextuelle bloquée. Autorise les popups pour enregistrer la carte QR en PDF.",
    "en": "Popup blocked. Please allow popups to save the QR card as PDF.",
    "sw": "Dirisha ibukizi limezuiwa. Tafadhali ruhusu madirisha ibukizi ili kuhifadhi kadi ya QR kama PDF."
  },
  "Auth.SIGNUP_QR_PRINT_TITLE": {
    "de": "Registrierungszugang",
    "fr": "Accès à l'inscription",
    "en": "Sign-Up Access",
    "sw": "Ufikiaji wa kujisajili"
  },
  "Auth.SAVE_BUTTON_LOADING": {
    "de": "Speichern…",
    "fr": "Enregistrement…",
    "en": "Saving…",
    "sw": "Inahifadhi..."
  },
  "Common.YES": {
    "de": "Ja",
    "fr": "Oui",
    "en": "Yes",
    "sw": "Ndiyo"
  },
  "Common.NO": {
    "de": "Nein",
    "fr": "Non",
    "en": "No",
    "sw": "Hapana"
  },
  "Account.TITLE": {
    "de": "Konto & Verwaltung",
    "fr": "Compte et administration",
    "en": "Account & Administration",
    "sw": "Akaunti na Utawala"
  },
  "Account.PAGE_TITLE": {
    "de": "Konto",
    "fr": "Compte",
    "en": "Account",
    "sw": "Akaunti"
  },
  "Account.TAB_PROFILE": {
    "de": "Profil",
    "fr": "Profil",
    "en": "Profile",
    "sw": "Wasifu"
  },
  "Account.TAB_SECURITY": {
    "de": "Sicherheit",
    "fr": "Sécurité",
    "en": "Security",
    "sw": "Usalama"
  },
  "Account.TAB_USERS": {
    "de": "Benutzer",
    "fr": "Utilisateurs",
    "en": "Users",
    "sw": "Watumiaji"
  },
  "Account.TAB_INVITE": {
    "de": "Einladen",
    "fr": "Inviter",
    "en": "Invite",
    "sw": "Alika"
  },
  "Account.TAB_ACCESS_CODES": {
    "de": "Zugangscodes",
    "fr": "Codes d'accès",
    "en": "Access codes",
    "sw": "Misimbo ya ufikiaji"
  },
  "Account.TAB_SUPPORT": {
    "de": "Support",
    "fr": "Support",
    "en": "Support",
    "sw": "Usaidizi"
  },
  "Account.GROUP_MY_ACCOUNT": {
    "de": "Mein Konto",
    "fr": "Mon compte",
    "en": "My account",
    "sw": "Akaunti yangu"
  },
  "Account.GROUP_MANAGEMENT": {
    "de": "Verwaltung",
    "fr": "Administration",
    "en": "Management",
    "sw": "Usimamizi"
  },
  "Account.GROUP_HELP": {
    "de": "Hilfe",
    "fr": "Aide",
    "en": "Help",
    "sw": "Msaada"
  },
  "Account.GROUP_MORE": {
    "de": "Weitere",
    "fr": "Autres",
    "en": "More",
    "sw": "Zaidi"
  },
  "Account.ACCESS_CODES_HINT": {
    "de": "Verwalte Zugangscodes für die Selbstregistrierung.",
    "fr": "Gérer les codes d'accès pour l'auto-inscription.",
    "en": "Manage access codes for self-registration.",
    "sw": "Dhibiti misimbo ya ufikiaji kwa kujisajili mwenyewe."
  },

  "Auth.NOT_LOGGED_IN": {
    "de": "Benutzer nicht angemeldet.",
    "fr": "Utilisateur non connecté.",
    "en": "User not logged in.",
    "sw": "Mtumiaji hajaingia."
  },
  "Auth.INVITE_BUTTON": {
    "de": "Einladen",
    "fr": "Inviter",
    "en": "Invite",
    "sw": "Alika"
  },
  "Common.DELETE": {
    "de": "Löschen",
    "fr": "Supprimer",
    "en": "Delete",
    "sw": "Futa"
  },
  "Common.DELETE_FOR": {
    "de": "Löschen – {{name}}",
    "fr": "Supprimer – {{name}}",
    "en": "Delete – {{name}}",
    "sw": "Futa – {{name}}"
  },
  "Common.CANCEL": {
    "de": "Abbrechen",
    "fr": "Annuler",
    "en": "Cancel",
    "sw": "Ghairi"
  },
  "Common.CONFIRM": {
    "de": "Bestätigen",
    "fr": "Confirmer",
    "en": "Confirm",
    "sw": "Thibitisha"
  },
  "Common.SAVE": {
    "de": "Speichern",
    "fr": "Enregistrer",
    "en": "Save",
    "sw": "Hifadhi"
  },
  "Common.BACK": {
    "de": "Zurück",
    "fr": "Retour",
    "en": "Back",
    "sw": "Rudi"
  },
  "Common.OK": {
    "de": "OK",
    "fr": "OK",
    "en": "OK",
    "sw": "OK"
  },
  "Common.ERROR": {
    "de": "Fehler",
    "fr": "Erreur",
    "en": "Error",
    "sw": "Hata"
  },
  "Common.SUCCESS": {
    "de": "Erfolgreich",
    "fr": "Succès",
    "en": "Success",
    "sw": "Mafanikio"
  },
  "Common.LOADING": {
    "de": "Wird geladen…",
    "fr": "Chargement…",
    "en": "Loading…",
    "sw": "Inapakia..."
  },
  "Auth.SIGNUP_CONFIRM_TITLE": {
    "de": "Registrierung bestätigen",
    "fr": "Confirmer l'inscription",
    "en": "Confirm your registration",
    "sw": "Thibitisha usajili wako"
  },
  "Auth.SIGNUP_CONFIRM_SUBMIT": {
    "de": "Konto eröffnen",
    "fr": "Ouvrir le compte",
    "en": "Open account",
    "sw": "Fungua akaunti"
  },
  "Auth.SIGNUP_CONFIRM_SUBMITTING": {
    "de": "Wird bestätigt …",
    "fr": "Confirmation en cours…",
    "en": "Confirming…",
    "sw": "Inathibitisha…"
  },
  "Auth.PASSWORD_TOO_SHORT": {
    "de": "Das Passwort muss mindestens 8 Zeichen lang sein.",
    "fr": "Le mot de passe doit contenir au moins 8 caractères.",
    "en": "The password must be at least 8 characters long.",
    "sw": "Nenosiri linahitajika kuwa na angalau herufi 8."
  },
  "Auth.SIGNUP_REQUEST_NEW": {
    "de": "Neue Einladung anfordern",
    "fr": "Demander une nouvelle invitation",
    "en": "Request a new invitation",
    "sw": "Omba mwaliko mpya"
  },
  "Auth.PASSWORD_INVALID": {
    "de": "Das Passwort erfüllt die Sicherheitsanforderungen nicht.",
    "fr": "Le mot de passe ne respecte pas les exigences de sécurité.",
    "en": "The password does not meet the security requirements.",
    "sw": "Nenosiri halikidhi mahitaji ya usalama."
  },
  "Auth.PENDING_TOKEN_INVALID": {
    "de": "Dieser Bestätigungslink ist ungültig oder abgelaufen.",
    "fr": "Ce lien de confirmation est invalide ou expiré.",
    "en": "This confirmation link is invalid or expired.",
    "sw": "Kiungo hiki cha uthibitishaji si halali au kimemalizika muda."
  },
  "Auth.PENDING_TOKEN_EXPIRED": {
    "de": "Diese Einladung ist abgelaufen. Bitte fordere eine neue an.",
    "fr": "Cette invitation a expiré. Demandes-en une nouvelle.",
    "en": "This invitation has expired. Please request a new one.",
    "sw": "Mwaliko huu umemalizika muda. Tafadhali omba mpya."
  },
  "Auth.ACCESS_CODE_ALREADY_USED": {
    "de": "Der verwendete Zugangscode ist nicht mehr gültig.",
    "fr": "Le code d'accès utilisé n'est plus valide.",
    "en": "The access code used is no longer valid.",
    "sw": "Msimbo wa ufikiaji uliotumika hauwezi kutumika tena."
  },
  "Auth.QR_TOKEN_EXHAUSTED": {
    "de": "Dieser QR-Code wurde bereits vollständig genutzt.",
    "fr": "Ce QR-code a déjà été entièrement utilisé.",
    "en": "This QR code has already been fully used.",
    "sw": "Msimbo huu wa QR tayari umetumika kabisa."
  },
  "Auth.USER_ALREADY_EXISTS": {
    "de": "Für diese E-Mail-Adresse existiert bereits ein Konto. Bitte melde dich an.",
    "fr": "Un compte existe déjà pour cette adresse e-mail. Connecte-toi.",
    "en": "An account already exists for this email address. Please log in.",
    "sw": "Akaunti tayari ipo kwa anwani hii ya barua pepe. Tafadhali ingia."
  },

  "Auth.USER_LIST_FAILED": {
    "de": "Die Benutzerliste konnte nicht geladen werden.",
    "fr": "La liste des utilisateurs n'a pas pu être chargée.",
    "en": "The user list could not be loaded.",
    "sw": "Orodha ya watumiaji haikuweza kupakiwa."
  },
  "Auth.USER_DELETE_FAILED": {
    "de": "Der Benutzer konnte nicht gelöscht werden.",
    "fr": "L'utilisateur n'a pas pu être supprimé.",
    "en": "The user could not be deleted.",
    "sw": "Mtumiaji hakuweza kufutwa."
  },
  "Auth.USER_ROLE_UPDATE_FAILED": {
    "de": "Die Rolle des Benutzers konnte nicht aktualisiert werden.",
    "fr": "Le rôle de l'utilisateur n'a pas pu être mis à jour.",
    "en": "The user's role could not be updated.",
    "sw": "Jukumu la mtumiaji halikuweza kusasishwa."
  },
  "UserList.ROLE_UPDATE_SUCCESS": {
    "de": "Die Rolle wurde aktualisiert.",
    "fr": "Le rôle a été mis à jour.",
    "en": "Role updated.",
    "sw": "Jukumu limesasishwa."
  },
  "Auth.USER_SUPPORT_UPDATE_FAILED": {
    "de": "Der Support-Status des Benutzers konnte nicht aktualisiert werden.",
    "fr": "Le statut de support de l'utilisateur n'a pas pu être mis à jour.",
    "en": "The user's support status could not be updated.",
    "sw": "Hali ya usaidizi ya mtumiaji haikuweza kusasishwa."
  },
  "Auth.SIGNUP_QR_MAX_REDEMPTIONS_LABEL": {
    "de": "Max. Verwendungen",
    "fr": "Utilisations max.",
    "en": "Max redemptions",
    "sw": "Idadi ya juu ya matumizi"
  },
  "Auth.SIGNUP_QR_MAX_REDEMPTIONS_HINT": {
    "de": "Wie viele Personen dürfen sich mit demselben QR registrieren. Standard: 1.",
    "fr": "Combien de personnes peuvent s'inscrire avec le même QR. Par défaut : 1.",
    "en": "How many people may sign up with the same QR. Default: 1.",
    "sw": "Watu wangapi wanaweza kujisajili na QR sawa. Chaguo-msingi: 1."
  },
  "Auth.ACCESS_CODE_SINGLE_USE_TITLE": {
    "de": "Zugangscode: Einmalverwendung",
    "fr": "Code d'accès : usage unique",
    "en": "Access Code Single-Use",
    "sw": "Msimbo wa Ufikiaji: Matumizi ya Mara Moja"
  },
  "Auth.ACCESS_CODE_SINGLE_USE_HINT": {
    "de": "Wenn aktiviert, kann jeder Zugangscode nur einmal eingelöst werden. Empfohlen.",
    "fr": "Lorsqu'activé, chaque code d'accès ne peut être utilisé qu'une seule fois. Recommandé.",
    "en": "When enabled, each access code can be redeemed only once. Recommended.",
    "sw": "Ikiwa imewashwa, kila msimbo wa ufikiaji unaweza kutumika mara moja tu. Inapendekezwa."
  },
  "Auth.ACCESS_CODE_SINGLE_USE_TOGGLE": {
    "de": "Codes sind einmalig verwendbar",
    "fr": "Codes à usage unique",
    "en": "Codes are single-use",
    "sw": "Misimbo ni ya matumizi ya mara moja"
  },
  "Auth.ACCESS_CODE_SINGLE_USE_SAVE_SUCCESS": {
    "de": "Zugangscode-Richtlinie gespeichert.",
    "fr": "Politique de code d'accès enregistrée.",
    "en": "Access code policy saved.",
    "sw": "Sera ya msimbo wa ufikiaji imehifadhiwa."
  },
  // The dialog "confirm it is you" before a sensitive change (UCM-AUTH-30).
  "Auth.REAUTH_TITLE": {
    "de": "Bestätige, dass du es bist",
    "fr": "Confirme que c’est bien toi",
    "en": "Confirm it’s you",
    "sw": "Thibitisha kuwa ni wewe"
  },
  "Auth.REAUTH_SUBTITLE": {
    "de": "Gib dein Passwort ein, um fortzufahren.",
    "fr": "Saisis ton mot de passe pour continuer.",
    "en": "Enter your password to continue.",
    "sw": "Ingiza nenosiri lako ili kuendelea."
  },
  "Auth.REAUTH_FAILED": {
    "de": "Das Passwort stimmt nicht.",
    "fr": "Le mot de passe n’est pas correct.",
    "en": "The password is not correct.",
    "sw": "Nenosiri si sahihi."
  },
  "Auth.REAUTH_ERROR": {
    "de": "Das Bestätigen hat nicht geklappt. Versuche es noch einmal.",
    "fr": "La confirmation a échoué. Réessaie.",
    "en": "Confirming did not work. Try again.",
    "sw": "Uthibitisho haukufaulu. Jaribu tena."
  },
  "Auth.REAUTH_MAIL_HINT": {
    "de": "Wir schicken dir einen Code an {{email}}.",
    "fr": "Nous t’envoyons un code à {{email}}.",
    "en": "We send you a code at {{email}}.",
    "sw": "Tunakutumia msimbo kwa {{email}}."
  },
  "Auth.REAUTH_CODE_SENT": {
    "de": "Der Code an {{email}} ist unterwegs.",
    "fr": "Le code envoyé à {{email}} est en route.",
    "en": "The code to {{email}} is on its way.",
    "sw": "Msimbo kwa {{email}} uko njiani."
  },
  "Auth.REAUTH_MAIL_CODE_LABEL": {
    "de": "Code aus der E-Mail",
    "fr": "Code reçu par e-mail",
    "en": "Code from the email",
    "sw": "Msimbo kutoka kwa barua pepe"
  },
  "Auth.REAUTH_APP_HINT": {
    "de": "Gib den Code aus deiner Authenticator-App ein.",
    "fr": "Saisis le code de ton application d’authentification.",
    "en": "Enter the code from your authenticator app.",
    "sw": "Ingiza msimbo kutoka kwenye programu yako ya uthibitishaji."
  },
  "Auth.REAUTH_APP_CODE_LABEL": {
    "de": "Code aus der App",
    "fr": "Code de l’application",
    "en": "Code from the app",
    "sw": "Msimbo wa programu"
  },
  "Auth.REAUTH_PASSKEY_HINT": {
    "de": "Bestätige mit deinem Passkey, um fortzufahren.",
    "fr": "Confirme avec ton passkey pour continuer.",
    "en": "Confirm with your passkey to continue.",
    "sw": "Thibitisha kwa passkey yako ili kuendelea."
  },
  "Auth.REAUTH_CODE_WRONG": {
    "de": "Der Code stimmt nicht.",
    "fr": "Le code n’est pas correct.",
    "en": "The code is not correct.",
    "sw": "Msimbo si sahihi."
  },
  "Auth.REAUTH_CODE_EXPIRED": {
    "de": "Der Code gilt nicht mehr. Sende dir mit «Neuen Code senden» einen neuen.",
    "fr": "Le code n’est plus valable. Demande-en un nouveau avec « Envoyer un nouveau code ».",
    "en": "The code is no longer valid. Use “Send new code” to get a new one.",
    "sw": "Msimbo hauna uhalali tena. Tumia “Tuma msimbo mpya” kupata mpya."
  },
  "Auth.REAUTH_TOO_MANY": {
    "de": "Zu viele Versuche. Versuche es später noch einmal.",
    "fr": "Trop de tentatives. Réessaie plus tard.",
    "en": "Too many attempts. Try again later.",
    "sw": "Majaribio mengi mno. Jaribu tena baadaye."
  },
  "Auth.REAUTH_SEND_FAILED": {
    "de": "Der Code konnte nicht gesendet werden. Versuche es später noch einmal.",
    "fr": "Le code n’a pas pu être envoyé. Réessaie plus tard.",
    "en": "The code could not be sent. Try again later.",
    "sw": "Msimbo haukuweza kutumwa. Jaribu tena baadaye."
  },
  "Auth.REAUTH_CONTINUE": {
    "de": "Weiter",
    "fr": "Continuer",
    "en": "Continue",
    "sw": "Endelea"
  },
  "Auth.REAUTH_SEND_CODE": {
    "de": "Code senden",
    "fr": "Envoyer le code",
    "en": "Send code",
    "sw": "Tuma msimbo"
  },
  "Auth.REAUTH_NEW_CODE": {
    "de": "Neuen Code senden",
    "fr": "Envoyer un nouveau code",
    "en": "Send new code",
    "sw": "Tuma msimbo mpya"
  },
  "Auth.REAUTH_WITH_PASSWORD": {
    "de": "Mit Passwort bestätigen",
    "fr": "Confirmer avec le mot de passe",
    "en": "Confirm with password",
    "sw": "Thibitisha kwa nenosiri"
  },
  "Auth.REAUTH_WITH_MAIL": {
    "de": "Mit Code per E-Mail bestätigen",
    "fr": "Confirmer avec un code par e-mail",
    "en": "Confirm with a code by email",
    "sw": "Thibitisha kwa msimbo wa barua pepe"
  },
  "Auth.REAUTH_WITH_APP": {
    "de": "Mit Authenticator-App bestätigen",
    "fr": "Confirmer avec l’application d’authentification",
    "en": "Confirm with authenticator app",
    "sw": "Thibitisha kwa programu ya uthibitishaji"
  },
  "Auth.REAUTH_WITH_PASSKEY": {
    "de": "Mit Passkey bestätigen",
    "fr": "Confirmer avec un passkey",
    "en": "Confirm with passkey",
    "sw": "Thibitisha kwa passkey"
  },
  "Auth.REAUTH_WITH_RECOVERY": {
    "de": "Mit Wiederherstellungscode bestätigen",
    "fr": "Confirmer avec un code de récupération",
    "en": "Confirm with recovery code",
    "sw": "Thibitisha kwa msimbo wa urejesho"
  },
  "Auth.REAUTH_RECOVERY_HINT": {
    "de": "Gib einen deiner Wiederherstellungscodes ein.",
    "fr": "Saisis l’un de tes codes de récupération.",
    "en": "Enter one of your recovery codes.",
    "sw": "Ingiza mmoja wa misimbo yako ya urejesho."
  },
  "Auth.REAUTH_RECOVERY_CODE_LABEL": {
    "de": "Wiederherstellungscode",
    "fr": "Code de récupération",
    "en": "Recovery code",
    "sw": "Msimbo wa urejesho"
  },
  "Auth.REAUTH_NONE_TITLE": {
    "de": "Bestätigen nicht möglich",
    "fr": "Confirmation impossible",
    "en": "Confirming is not possible",
    "sw": "Kuthibitisha hakuwezekani"
  },
  "Auth.REAUTH_NONE_TEXT": {
    "de": "Dein Konto hat weder ein Passwort noch eine bestätigte E-Mail-Adresse. Bitte die Verwaltung der App um Hilfe.",
    "fr": "Ton compte n’a ni mot de passe ni adresse e-mail confirmée. Demande de l’aide à l’administration de l’application.",
    "en": "Your account has neither a password nor a confirmed email address. Ask the administration of the app for help.",
    "sw": "Akaunti yako haina nenosiri wala anwani ya barua pepe iliyothibitishwa. Omba msaada kwa usimamizi wa programu."
  },
  "Auth.REAUTH_CLOSE": {
    "de": "Schliessen",
    "fr": "Fermer",
    "en": "Close",
    "sw": "Funga"
  },

  "UserList.DELETE_CONFIRM": {
    "de": "Möchtest du diesen Benutzer wirklich löschen?",
    "fr": "Veux-tu vraiment supprimer cet utilisateur ?",
    "en": "Are you sure you want to delete this user?",
    "sw": "Je, una uhakika unataka kumfuta mtumiaji huyu?"
  },
  "Common.OPERATION_FAILED": {
    "de": "Vorgang fehlgeschlagen.",
    "fr": "L’opération a échoué.",
    "en": "Operation failed.",
    "sw": "Uendeshaji umeshindwa."
  },
  "UserList.NEW": {
    "de": "Neu",
    "fr": "Nouveau",
    "en": "New",
    "sw": "Mpya"
  },
  "UserList.SUCCESSFUL_LOGIN": {
    "de": "Erfolgreiche Anmeldung",
    "fr": "Connexion réussie",
    "en": "Successful Login",
    "sw": "Kuingia kwa mafanikio"
  },
  "UserList.ROLE": {
    "de": "Rolle",
    "fr": "Rôle",
    "en": "Role",
    "sw": "Jukumu"
  },
  "Common.ACTIONS": {
    "de": "Aktionen",
    "fr": "Actions",
    "en": "Actions",
    "sw": "Vitendo"
  },
  "UserList.LAST_LOGIN": {
    "de": "Letzte Anmeldung",
    "en": "Last sign-in",
    "fr": "Dernière connexion",
    "sw": "Mara ya mwisho kuingia"
  },
  "UserList.DETAILS": {
    "de": "Details",
    "en": "Details",
    "fr": "Détails",
    "sw": "Maelezo"
  },
  "UserList.SORT_ASCENDING": {
    "de": "{{label}}: aufsteigend sortiert",
    "en": "{{label}}: sorted ascending",
    "fr": "{{label}} : tri croissant",
    "sw": "{{label}}: imepangwa kwa mpangilio wa kupanda"
  },
  "UserList.SORT_DESCENDING": {
    "de": "{{label}}: absteigend sortiert",
    "en": "{{label}}: sorted descending",
    "fr": "{{label}} : tri décroissant",
    "sw": "{{label}}: imepangwa kwa mpangilio wa kushuka"
  },
  "UserList.TITLE": {
    "de": "Alle Benutzer",
    "fr": "Tous les utilisateurs",
    "en": "All Users",
    "sw": "Watumiaji wote"
  },
  "Common.SEARCH": {
    "de": "Suche",
    "fr": "Rechercher",
    "en": "Search",
    "sw": "Tafuta"
  },
  "UserList.SEARCH_PLACEHOLDER": {
    "de": "Benutzer suchen...",
    "fr": "Rechercher des utilisateurs...",
    "en": "Search users...",
    "sw": "Tafuta watumiaji..."
  },
  "UserList.NO_USERS": {
    "de": "Keine Benutzer gefunden.",
    "fr": "Aucun utilisateur trouvé.",
    "en": "No users found.",
    "sw": "Hakuna watumiaji waliopatikana."
  },
  "UserList.ROWS_PER_PAGE": {
    "de": "Zeilen pro Seite:",
    "fr": "Lignes par page :",
    "en": "Rows per page:",
    "sw": "Safu kwa ukurasa:"
  },
  "UserList.DISPLAYED_ROWS": {
    "de": "{{from}}–{{to}} von {{count}}",
    "fr": "{{from}}–{{to}} sur {{count}}",
    "en": "{{from}}–{{to}} of {{count}}",
    "sw": "{{from}}–{{to}} ya {{count}}"
  },
  "UserList.DISPLAYED_ROWS_MORE_THAN": {
    "de": "{{from}}–{{to}} von mehr als {{to}}",
    "fr": "{{from}}–{{to}} sur plus de {{to}}",
    "en": "{{from}}–{{to}} of more than {{to}}",
    "sw": "{{from}}–{{to}} ya zaidi ya {{to}}"
  },
  "Auth.INVITE_SENT_SUCCESS": {
    "de": "Einladung gesendet.",
    "fr": "Invitation envoyée.",
    "en": "Invitation sent.",
    "sw": "Mwaliko umetumwa."
  },
  "Auth.INVITE_TITLE": {
    "de": "Neuen Benutzer einladen",
    "fr": "Inviter un nouvel utilisateur",
    "en": "Invite a new user",
    "sw": "Mwalike mtumiaji mpya"
  },
  "Account.BULK_INVITE_NO_EMAILS": {
    "de": "Keine gültigen E-Mail-Adressen in der CSV-Datei gefunden.",
    "fr": "Aucune adresse e-mail valide trouvée dans le fichier CSV.",
    "en": "No valid email addresses found in CSV.",
    "sw": "Hakuna anwani halali za barua pepe zilizopatikana kwenye CSV."
  },
  "Account.BULK_INVITE_PARSE_FAILED": {
    "de": "CSV-Datei konnte nicht gelesen werden.",
    "fr": "Impossible de lire le fichier CSV.",
    "en": "Could not read CSV file.",
    "sw": "Imeshindikana kusoma faili ya CSV."
  },
  "Account.BULK_INVITE_DONE": {
    "de": "{{ok}} / {{total}} Einladungen gesendet.",
    "fr": "{{ok}} / {{total}} invitations envoyées.",
    "en": "{{ok}} / {{total}} invites sent.",
    "sw": "Mialiko {{ok}} / {{total}} imetumwa."
  },
  "Account.BULK_INVITE_TITLE": {
    "de": "Masseneinladung per CSV",
    "fr": "Invitations groupées par CSV",
    "en": "Bulk Invite via CSV",
    "sw": "Mialiko ya wingi kupitia CSV"
  },
  "Account.BULK_INVITE_HINT": {
    "de": "CSV-Datei mit E-Mail-Adressen hochladen. Header \"email\" wird unterstützt.",
    "fr": "Téléverse un fichier CSV contenant des adresses e-mail. L’en-tête \"email\" est pris en charge.",
    "en": "Upload a CSV file containing email addresses. Header \"email\" is supported.",
    "sw": "Pakia faili ya CSV yenye anwani za barua pepe. Kichwa \"email\" kinatumika."
  },
  "Account.BULK_INVITE_UPLOAD": {
    "de": "CSV hochladen",
    "fr": "Téléverser un CSV",
    "en": "Upload CSV",
    "sw": "Pakia CSV"
  },
  "Account.BULK_INVITE_SEND": {
    "de": "Einladungen senden",
    "fr": "Envoyer les invitations",
    "en": "Send Invites",
    "sw": "Tuma mialiko"
  },
  "Account.BULK_INVITE_COUNT": {
    "de": "{{count}} E-Mail-Adressen geladen",
    "fr": "{{count}} adresses e-mail chargées",
    "en": "{{count}} emails loaded",
    "sw": "Anwani {{count}} za barua pepe zimepakiwa"
  },
  "Common.STATUS": {
    "de": "Status",
    "fr": "Statut",
    "en": "Status",
    "sw": "Hali"
  },
  "Common.DETAILS": {
    "de": "Details",
    "fr": "Détails",
    "en": "Details",
    "sw": "Maelezo"
  },
  "Account.BULK_INVITE_PROGRESS": {
    "de": "{{done}} / {{total}} verarbeitet",
    "fr": "{{done}} / {{total}} traitées",
    "en": "{{done}} / {{total}} processed",
    "sw": "{{done}} / {{total}} zimechakatwa"
  },
  "Account.BULK_INVITE_SUCCESS_COUNT": {
    "de": "{{count}} erfolgreich",
    "fr": "{{count}} réussies",
    "en": "{{count}} successful",
    "sw": "{{count}} zimefaulu"
  },

  "Auth.field.email.invalid": {
    "de": "Bitte gib eine gültige E-Mail-Adresse ein.",
    "fr": "Saisis une adresse e-mail valide.",
    "en": "Enter a valid email address.",
    "sw": "Weka anwani sahihi ya barua pepe."
  },
  "Auth.field.email.required": {
    "de": "Bitte gib eine E-Mail-Adresse ein.",
    "fr": "Saisis une adresse e-mail.",
    "en": "Enter an email address.",
    "sw": "Weka anwani ya barua pepe."
  },
  "Auth.field.password.invalid": {
    "de": "Bitte gib ein gültiges Passwort ein.",
    "fr": "Saisis un mot de passe valide.",
    "en": "Enter a valid password.",
    "sw": "Weka nenosiri sahihi."
  },
  "Auth.field.password.required": {
    "de": "Bitte gib ein Passwort ein.",
    "fr": "Saisis un mot de passe.",
    "en": "Enter a password.",
    "sw": "Weka nenosiri."
  },
  "Auth.field.new_password.invalid": {
    "de": "Bitte gib ein gültiges neues Passwort ein.",
    "fr": "Saisis un nouveau mot de passe valide.",
    "en": "Enter a valid new password.",
    "sw": "Weka nenosiri jipya sahihi."
  },
  "Auth.field.new_password.required": {
    "de": "Bitte gib ein neues Passwort ein.",
    "fr": "Saisis un nouveau mot de passe.",
    "en": "Enter a new password.",
    "sw": "Weka nenosiri jipya."
  },
  "Auth.field.current_password.invalid": {
    "de": "Bitte gib dein aktuelles Passwort korrekt ein.",
    "fr": "Saisis correctement ton mot de passe actuel.",
    "en": "Enter your current password correctly.",
    "sw": "Weka nenosiri lako la sasa kwa usahihi."
  },
  "Auth.field.current_password.required": {
    "de": "Bitte gib dein aktuelles Passwort ein.",
    "fr": "Saisis ton mot de passe actuel.",
    "en": "Enter your current password.",
    "sw": "Weka nenosiri lako la sasa."
  },
  "Auth.field.key.invalid": {
    "de": "Bitte gib einen gültigen Schlüssel ein.",
    "fr": "Saisis une clé valide.",
    "en": "Enter a valid key.",
    "sw": "Weka ufunguo sahihi."
  },
  "Auth.field.key.required": {
    "de": "Bitte gib einen Schlüssel ein.",
    "fr": "Saisis une clé.",
    "en": "Enter a key.",
    "sw": "Weka ufunguo."
  },
  "Auth.field.code.invalid": {
    "de": "Bitte gib einen gültigen Code ein.",
    "fr": "Saisis un code valide.",
    "en": "Enter a valid code.",
    "sw": "Weka msimbo sahihi."
  },
  "Auth.field.code.required": {
    "de": "Bitte gib einen Code ein.",
    "fr": "Saisis un code.",
    "en": "Enter a code.",
    "sw": "Weka msimbo."
  },
  "Auth.field.credential.invalid": {
    "de": "Bitte verwende eine gültige Sicherheitsmethode.",
    "fr": "Utilise une méthode de sécurité valide.",
    "en": "Use a valid security method.",
    "sw": "Tumia njia sahihi ya usalama."
  },
  "Auth.field.credential.required": {
    "de": "Bitte verwende eine Sicherheitsmethode.",
    "fr": "Utilise une méthode de sécurité.",
    "en": "Use a security method.",
    "sw": "Tumia njia ya usalama."
  },
  "Auth.field.name.invalid": {
    "de": "Bitte gib einen gültigen Namen ein.",
    "fr": "Saisis un nom valide.",
    "en": "Enter a valid name.",
    "sw": "Weka jina sahihi."
  },
  "Auth.field.name.required": {
    "de": "Bitte gib einen Namen ein.",
    "fr": "Saisis un nom.",
    "en": "Enter a name.",
    "sw": "Weka jina."
  },
  "Auth.field.mode.invalid": {
    "de": "Bitte wähle eine gültige Anmeldemethode.",
    "fr": "Sélectionne un mode d'inscription valide.",
    "en": "Choose a valid sign-up method.",
    "sw": "Chagua njia sahihi ya kujisajili."
  },
  "Auth.field.mode.required": {
    "de": "Bitte wähle eine Anmeldemethode.",
    "fr": "Sélectionne un mode d'inscription.",
    "en": "Choose a sign-up method.",
    "sw": "Chagua njia ya kujisajili."
  },
  "Auth.field.access_code.invalid": {
    "de": "Bitte gib einen gültigen Zugangscode ein.",
    "fr": "Saisis un code d'accès valide.",
    "en": "Enter a valid access code.",
    "sw": "Weka msimbo sahihi wa ufikiaji."
  },
  "Auth.field.access_code.required": {
    "de": "Bitte gib einen Zugangscode ein.",
    "fr": "Saisis un code d'accès.",
    "en": "Enter an access code.",
    "sw": "Weka msimbo wa ufikiaji."
  },
  "Auth.field.registration_context_token.invalid": {
    "de": "Bitte verwende einen gültigen Registrierungslink.",
    "fr": "Utilise un lien d'inscription valide.",
    "en": "Use a valid registration link.",
    "sw": "Tumia kiungo sahihi cha usajili."
  },
  "Auth.field.registration_context_token.required": {
    "de": "Bitte verwende einen Registrierungslink.",
    "fr": "Utilise un lien d'inscription.",
    "en": "Use a registration link.",
    "sw": "Tumia kiungo cha usajili."
  },
  "Auth.field.registration_context.invalid": {
    "de": "Die Registrierungsdaten sind ungültig.",
    "de_informal": "Die Registrierungsdaten sind ungültig.",
    "fr": "Les données d'inscription sont invalides.",
    "en": "The registration data is invalid.",
    "sw": "Data ya usajili si sahihi."
  },
  "Auth.field.registration_context.required": {
    "de": "Bitte gib die Registrierungsdaten an.",
    "fr": "Indique les données d'inscription.",
    "en": "Provide the registration data.",
    "sw": "Weka data ya usajili."
  },
  "Auth.field.turnstile_token.invalid": {
    "de": "Bitte bestätige die Sicherheitsprüfung erneut.",
    "fr": "Recommence la vérification de sécurité.",
    "en": "Complete the security check again.",
    "sw": "Kamilisha ukaguzi wa usalama tena."
  },
  "Auth.field.turnstile_token.required": {
    "de": "Bitte bestätige die Sicherheitsprüfung.",
    "fr": "Confirme la vérification de sécurité.",
    "en": "Complete the security check.",
    "sw": "Kamilisha ukaguzi wa usalama."
  },
  "Auth.field.token.invalid": {
    "de": "Bitte verwende einen gültigen Bestätigungstoken.",
    "fr": "Utilise un jeton de confirmation valide.",
    "en": "Use a valid confirmation token.",
    "sw": "Tumia tokeni sahihi ya uthibitishaji."
  },
  "Auth.field.token.required": {
    "de": "Bitte gib den Bestätigungstoken an.",
    "fr": "Indique le jeton de confirmation.",
    "en": "Provide the confirmation token.",
    "sw": "Weka tokeni ya uthibitishaji."
  },
  "Auth.field.first_name.invalid": {
    "de": "Bitte gib einen gültigen Vornamen ein.",
    "fr": "Saisis un prénom valide.",
    "en": "Enter a valid first name.",
    "sw": "Weka jina la kwanza sahihi."
  },
  "Auth.field.first_name.required": {
    "de": "Bitte gib deinen Vornamen ein.",
    "fr": "Saisis ton prénom.",
    "en": "Enter your first name.",
    "sw": "Weka jina lako la kwanza."
  },
  "Auth.field.last_name.invalid": {
    "de": "Bitte gib einen gültigen Nachnamen ein.",
    "fr": "Saisis un nom de famille valide.",
    "en": "Enter a valid last name.",
    "sw": "Weka jina la mwisho sahihi."
  },
  "Auth.field.last_name.required": {
    "de": "Bitte gib deinen Nachnamen ein.",
    "fr": "Saisis ton nom de famille.",
    "en": "Enter your last name.",
    "sw": "Weka jina lako la mwisho."
  },
  "Auth.field.accepted_privacy_statement.invalid": {
    "de": "Bitte bestätige die Datenschutzerklärung.",
    "fr": "Confirme la déclaration de confidentialité.",
    "en": "Confirm the privacy statement.",
    "sw": "Thibitisha taarifa ya faragha."
  },
  "Auth.field.accepted_privacy_statement.required": {
    "de": "Bitte bestätige die Datenschutzerklärung.",
    "fr": "Confirme la déclaration de confidentialité.",
    "en": "Confirm the privacy statement.",
    "sw": "Thibitisha taarifa ya faragha."
  },
  "Auth.field.accepted_convenience_cookies.invalid": {
    "de": "Die Cookie-Einstellung ist ungültig.",
    "de_informal": "Die Cookie-Einstellung ist ungültig.",
    "fr": "Le choix des cookies est invalide.",
    "en": "The cookie preference is invalid.",
    "sw": "Chaguo la vidakuzi si sahihi."
  },
  "Auth.field.accepted_convenience_cookies.required": {
    "de": "Bitte gib deine Cookie-Einstellung an.",
    "fr": "Indique ton choix de cookies.",
    "en": "Provide your cookie preference.",
    "sw": "Weka chaguo lako la vidakuzi."
  },
  "Auth.field.expires_minutes.invalid": {
    "de": "Bitte gib eine gültige Ablaufzeit ein.",
    "fr": "Saisis une durée de validité valide.",
    "en": "Enter a valid expiry period.",
    "sw": "Weka muda sahihi wa kuisha."
  },
  "Auth.field.expires_minutes.required": {
    "de": "Bitte gib eine Ablaufzeit an.",
    "fr": "Indique une durée de validité.",
    "en": "Provide an expiry period.",
    "sw": "Weka muda wa kuisha."
  },
  "Auth.field.max_redemptions.invalid": {
    "de": "Bitte gib eine gültige Anzahl von Einlösungen ein.",
    "fr": "Saisis un nombre de validations valide.",
    "en": "Enter a valid redemption count.",
    "sw": "Weka idadi sahihi ya matumizi."
  },
  "Auth.field.max_redemptions.required": {
    "de": "Bitte gib die maximale Anzahl von Einlösungen an.",
    "fr": "Indique le nombre maximal de validations.",
    "en": "Provide the maximum redemption count.",
    "sw": "Weka idadi ya juu ya matumizi."
  },
  "Auth.field.signup_qr_expiry_days.invalid": {
    "de": "Bitte gib eine gültige QR-Gültigkeitsdauer ein.",
    "fr": "Saisis une durée de validité QR valide.",
    "en": "Enter a valid QR validity period.",
    "sw": "Weka muda sahihi wa QR."
  },
  "Auth.field.signup_qr_expiry_days.required": {
    "de": "Bitte gib die QR-Gültigkeitsdauer an.",
    "fr": "Indique la durée de validité QR.",
    "en": "Provide the QR validity period.",
    "sw": "Weka muda wa QR."
  },
  "Auth.field.allowed_email_domains.invalid": {
    "de": "Bitte gib gültige E-Mail-Domains ein.",
    "fr": "Saisis des domaines e-mail valides.",
    "en": "Enter valid email domains.",
    "sw": "Weka vikoa sahihi vya barua pepe."
  },
  "Auth.field.allowed_email_domains.required": {
    "de": "Bitte gib die erlaubten E-Mail-Domains an.",
    "fr": "Indique les domaines e-mail autorisés.",
    "en": "Provide the allowed email domains.",
    "sw": "Weka vikoa vinavyoruhusiwa vya barua pepe."
  },
  "Auth.field.required_auth_factor_count.invalid": {
    "de": "Bitte wähle eine gültige Anzahl von Sicherheitsfaktoren.",
    "fr": "Sélectionne un nombre de facteurs de sécurité valide.",
    "en": "Choose a valid number of security factors.",
    "sw": "Chagua idadi sahihi ya vipengele vya usalama."
  },
  "Auth.field.required_auth_factor_count.required": {
    "de": "Bitte wähle die Anzahl der Sicherheitsfaktoren.",
    "fr": "Sélectionne le nombre de facteurs de sécurité.",
    "en": "Choose the number of security factors.",
    "sw": "Chagua idadi ya vipengele vya usalama."
  },
  "Auth.field.allow_admin_invite.invalid": {
    "de": "Diese Einstellung für Admin-Einladungen ist ungültig.",
    "de_informal": "Diese Einstellung für Admin-Einladungen ist ungültig.",
    "fr": "Ce paramètre d'invitation administrateur est invalide.",
    "en": "This admin-invite setting is invalid.",
    "sw": "Mpangilio huu wa mialiko ya msimamizi si sahihi."
  },
  "Auth.field.allow_admin_invite.required": {
    "de": "Bitte gib die Einstellung für Admin-Einladungen an.",
    "fr": "Indique le paramètre d'invitation administrateur.",
    "en": "Provide the admin-invite setting.",
    "sw": "Toa mpangilio wa mialiko ya msimamizi."
  },
  "Auth.field.allow_self_signup_access_code.invalid": {
    "de": "Diese Einstellung für die Registrierung per Zugangscode ist ungültig.",
    "de_informal": "Diese Einstellung für die Registrierung per Zugangscode ist ungültig.",
    "fr": "Ce paramètre d'inscription par code d'accès est invalide.",
    "en": "This access-code sign-up setting is invalid.",
    "sw": "Mpangilio huu wa kujisajili kwa msimbo wa ufikiaji si sahihi."
  },
  "Auth.field.allow_self_signup_access_code.required": {
    "de": "Bitte gib die Einstellung für die Registrierung per Zugangscode an.",
    "fr": "Indique le paramètre d'inscription par code d'accès.",
    "en": "Provide the access-code sign-up setting.",
    "sw": "Toa mpangilio wa kujisajili kwa msimbo wa ufikiaji."
  },
  "Auth.field.allow_self_signup_open.invalid": {
    "de": "Diese Einstellung für die offene Registrierung ist ungültig.",
    "de_informal": "Diese Einstellung für die offene Registrierung ist ungültig.",
    "fr": "Ce paramètre d'inscription ouverte est invalide.",
    "en": "This open sign-up setting is invalid.",
    "sw": "Mpangilio huu wa kujisajili wazi si sahihi."
  },
  "Auth.field.allow_self_signup_open.required": {
    "de": "Bitte gib die Einstellung für die offene Registrierung an.",
    "fr": "Indique le paramètre d'inscription ouverte.",
    "en": "Provide the open sign-up setting.",
    "sw": "Toa mpangilio wa kujisajili wazi."
  },
  "Auth.field.allow_self_signup_email_domain.invalid": {
    "de": "Diese Einstellung für die Registrierung per E-Mail-Domain ist ungültig.",
    "de_informal": "Diese Einstellung für die Registrierung per E-Mail-Domain ist ungültig.",
    "fr": "Ce paramètre d'inscription par domaine e-mail est invalide.",
    "en": "This email-domain sign-up setting is invalid.",
    "sw": "Mpangilio huu wa kujisajili kwa domeni ya barua pepe si sahihi."
  },
  "Auth.field.allow_self_signup_email_domain.required": {
    "de": "Bitte gib die Einstellung für die Registrierung per E-Mail-Domain an.",
    "fr": "Indique le paramètre d'inscription par domaine e-mail.",
    "en": "Provide the email-domain sign-up setting.",
    "sw": "Toa mpangilio wa kujisajili kwa domeni ya barua pepe."
  },
  "Auth.field.allow_self_signup_qr.invalid": {
    "de": "Diese Einstellung für die QR-Registrierung ist ungültig.",
    "de_informal": "Diese Einstellung für die QR-Registrierung ist ungültig.",
    "fr": "Ce paramètre d'inscription par QR est invalide.",
    "en": "This QR sign-up setting is invalid.",
    "sw": "Mpangilio huu wa kujisajili kwa QR si sahihi."
  },
  "Auth.field.allow_self_signup_qr.required": {
    "de": "Bitte gib die Einstellung für die QR-Registrierung an.",
    "fr": "Indique le paramètre d'inscription par QR.",
    "en": "Provide the QR sign-up setting.",
    "sw": "Toa mpangilio wa kujisajili kwa QR."
  },
  "Auth.field.message.invalid": {
    "de": "Bitte gib eine gültige Nachricht ein.",
    "fr": "Saisis un message valide.",
    "en": "Enter a valid message.",
    "sw": "Weka ujumbe sahihi."
  },
  "Auth.field.message.required": {
    "de": "Bitte gib eine Nachricht ein.",
    "fr": "Saisis un message.",
    "en": "Enter a message.",
    "sw": "Weka ujumbe."
  },
  "Auth.field.support_note.invalid": {
    "de": "Bitte gib eine gültige Supportnotiz ein.",
    "fr": "Saisis une note de support valide.",
    "en": "Enter a valid support note.",
    "sw": "Weka dokezo sahihi la usaidizi."
  },
  "Auth.field.support_note.required": {
    "de": "Bitte gib eine Supportnotiz ein.",
    "fr": "Saisis une note de support.",
    "en": "Enter a support note.",
    "sw": "Weka dokezo la usaidizi."
  },

  // Raw backend auth error codes (allauth-headless + Django password validators).
  // Keyed by the exact code string so the existing `t(err.code)` call sites resolve
  // as a drop-in, without any component change. See AUTH-2.
  "email_password_mismatch": {
    "de": "E-Mail-Adresse oder Passwort stimmt nicht.",
    "fr": "Adresse e-mail ou mot de passe incorrect.",
    "en": "Email address or password is incorrect.",
    "sw": "Barua pepe au nenosiri sio sahihi."
  },
  "username_password_mismatch": {
    "de": "Benutzername oder Passwort ist falsch.",
    "fr": "Nom d'utilisateur ou mot de passe incorrect.",
    "en": "Username or password is incorrect.",
    "sw": "Jina la mtumiaji au nenosiri sio sahihi."
  },
  "phone_password_mismatch": {
    "de": "Telefonnummer oder Passwort ist falsch.",
    "fr": "Numéro de téléphone ou mot de passe incorrect.",
    "en": "Phone number or password is incorrect.",
    "sw": "Nambari ya simu au nenosiri sio sahihi."
  },
  "too_many_login_attempts": {
    "de": "Zu viele fehlgeschlagene Anmeldeversuche. Bitte versuche es später erneut.",
    "fr": "Trop de tentatives de connexion échouées. Réessaie plus tard.",
    "en": "Too many failed login attempts. Please try again later.",
    "sw": "Majaribio mengi ya kuingia yameshindwa. Tafadhali jaribu tena baadaye."
  },
  "invalid_login": {
    "de": "Ungültige Anmeldedaten.",
    "fr": "Données de connexion invalides.",
    "en": "Invalid login credentials.",
    "sw": "Taarifa za kuingia si sahihi."
  },
  "account_inactive": {
    "de": "Dieses Konto ist derzeit inaktiv.",
    "fr": "Ce compte est actuellement inactif.",
    "en": "This account is currently inactive.",
    "sw": "Akaunti hii haitumiki kwa sasa."
  },
  "enter_current_password": {
    "de": "Das aktuelle Passwort ist falsch.",
    "fr": "Le mot de passe actuel est incorrect.",
    "en": "The current password is incorrect.",
    "sw": "Nenosiri la sasa si sahihi."
  },
  "password_too_short": {
    "de": "Das Passwort muss mindestens 8 Zeichen lang sein.",
    "fr": "Le mot de passe doit contenir au moins 8 caractères.",
    "en": "The password must be at least 8 characters long.",
    "sw": "Nenosiri linahitajika kuwa na angalau herufi 8."
  },
  "password_too_common": {
    "de": "Dieses Passwort ist zu gängig und leicht zu erraten.",
    "fr": "Ce mot de passe est trop courant et facile à deviner.",
    "en": "This password is too common and easy to guess.",
    "sw": "Nenosiri hili linatumika sana na ni rahisi kubashiri."
  },
  "password_entirely_numeric": {
    "de": "Das Passwort darf nicht nur aus Zahlen bestehen.",
    "fr": "Le mot de passe ne peut pas être uniquement composé de chiffres.",
    "en": "The password cannot be entirely numeric.",
    "sw": "Nenosiri haliwezi kuwa na tarakimu tu."
  },
  "password_too_similar": {
    "de": "Das Passwort ist deinen persönlichen Daten zu ähnlich.",
    "fr": "Le mot de passe est trop similaire à tes informations personnelles.",
    "en": "The password is too similar to your personal information.",
    "sw": "Nenosiri linafanana sana na taarifa zako binafsi."
  },
  "incorrect_code": {
    "de": "Der eingegebene Code ist falsch.",
    "fr": "Le code saisi est incorrect.",
    "en": "The code you entered is incorrect.",
    "sw": "Msimbo uliouweka si sahihi."
  },
  "Auth.PROVIDER_TRANSITION": {
    "de": "Die Anmeldung erfolgt bei {{provider}}. Danach geht es hier weiter.",
    "fr": "La connexion se poursuit auprès de {{provider}}. Tu reviendras ici ensuite.",
    "en": "Sign-in continues with {{provider}}. You’ll return here afterwards.",
    "sw": "Kuingia kunaendelea kupitia {{provider}}. Utarudi hapa baadaye."
  },
  "Auth.TERMS_PRIVACY_PREFIX": {
    "de": "Ich akzeptiere die ",
    "fr": "J’accepte les ",
    "en": "I accept the ",
    "sw": "Ninakubali "
  },
  "Auth.TERMS_LINK_LABEL": {
    "de": "Nutzungsbedingungen",
    "fr": "conditions d’utilisation",
    "en": "terms of use",
    "sw": "masharti ya matumizi"
  },
  "Auth.TERMS_PRIVACY_AND": {
    "de": " und die ",
    "fr": " et la ",
    "en": " and the ",
    "sw": " na "
  },
  "Auth.PRIVACY_LINK_LABEL": {
    "de": "Datenschutzerklärung",
    "fr": "politique de confidentialité",
    "en": "privacy statement",
    "sw": "taarifa ya faragha"
  },
  "Auth.TERMS_PRIVACY_SUFFIX": {
    "de": ".",
    "fr": ".",
    "en": ".",
    "sw": "."
  },
  "Auth.PRIVACY_REQUIRED_LABEL": {
    "de": "Ich akzeptiere die",
    "fr": "J’accepte la",
    "en": "I accept the",
    "sw": "Ninakubali"
  },
  "Auth.CONVENIENCE_COOKIES_LABEL": {
    "de": "Komfort-Cookies erlauben (optional)",
    "fr": "Autoriser les cookies de confort (facultatif)",
    "en": "Allow convenience cookies (optional)",
    "sw": "Ruhusu vidakuzi vya urahisi (hiari)"
  },
  "Auth.PROFILE_NAME_REQUIRED": {
    "de": "Bitte gib deinen Vor- und Nachnamen an.",
    "fr": "Indique ton prénom et ton nom.",
    "en": "Please enter your first and last name.",
    "sw": "Tafadhali weka jina lako la kwanza na la mwisho."
  },
  "Auth.TERMS_PRIVACY_REQUIRED": {
    "de": "Bitte akzeptiere die Nutzungsbedingungen und die Datenschutzerklärung.",
    "fr": "Accepte les conditions d’utilisation et la politique de confidentialité.",
    "en": "Please accept the terms of use and the privacy statement.",
    "sw": "Tafadhali kubali masharti ya matumizi na taarifa ya faragha."
  },
  "Auth.TERMS_REQUIRED": {
    "de": "Bitte akzeptiere die Nutzungsbedingungen.",
    "fr": "Accepte les conditions d’utilisation.",
    "en": "Please accept the terms of use.",
    "sw": "Tafadhali kubali masharti ya matumizi."
  },
  "Auth.PRIVACY_REQUIRED": {
    "de": "Bitte akzeptiere die Datenschutzerklärung.",
    "fr": "Accepte la politique de confidentialité.",
    "en": "Please accept the privacy statement.",
    "sw": "Tafadhali kubali taarifa ya faragha."
  },
  "Auth.TERMS_LOAD_FAILED": {
    "de": "Die aktuellen Nutzungsbedingungen konnten nicht geladen werden.",
    "fr": "Les conditions d’utilisation actuelles n’ont pas pu être chargées.",
    "en": "The current terms of use could not be loaded.",
    "sw": "Masharti ya sasa ya matumizi hayakuweza kupakiwa."
  },
  "Auth.TERMS_ACCEPTANCE_FAILED": {
    "de": "Die Zustimmung zu den Nutzungsbedingungen konnte nicht gespeichert werden.",
    "fr": "L’acceptation des conditions d’utilisation n’a pas pu être enregistrée.",
    "en": "Your acceptance of the terms of use could not be saved.",
    "sw": "Kukubali kwako masharti ya matumizi hakukuweza kuhifadhiwa."
  },
  "Auth.TERMS_VERSION_CHANGED": {
    "de": "Die Nutzungsbedingungen wurden aktualisiert. Bitte akzeptiere die aktuelle Fassung.",
    "fr": "Les conditions d’utilisation ont été mises à jour. Accepte la version actuelle.",
    "en": "The terms of use have been updated. Please accept the current version.",
    "sw": "Masharti ya matumizi yamesasishwa. Tafadhali kubali toleo la sasa."
  },

  "Auth.CONNECTIONS_LIST_FAILED": {
    "de": "Die verbundenen Konten konnten nicht geladen werden.",
    "fr": "Les comptes liés n’ont pas pu être chargés.",
    "en": "The connected accounts could not be loaded.",
    "sw": "Akaunti zilizounganishwa hazikuweza kupakiwa."
  },
  "Auth.SOCIAL_DISCONNECT_FAILED": {
    "de": "Die Verbindung konnte nicht getrennt werden.",
    "fr": "La connexion n’a pas pu être retirée.",
    "en": "The connection could not be removed.",
    "sw": "Muunganisho haukuweza kuondolewa."
  },

  // The "My account" page (UCM-AUTH-21): its own texts, addressing the person with du / tu.
  "MyAccount.TITLE": {
    "de": "Mein Konto",
    "fr": "Mon compte",
    "en": "My account",
    "sw": "Akaunti yangu"
  },
  "MyAccount.NOT_SIGNED_IN": {
    "de": "Du bist nicht angemeldet.",
    "fr": "Tu n’es pas connecté.",
    "en": "You are not signed in.",
    "sw": "Hujaingia."
  },
  "MyAccount.GROUP_PROFILE": {
    "de": "Profil",
    "fr": "Profil",
    "en": "Profile",
    "sw": "Wasifu"
  },
  "MyAccount.GROUP_SIGN_IN": {
    "de": "Anmeldung",
    "fr": "Connexion",
    "en": "Sign-in",
    "sw": "Kuingia"
  },
  "MyAccount.GROUP_SETTINGS": {
    "de": "Einstellungen",
    "fr": "Réglages",
    "en": "Settings",
    "sw": "Mipangilio"
  },
  "MyAccount.GROUP_APP": {
    "de": "Weiteres",
    "fr": "Autres",
    "en": "More",
    "sw": "Zaidi"
  },
  "MyAccount.ROW_PASSWORD": {
    "de": "Passwort",
    "fr": "Mot de passe",
    "en": "Password",
    "sw": "Nenosiri"
  },
  "MyAccount.ROW_TWO_FACTOR": {
    "de": "Bestätigung in zwei Schritten",
    "fr": "Validation en deux étapes",
    "en": "Two-step confirmation",
    "sw": "Uthibitisho wa hatua mbili"
  },
  "MyAccount.ROW_PASSKEYS": {
    "de": "Passkeys",
    "fr": "Passkeys",
    "en": "Passkeys",
    "sw": "Passkeys"
  },
  "MyAccount.ROW_NOTIFICATIONS": {
    "de": "Benachrichtigungen",
    "fr": "Notifications",
    "en": "Notifications",
    "sw": "Arifa"
  },
  "MyAccount.ROW_PRIVACY": {
    "de": "Datenschutz",
    "fr": "Protection des données",
    "en": "Privacy",
    "sw": "Faragha"
  },
  "MyAccount.LIST_AND": {
    "de": "und",
    "fr": "et",
    "en": "and",
    "sw": "na"
  },
  "MyAccount.STATE_LOADING": {
    "de": "Wird geladen…",
    "fr": "Chargement…",
    "en": "Loading…",
    "sw": "Inapakia…"
  },
  "MyAccount.STATE_UNAVAILABLE": {
    "de": "Nicht geladen",
    "fr": "Non chargé",
    "en": "Not loaded",
    "sw": "Haijapakiwa"
  },
  "MyAccount.LOAD_FAILED": {
    "de": "Das konnte nicht geladen werden.",
    "fr": "Le chargement a échoué.",
    "en": "This could not be loaded.",
    "sw": "Haikuweza kupakiwa."
  },
  "MyAccount.RETRY": {
    "de": "Nochmals versuchen",
    "fr": "Réessayer",
    "en": "Try again",
    "sw": "Jaribu tena"
  },
  "MyAccount.CANCEL": {
    "de": "Abbrechen",
    "fr": "Annuler",
    "en": "Cancel",
    "sw": "Ghairi"
  },
  "MyAccount.CLOSE": {
    "de": "Schliessen",
    "fr": "Fermer",
    "en": "Close",
    "sw": "Funga"
  },
  "MyAccount.SAVE": {
    "de": "Speichern",
    "fr": "Enregistrer",
    "en": "Save",
    "sw": "Hifadhi"
  },
  "MyAccount.SAVED": {
    "de": "Gespeichert",
    "fr": "Enregistré",
    "en": "Saved",
    "sw": "Imehifadhiwa"
  },
  "MyAccount.FIRST_NAME": {
    "de": "Vorname",
    "fr": "Prénom",
    "en": "First name",
    "sw": "Jina la kwanza"
  },
  "MyAccount.LAST_NAME": {
    "de": "Nachname",
    "fr": "Nom",
    "en": "Last name",
    "sw": "Jina la ukoo"
  },
  "MyAccount.PASSWORD_CURRENT": {
    "de": "Aktuelles Passwort",
    "fr": "Mot de passe actuel",
    "en": "Current password",
    "sw": "Nenosiri la sasa"
  },
  "MyAccount.PASSWORD_NEW": {
    "de": "Neues Passwort",
    "fr": "Nouveau mot de passe",
    "en": "New password",
    "sw": "Nenosiri jipya"
  },
  "MyAccount.PASSWORD_SHOW": {
    "de": "Passwort anzeigen",
    "fr": "Afficher le mot de passe",
    "en": "Show password",
    "sw": "Onyesha nenosiri"
  },
  "MyAccount.PASSWORD_HIDE": {
    "de": "Passwort verbergen",
    "fr": "Masquer le mot de passe",
    "en": "Hide password",
    "sw": "Ficha nenosiri"
  },
  "MyAccount.PASSWORD_RULE_LENGTH": {
    "de": "Mindestens {{min}} Zeichen",
    "fr": "Au moins {{min}} caractères",
    "en": "At least {{min}} characters",
    "sw": "Angalau herufi {{min}}"
  },
  "MyAccount.PASSWORD_RULE_DIGITS": {
    "de": "Nicht nur Zahlen",
    "fr": "Pas seulement des chiffres",
    "en": "Not only digits",
    "sw": "Si tarakimu tu"
  },
  "MyAccount.PASSWORD_CURRENT_MISSING": {
    "de": "Gib dein aktuelles Passwort ein.",
    "fr": "Saisis ton mot de passe actuel.",
    "en": "Enter your current password.",
    "sw": "Weka nenosiri lako la sasa."
  },
  "MyAccount.PASSWORD_RULE_MET": {
    "de": "erfüllt",
    "fr": "respectée",
    "en": "met",
    "sw": "imetimizwa"
  },
  "MyAccount.PASSWORD_RULE_UNMET": {
    "de": "noch nicht erfüllt",
    "fr": "pas encore respectée",
    "en": "not met yet",
    "sw": "bado haijatimizwa"
  },
  "MyAccount.PASSWORD_CHANGE_FAILED": {
    "de": "Dein Passwort konnte nicht geändert werden. Prüfe deine Eingaben und versuche es noch einmal.",
    "fr": "Ton mot de passe n’a pas pu être modifié. Vérifie ta saisie et réessaie.",
    "en": "Your password could not be changed. Check your entries and try again.",
    "sw": "Nenosiri lako halikuweza kubadilishwa. Kagua ulichoandika na ujaribu tena."
  },
  "MyAccount.NAME_SAVE_FAILED": {
    "de": "Dein Name konnte nicht gespeichert werden. Versuche es noch einmal.",
    "fr": "Ton nom n’a pas pu être enregistré. Réessaie.",
    "en": "Your name could not be saved. Try again.",
    "sw": "Jina lako halikuweza kuhifadhiwa. Jaribu tena."
  },
  "MyAccount.PASSWORD_CHANGED": {
    "de": "Passwort geändert",
    "fr": "Mot de passe modifié",
    "en": "Password changed",
    "sw": "Nenosiri limebadilishwa"
  },
  "MyAccount.PASSWORD_SAVED": {
    "de": "Passwort gespeichert",
    "fr": "Mot de passe enregistré",
    "en": "Password saved",
    "sw": "Nenosiri limehifadhiwa"
  },
  "MyAccount.PASSWORD_NONE": {
    "de": "Keines",
    "fr": "Aucun",
    "en": "None",
    "sw": "Hakuna"
  },
  "MyAccount.PASSWORD_GOOGLE_ONLY": {
    "de": "Du meldest dich mit Google an. Mit einem Passwort kommst du auch ohne Google ins Konto.",
    "fr": "Tu te connectes avec Google. Avec un mot de passe, tu accèdes aussi à ton compte sans Google.",
    "en": "You sign in with Google. With a password you can also get into your account without Google.",
    "sw": "Unaingia kwa Google. Ukiwa na nenosiri, unaweza pia kuingia kwenye akaunti yako bila Google."
  },
  "MyAccount.FACTOR_ON": {
    "de": "An",
    "fr": "Activée",
    "en": "On",
    "sw": "Imewashwa"
  },
  "MyAccount.FACTOR_OFF": {
    "de": "Aus",
    "fr": "Désactivée",
    "en": "Off",
    "sw": "Imezimwa"
  },
  "MyAccount.FACTOR_BY_PASSKEY": {
    "de": "Nach dem Passwort bestätigst du die Anmeldung mit deinem Passkey. Zusätzlich kannst du eine App einrichten.",
    "fr": "Après le mot de passe, tu confirmes la connexion avec ton passkey. Tu peux configurer une application en plus.",
    "en": "After your password, you confirm the sign-in with your passkey. You can also set up an app.",
    "sw": "Baada ya nenosiri, unathibitisha kuingia kwa passkey yako. Unaweza pia kusanidi programu."
  },
  "MyAccount.FACTOR_WITH_PASSKEY": {
    "de": "Passkey",
    "fr": "Passkey",
    "en": "Passkey",
    "sw": "Passkey"
  },
  "MyAccount.FACTOR_BY_PASSKEY_ONLY": {
    "de": "Nach dem Passwort bestätigst du die Anmeldung mit deinem Passkey.",
    "fr": "Après le mot de passe, tu confirmes la connexion avec ton passkey.",
    "en": "After your password, you confirm the sign-in with your passkey.",
    "sw": "Baada ya nenosiri, unathibitisha kuingia kwa passkey yako."
  },
  "MyAccount.FACTOR_PASSKEY_HINT": {
    "de": "Als zweiten Schritt kannst du einen Passkey hinzufügen.",
    "fr": "Tu peux ajouter un passkey comme deuxième étape.",
    "en": "You can add a passkey as your second step.",
    "sw": "Unaweza kuongeza passkey kama hatua ya pili."
  },
  "MyAccount.FACTOR_UNAVAILABLE": {
    "de": "Hier kann zurzeit kein zweiter Schritt eingerichtet werden.",
    "fr": "Aucune deuxième étape ne peut être configurée ici pour le moment.",
    "en": "No second step can be set up here at the moment.",
    "sw": "Kwa sasa hakuna hatua ya pili inayoweza kusanidiwa hapa."
  },
  "MyAccount.FACTOR_ENABLE_FAILED": {
    "de": "Die Bestätigung konnte nicht eingeschaltet werden. Prüfe den Code aus der App und versuche es noch einmal.",
    "fr": "La validation n’a pas pu être activée. Vérifie le code de l’application et réessaie.",
    "en": "The confirmation could not be switched on. Check the code from the app and try again.",
    "sw": "Uthibitisho haukuweza kuwashwa. Kagua msimbo kutoka kwa programu na ujaribu tena."
  },
  "MyAccount.FACTOR_DISABLE_FAILED": {
    "de": "Die Bestätigung konnte nicht ausgeschaltet werden. Versuche es noch einmal.",
    "fr": "La validation n’a pas pu être désactivée. Réessaie.",
    "en": "The confirmation could not be switched off. Try again.",
    "sw": "Uthibitisho haukuweza kuzimwa. Jaribu tena."
  },
  "MyAccount.CODES_LOAD_FAILED": {
    "de": "Deine Wiederherstellungscodes konnten nicht geladen werden.",
    "fr": "Tes codes de récupération n’ont pas pu être chargés.",
    "en": "Your recovery codes could not be loaded.",
    "sw": "Misimbo yako ya urejeshaji haikuweza kupakiwa."
  },
  "MyAccount.CODES_NEW_FAILED": {
    "de": "Neue Codes konnten nicht erstellt werden. Versuche es noch einmal.",
    "fr": "Les nouveaux codes n’ont pas pu être créés. Réessaie.",
    "en": "New codes could not be created. Try again.",
    "sw": "Misimbo mipya haikuweza kuundwa. Jaribu tena."
  },
  "MyAccount.FACTOR_INTRO": {
    "de": "Beim Anmelden gibst du zusätzlich einen Code ein, den dir eine App auf dem Handy zeigt.",
    "fr": "À la connexion, tu saisis en plus un code affiché par une application sur ton téléphone.",
    "en": "When you sign in, you also enter a code shown by an app on your phone.",
    "sw": "Unapoingia, unaweka pia msimbo unaoonyeshwa na programu kwenye simu yako."
  },
  "MyAccount.FACTOR_SETUP": {
    "de": "Einrichten",
    "fr": "Configurer",
    "en": "Set up",
    "sw": "Sanidi"
  },
  "MyAccount.FACTOR_SETUP_FAILED": {
    "de": "Die Einrichtung konnte nicht gestartet werden.",
    "fr": "La configuration n’a pas pu être démarrée.",
    "en": "The setup could not be started.",
    "sw": "Usanidi haukuweza kuanzishwa."
  },
  "MyAccount.FACTOR_SCAN": {
    "de": "Scanne den Code mit einer Authenticator-App, zum Beispiel von Google oder Microsoft.",
    "fr": "Scanne le code avec une application d’authentification, par exemple de Google ou de Microsoft.",
    "en": "Scan the code with an authenticator app, for example from Google or Microsoft.",
    "sw": "Changanua msimbo kwa programu ya uthibitishaji, kwa mfano ya Google au Microsoft."
  },
  "MyAccount.FACTOR_QR_LABEL": {
    "de": "QR-Code",
    "fr": "Code QR",
    "en": "QR code",
    "sw": "Msimbo wa QR"
  },
  "MyAccount.FACTOR_CODE": {
    "de": "Code aus der App",
    "fr": "Code de l’application",
    "en": "Code from the app",
    "sw": "Msimbo kutoka kwa programu"
  },
  "MyAccount.FACTOR_NO_SCAN": {
    "de": "Scannen geht nicht",
    "fr": "Impossible de scanner",
    "en": "I cannot scan",
    "sw": "Siwezi kuchanganua"
  },
  "MyAccount.FACTOR_KEY": {
    "de": "Schlüssel",
    "fr": "Clé",
    "en": "Key",
    "sw": "Ufunguo"
  },
  "MyAccount.FACTOR_ENABLE": {
    "de": "Einschalten",
    "fr": "Activer",
    "en": "Switch on",
    "sw": "Washa"
  },
  "MyAccount.FACTOR_ENABLED": {
    "de": "Die Bestätigung in zwei Schritten ist an.",
    "fr": "La validation en deux étapes est activée.",
    "en": "Two-step confirmation is on.",
    "sw": "Uthibitisho wa hatua mbili umewashwa."
  },
  "MyAccount.FACTOR_ACTIVE": {
    "de": "Du meldest dich mit Passwort und Code aus der App an.",
    "fr": "Tu te connectes avec ton mot de passe et le code de l’application.",
    "en": "You sign in with your password and the code from the app.",
    "sw": "Unaingia kwa nenosiri na msimbo kutoka kwa programu."
  },
  "MyAccount.FACTOR_DISABLE": {
    "de": "Ausschalten",
    "fr": "Désactiver",
    "en": "Switch off",
    "sw": "Zima"
  },
  "MyAccount.FACTOR_DISABLE_TITLE": {
    "de": "Bestätigung ausschalten?",
    "fr": "Désactiver la validation ?",
    "en": "Switch off the confirmation?",
    "sw": "Zima uthibitisho?"
  },
  "MyAccount.FACTOR_DISABLE_TEXT": {
    "de": "Danach reicht dein Passwort zum Anmelden. Die Wiederherstellungscodes verfallen.",
    "fr": "Ensuite, ton mot de passe suffit pour te connecter. Les codes de récupération ne sont plus valables.",
    "en": "Afterwards your password is enough to sign in. The recovery codes expire.",
    "sw": "Baada ya hapo nenosiri lako linatosha kuingia. Misimbo ya urejeshaji itaisha."
  },
  "MyAccount.FACTOR_DISABLE_TEXT_PASSKEY": {
    "de": "Danach gilt der Code aus der App nicht mehr. Deinen zweiten Schritt bestätigst du dann mit einem Passkey.",
    "fr": "Ensuite, le code de l’application n’est plus valable. Tu confirmes la deuxième étape avec un passkey.",
    "en": "Afterwards the code from the app no longer works. You confirm the second step with a passkey.",
    "sw": "Baada ya hapo msimbo wa programu hautafanya kazi. Utathibitisha hatua ya pili kwa passkey."
  },
  "MyAccount.FACTOR_REQUIRED": {
    "de": "Für dein Konto ist ein zweiter Schritt vorgeschrieben. Ausschalten kannst du ihn erst, wenn du einen Passkey hinzugefügt hast.",
    "fr": "Une deuxième étape est obligatoire pour ton compte. Tu ne peux la désactiver qu’après avoir ajouté un passkey.",
    "en": "Your account requires a second step. You can switch this off only after adding a passkey.",
    "sw": "Akaunti yako inahitaji hatua ya pili. Unaweza kuizima tu baada ya kuongeza passkey."
  },
  "MyAccount.FACTOR_REQUIRED_ONLY": {
    "de": "Für dein Konto ist ein zweiter Schritt vorgeschrieben. Du kannst ihn nicht ausschalten.",
    "fr": "Une deuxième étape est obligatoire pour ton compte. Tu ne peux pas la désactiver.",
    "en": "Your account requires a second step. You cannot switch it off.",
    "sw": "Akaunti yako inahitaji hatua ya pili. Huwezi kuizima."
  },
  "MyAccount.CODES_TITLE": {
    "de": "Wiederherstellungscodes",
    "fr": "Codes de récupération",
    "en": "Recovery codes",
    "sw": "Misimbo ya urejeshaji"
  },
  "MyAccount.CODES_REMAINING": {
    "de": "{{unused}} von {{total}} übrig",
    "fr": "{{unused}} sur {{total}} restants",
    "en": "{{unused}} of {{total}} left",
    "sw": "{{unused}} kati ya {{total}} zimebaki"
  },
  "MyAccount.CODES_NEW": {
    "de": "Neue erstellen",
    "fr": "En créer de nouveaux",
    "en": "Create new ones",
    "sw": "Unda mpya"
  },
  "MyAccount.CODES_NEW_TITLE": {
    "de": "Neue Codes erstellen?",
    "fr": "Créer de nouveaux codes ?",
    "en": "Create new codes?",
    "sw": "Unda misimbo mipya?"
  },
  "MyAccount.CODES_NEW_TEXT": {
    "de": "Die bisherigen Codes gelten dann nicht mehr.",
    "fr": "Les codes actuels ne seront plus valables.",
    "en": "The previous codes will no longer work.",
    "sw": "Misimbo ya awali haitafanya kazi tena."
  },
  "MyAccount.CODES_NEW_CONFIRM": {
    "de": "Erstellen",
    "fr": "Créer",
    "en": "Create",
    "sw": "Unda"
  },
  "MyAccount.CODES_INTRO": {
    "de": "Bewahre diese Codes sicher auf. Mit ihnen kommst du ins Konto, wenn dein Handy weg ist. Jeder gilt einmal.",
    "fr": "Conserve ces codes en lieu sûr. Ils te donnent accès à ton compte si tu n’as plus ton téléphone. Chacun ne sert qu’une fois.",
    "en": "Keep these codes somewhere safe. They get you into your account if your phone is gone. Each one works once.",
    "sw": "Hifadhi misimbo hii mahali salama. Inakuwezesha kuingia kwenye akaunti ukipoteza simu. Kila mmoja unatumika mara moja."
  },
  "MyAccount.CODES_COPY": {
    "de": "Alle kopieren",
    "fr": "Tout copier",
    "en": "Copy all",
    "sw": "Nakili yote"
  },
  "MyAccount.CODES_COPIED": {
    "de": "Codes kopiert",
    "fr": "Codes copiés",
    "en": "Codes copied",
    "sw": "Misimbo imenakiliwa"
  },
  "MyAccount.CODES_COPY_FAILED": {
    "de": "Kopieren hat nicht geklappt. Lade die Codes herunter oder schreibe sie ab.",
    "fr": "La copie a échoué. Télécharge les codes ou recopie-les.",
    "en": "Copying did not work. Download the codes or write them down.",
    "sw": "Kunakili hakukufaulu. Pakua misimbo au iandike."
  },
  "MyAccount.CODES_DOWNLOAD": {
    "de": "Herunterladen",
    "fr": "Télécharger",
    "en": "Download",
    "sw": "Pakua"
  },
  "MyAccount.CODES_KEPT": {
    "de": "Codes sind gespeichert",
    "fr": "Les codes sont enregistrés",
    "en": "I have saved the codes",
    "sw": "Nimehifadhi misimbo"
  },
  "MyAccount.PASSKEYS_NONE": {
    "de": "Keine",
    "fr": "Aucun",
    "en": "None",
    "sw": "Hakuna"
  },
  "MyAccount.PASSKEYS_ONE": {
    "de": "1 Gerät",
    "fr": "1 appareil",
    "en": "1 device",
    "sw": "Kifaa 1"
  },
  "MyAccount.PASSKEYS_MANY": {
    "de": "{{number}} Geräte",
    "fr": "{{number}} appareils",
    "en": "{{number}} devices",
    "sw": "Vifaa {{number}}"
  },
  "MyAccount.PASSKEYS_INTRO": {
    "de": "Damit meldest du dich ohne Passwort an, mit Fingerabdruck, Gesicht oder PIN.",
    "fr": "Tu te connectes ainsi sans mot de passe, avec ton empreinte, ton visage ou un code PIN.",
    "en": "Sign in without a password, with your fingerprint, face or PIN.",
    "sw": "Ingia bila nenosiri, kwa alama ya kidole, uso au PIN."
  },
  "MyAccount.PASSKEY_UNNAMED": {
    "de": "Passkey",
    "fr": "Passkey",
    "en": "Passkey",
    "sw": "Passkey"
  },
  "MyAccount.PASSKEY_ADD": {
    "de": "Passkey hinzufügen",
    "fr": "Ajouter un passkey",
    "en": "Add passkey",
    "sw": "Ongeza passkey"
  },
  "MyAccount.PASSKEY_ADDED": {
    "de": "Passkey hinzugefügt",
    "fr": "Passkey ajouté",
    "en": "Passkey added",
    "sw": "Passkey imeongezwa"
  },
  "MyAccount.PASSKEY_CANCELLED": {
    "de": "Du hast den Vorgang abgebrochen.",
    "fr": "Tu as annulé l’opération.",
    "en": "You cancelled the operation.",
    "sw": "Umeghairi operesheni."
  },
  "MyAccount.PASSKEY_UNSUPPORTED": {
    "de": "Dieser Browser unterstützt keine Passkeys.",
    "fr": "Ce navigateur ne prend pas en charge les passkeys.",
    "en": "This browser does not support passkeys.",
    "sw": "Kivinjari hiki hakitumii passkeys."
  },
  "MyAccount.PASSKEY_LAST_USED": {
    "de": "Zuletzt benutzt am {{date}}",
    "fr": "Dernière utilisation le {{date}}",
    "en": "Last used on {{date}}",
    "sw": "Ilitumika mara ya mwisho tarehe {{date}}"
  },
  "MyAccount.PASSKEY_ADDED_ON": {
    "de": "Hinzugefügt am {{date}}",
    "fr": "Ajouté le {{date}}",
    "en": "Added on {{date}}",
    "sw": "Iliongezwa tarehe {{date}}"
  },
  "MyAccount.PASSKEY_REMOVE_LABEL": {
    "de": "{{name}} entfernen",
    "fr": "Retirer {{name}}",
    "en": "Remove {{name}}",
    "sw": "Ondoa {{name}}"
  },
  "MyAccount.PASSKEY_REMOVE_TITLE": {
    "de": "Passkey entfernen?",
    "fr": "Retirer le passkey ?",
    "en": "Remove passkey?",
    "sw": "Ondoa passkey?"
  },
  "MyAccount.PASSKEY_REMOVE_TEXT": {
    "de": "Mit diesem Passkey kannst du dich danach nicht mehr anmelden.",
    "fr": "Tu ne pourras plus te connecter avec ce passkey.",
    "en": "You can no longer sign in with this passkey afterwards.",
    "sw": "Hutaweza tena kuingia kwa passkey hii."
  },
  "MyAccount.PASSKEY_REMOVE_TEXT_LAST": {
    "de": "Mit diesem Passkey kannst du dich danach nicht mehr anmelden. Die Bestätigung in zwei Schritten ist dann aus: Dein Passwort allein reicht zum Anmelden.",
    "fr": "Tu ne pourras plus te connecter avec ce passkey. La validation en deux étapes sera alors désactivée : ton mot de passe seul suffira pour te connecter.",
    "en": "You can no longer sign in with this passkey afterwards. Two-step confirmation is then off: your password alone signs you in.",
    "sw": "Hutaweza tena kuingia kwa passkey hii. Uthibitisho wa hatua mbili utazimwa: nenosiri lako pekee litatosha kuingia."
  },
  "MyAccount.PASSKEY_ADD_FAILED": {
    "de": "Der Passkey konnte nicht hinzugefügt werden. Versuche es noch einmal.",
    "fr": "Le passkey n’a pas pu être ajouté. Réessaie.",
    "en": "The passkey could not be added. Try again.",
    "sw": "Passkey haikuweza kuongezwa. Jaribu tena."
  },
  "MyAccount.PASSKEY_REMOVE_FAILED": {
    "de": "Der Passkey konnte nicht entfernt werden. Versuche es noch einmal.",
    "fr": "Le passkey n’a pas pu être retiré. Réessaie.",
    "en": "The passkey could not be removed. Try again.",
    "sw": "Passkey haikuweza kuondolewa. Jaribu tena."
  },
  "MyAccount.PASSKEY_REMOVE_CONFIRM": {
    "de": "Entfernen",
    "fr": "Retirer",
    "en": "Remove",
    "sw": "Ondoa"
  },
  "MyAccount.PASSKEY_REMOVED": {
    "de": "Passkey entfernt",
    "fr": "Passkey retiré",
    "en": "Passkey removed",
    "sw": "Passkey imeondolewa"
  },
  "MyAccount.PASSKEY_REQUIRED": {
    "de": "Für dein Konto ist ein zweiter Schritt vorgeschrieben. Entfernen kannst du diesen Passkey erst, wenn du einen weiteren zweiten Schritt eingerichtet hast.",
    "fr": "Une deuxième étape est obligatoire pour ton compte. Tu ne peux retirer ce passkey qu’après avoir configuré une autre deuxième étape.",
    "en": "Your account requires a second step. You can remove this passkey only after setting up another second step.",
    "sw": "Akaunti yako inahitaji hatua ya pili. Unaweza kuondoa passkey hii tu baada ya kusanidi hatua nyingine ya pili."
  },
  "MyAccount.CONNECTED": {
    "de": "Verbunden",
    "fr": "Lié",
    "en": "Connected",
    "sw": "Imeunganishwa"
  },
  "MyAccount.NOT_CONNECTED": {
    "de": "Nicht verbunden",
    "fr": "Non lié",
    "en": "Not connected",
    "sw": "Haijaunganishwa"
  },
  "MyAccount.CONNECT": {
    "de": "Verbinden",
    "fr": "Lier",
    "en": "Connect",
    "sw": "Unganisha"
  },
  "MyAccount.CONNECT_FAILED": {
    "de": "Das Verbinden hat nicht geklappt. Versuche es noch einmal.",
    "fr": "La liaison a échoué. Réessaie.",
    "en": "Connecting did not work. Try again.",
    "sw": "Kuunganisha hakukufaulu. Jaribu tena."
  },
  "MyAccount.DISCONNECT": {
    "de": "Trennen",
    "fr": "Délier",
    "en": "Disconnect",
    "sw": "Tenganisha"
  },
  "MyAccount.DISCONNECT_TITLE": {
    "de": "Verbindung trennen?",
    "fr": "Délier le compte ?",
    "en": "Disconnect?",
    "sw": "Tenganisha?"
  },
  "MyAccount.DISCONNECT_TEXT": {
    "de": "Danach kannst du dich nicht mehr mit {{provider}} anmelden.",
    "fr": "Tu ne pourras plus te connecter avec {{provider}}.",
    "en": "Afterwards you can no longer sign in with {{provider}}.",
    "sw": "Baada ya hapo hutaweza tena kuingia kwa {{provider}}."
  },
  "MyAccount.DISCONNECT_TEXT_ONE_OF": {
    "de": "Das {{provider}}-Konto {{account}} wird getrennt. Mit einem anderen verbundenen {{provider}}-Konto kannst du dich weiterhin anmelden.",
    "fr": "Le compte {{provider}} {{account}} sera délié. Tu pourras toujours te connecter avec un autre compte {{provider}} lié.",
    "en": "The {{provider}} account {{account}} is disconnected. You can still sign in with another connected {{provider}} account.",
    "sw": "Akaunti ya {{provider}} {{account}} itatenganishwa. Bado unaweza kuingia kwa akaunti nyingine ya {{provider}} iliyounganishwa."
  },
  "MyAccount.DISCONNECT_FAILED": {
    "de": "Die Verbindung konnte nicht getrennt werden. Versuche es noch einmal.",
    "fr": "La liaison n’a pas pu être retirée. Réessaie.",
    "en": "The account could not be disconnected. Try again.",
    "sw": "Muunganisho haukuweza kutenganishwa. Jaribu tena."
  },
  "MyAccount.DISCONNECT_LAST": {
    "de": "Ohne {{provider}} kämst du nicht mehr ins Konto. Die Verbindung bleibt bestehen.",
    "fr": "Sans {{provider}}, tu n’aurais plus accès à ton compte. La liaison est conservée.",
    "en": "Without {{provider}} you could no longer get into your account. The connection is kept.",
    "sw": "Bila {{provider}} hutaweza tena kuingia kwenye akaunti. Muunganisho unabaki."
  },
  "MyAccount.PRIVACY_UNSET": {
    "de": "Nicht gewählt",
    "fr": "Pas encore choisi",
    "en": "Not chosen",
    "sw": "Haijachaguliwa"
  },
  "MyAccount.PRIVACY_NECESSARY": {
    "de": "Nur notwendige",
    "fr": "Nécessaires seulement",
    "en": "Only necessary",
    "sw": "Muhimu tu"
  },
  "MyAccount.PRIVACY_PARTLY": {
    "de": "Teilweise erlaubt",
    "fr": "Partiellement autorisé",
    "en": "Partly allowed",
    "sw": "Imeruhusiwa kwa sehemu"
  },
  "MyAccount.PRIVACY_ALL": {
    "de": "Alles erlaubt",
    "fr": "Tout autorisé",
    "en": "All allowed",
    "sw": "Yote yameruhusiwa"
  },
  "MyAccount.PRIVACY_SAVING": {
    "de": "Wird gespeichert…",
    "fr": "Enregistrement…",
    "en": "Saving…",
    "sw": "Inahifadhi…"
  },
  "MyAccount.PRIVACY_NOT_SAVED": {
    "de": "Nicht gespeichert",
    "fr": "Non enregistré",
    "en": "Not saved",
    "sw": "Haijahifadhiwa"
  },
  "MyAccount.PRIVACY_NECESSARY_CHOICE": {
    "de": "Nur notwendige Funktionen",
    "fr": "Fonctions nécessaires seulement",
    "en": "Necessary functions only",
    "sw": "Vitendaji muhimu tu"
  },
  "MyAccount.PRIVACY_ALL_CHOICE": {
    "de": "Alle erlauben",
    "fr": "Tout autoriser",
    "en": "Allow all",
    "sw": "Ruhusu yote"
  },
  "MyAccount.PRIVACY_CURRENT": {
    "de": "Zurzeit erlaubt: {{purposes}}",
    "fr": "Autorisé actuellement : {{purposes}}",
    "en": "Currently allowed: {{purposes}}",
    "sw": "Kwa sasa yameruhusiwa: {{purposes}}"
  },
  "MyAccount.PRIVACY_SAVE_FAILED": {
    "de": "Deine Auswahl konnte nicht gespeichert werden. Optionale Dienste bleiben ausgeschaltet.",
    "fr": "Ton choix n’a pas pu être enregistré. Les services facultatifs restent désactivés.",
    "en": "Your choice could not be saved. Optional services remain off.",
    "sw": "Chaguo lako halikuweza kuhifadhiwa. Huduma za hiari zitaendelea kuzimwa."
  },
  "MyAccount.PRIVACY_SAVE_FAILED_GRANTS": {
    "de": "Deine Auswahl konnte nicht gespeichert werden. Was du früher erlaubt hast, gilt weiter.",
    "fr": "Ton choix n’a pas pu être enregistré. Ce que tu avais autorisé reste valable.",
    "en": "Your choice could not be saved. What you allowed before still applies.",
    "sw": "Chaguo lako halikuweza kuhifadhiwa. Uliyoruhusu awali bado yanatumika."
  },
  "MyAccount.PRIVACY_STATEMENT": {
    "de": "Datenschutzerklärung",
    "fr": "Politique de confidentialité",
    "en": "Privacy statement",
    "sw": "Taarifa ya faragha"
  },
  "MyAccount.COOKIE_STATEMENT": {
    "de": "Cookie-Richtlinie",
    "fr": "Politique relative aux cookies",
    "en": "Cookie statement",
    "sw": "Taarifa ya vidakuzi"
  },
  "MyAccount.STATEMENT_LOADING": {
    "de": "Wird geladen…",
    "fr": "Chargement…",
    "en": "Loading…",
    "sw": "Inapakia…"
  },
  "MyAccount.PRIVACY_STATEMENT_UNAVAILABLE": {
    "de": "Die Datenschutzerklärung ist derzeit nicht verfügbar.",
    "fr": "La politique de confidentialité n’est pas disponible pour le moment.",
    "en": "The privacy statement is currently unavailable.",
    "sw": "Taarifa ya faragha haipatikani kwa sasa."
  },
  "MyAccount.COOKIE_STATEMENT_UNAVAILABLE": {
    "de": "Die Cookie-Richtlinie ist derzeit nicht verfügbar.",
    "fr": "La politique relative aux cookies n’est pas disponible pour le moment.",
    "en": "The cookie statement is currently unavailable.",
    "sw": "Taarifa ya vidakuzi haipatikani kwa sasa."
  },
  "MyAccount.RECOVERY_WARNING": {
    "de": "Du hast dich mit einem Wiederherstellungscode angemeldet. Prüfe deine Anmeldung, richte eine Authenticator-App oder einen Passkey ein und erstelle neue Codes.",
    "fr": "Tu t’es connecté avec un code de récupération. Vérifie ta connexion, configure une application d’authentification ou un passkey et crée de nouveaux codes.",
    "en": "You signed in with a recovery code. Check your sign-in settings, set up an authenticator app or a passkey, and create new codes.",
    "sw": "Uliingia kwa msimbo wa urejeshaji. Kagua mipangilio ya kuingia, sanidi programu ya uthibitishaji au passkey, na uunde misimbo mipya."
  },
  "MyAccount.WEAK_LOGIN_WARNING": {
    "de": "Deinem Konto fehlt ein zweiter Schritt. Richte eine Authenticator-App oder einen Passkey ein.",
    "fr": "Il manque une deuxième étape à ton compte. Configure une application d’authentification ou un passkey.",
    "en": "Your account is missing a second step. Set up an authenticator app or a passkey.",
    "sw": "Akaunti yako inakosa hatua ya pili. Sanidi programu ya uthibitishaji au passkey."
  },
  "MyAccount.RECOVERY_WARNING_PASSKEY": {
    "de": "Du hast dich mit einem Wiederherstellungscode angemeldet. Prüfe deine Anmeldung, richte einen Passkey ein und erstelle neue Codes.",
    "fr": "Tu t’es connecté avec un code de récupération. Vérifie ta connexion, configure un passkey et crée de nouveaux codes.",
    "en": "You signed in with a recovery code. Check your sign-in settings, set up a passkey, and create new codes.",
    "sw": "Uliingia kwa msimbo wa urejeshaji. Kagua mipangilio ya kuingia, sanidi passkey, na uunde misimbo mipya."
  },
  "MyAccount.WEAK_LOGIN_WARNING_PASSKEY": {
    "de": "Deinem Konto fehlt ein zweiter Schritt. Richte einen Passkey ein.",
    "fr": "Il manque une deuxième étape à ton compte. Configure un passkey.",
    "en": "Your account is missing a second step. Set up a passkey.",
    "sw": "Akaunti yako inakosa hatua ya pili. Sanidi passkey."
  },

  // "Delete account" (UCM-AUTH-25): the row of "My account" and what it says.
  "MyAccount.PROFILE_ROW": { "de": "Dein Profil", "fr": "Ton profil", "en": "Your profile", "sw": "Wasifu wako" },
  "MyAccount.ROW_DELETE": { "de": "Konto löschen", "fr": "Supprimer le compte", "en": "Delete account", "sw": "Futa akaunti" },
  "MyAccount.DELETE_BUTTON": { "de": "Konto löschen", "fr": "Supprimer le compte", "en": "Delete account", "sw": "Futa akaunti" },
  "MyAccount.DELETE_IRREVERSIBLE": {
    "de": "Das lässt sich nicht rückgängig machen.",
    "fr": "Cette action est irréversible.",
    "en": "This cannot be undone.",
    "sw": "Hili haliwezi kutenduliwa."
  },
  "MyAccount.DELETE_NEEDS_PASSWORD_AND_CODE": {
    "de": "Dafür brauchst du dein Passwort und einen Code, den wir dir an {{email}} schicken.",
    "fr": "Pour cela, il te faut ton mot de passe et un code que nous envoyons à {{email}}.",
    "en": "For this you need your password and a code that we send to {{email}}.",
    "sw": "Kwa hili unahitaji nenosiri lako na msimbo tutakaokutumia kwa {{email}}."
  },
  "MyAccount.DELETE_CONFIRM_FIRST": {
    "de": "Bestätige zuerst, dass du es bist. Danach schicken wir dir einen Code an {{email}}.",
    "fr": "Confirme d’abord que c’est bien toi. Nous t’envoyons ensuite un code à {{email}}.",
    "en": "First confirm that it is you. Then we send a code to {{email}}.",
    "sw": "Kwanza thibitisha kwamba ni wewe. Kisha tutakutumia msimbo kwa {{email}}."
  },
  "MyAccount.DELETE_SEND_CODE": { "de": "Code senden", "fr": "Envoyer le code", "en": "Send code", "sw": "Tuma msimbo" },
  "MyAccount.DELETE_SEND_NEW_CODE": { "de": "Neuen Code senden", "fr": "Envoyer un nouveau code", "en": "Send a new code", "sw": "Tuma msimbo mpya" },
  "MyAccount.DELETE_CONFIRM_WITH": {
    "de": "Mit {{provider}} bestätigen",
    "fr": "Confirmer avec {{provider}}",
    "en": "Confirm with {{provider}}",
    "sw": "Thibitisha kwa {{provider}}"
  },
  "MyAccount.DELETE_CONFIRM_PASSKEY": {
    "de": "Mit Passkey bestätigen",
    "fr": "Confirmer avec un passkey",
    "en": "Confirm with passkey",
    "sw": "Thibitisha kwa passkey"
  },
  "MyAccount.DELETE_CODE_SENT": {
    "de": "Der Code an {{email}} ist unterwegs. Er gilt {{minutes}} Minuten.",
    "fr": "Le code pour {{email}} est en route. Il est valable {{minutes}} minutes.",
    "en": "The code to {{email}} is on its way. It is valid for {{minutes}} minutes.",
    "sw": "Msimbo kwa {{email}} uko njiani. Unatumika kwa dakika {{minutes}}."
  },
  "MyAccount.DELETE_CONFIRMED_CODE_SENT": {
    "de": "Mit {{provider}} bestätigt. Der Code an {{email}} ist unterwegs. Gib ihn innert {{minutes}} Minuten ein.",
    "fr": "Confirmé avec {{provider}}. Le code pour {{email}} est en route. Saisis-le dans les {{minutes}} minutes.",
    "en": "Confirmed with {{provider}}. The code to {{email}} is on its way. Enter it within {{minutes}} minutes.",
    "sw": "Imethibitishwa kwa {{provider}}. Msimbo kwa {{email}} uko njiani. Uweke ndani ya dakika {{minutes}}."
  },
  "MyAccount.DELETE_CONFIRMED": {
    "de": "Mit {{provider}} bestätigt.",
    "fr": "Confirmé avec {{provider}}.",
    "en": "Confirmed with {{provider}}.",
    "sw": "Imethibitishwa kwa {{provider}}."
  },
  "MyAccount.DELETE_PASSWORD_LABEL": { "de": "Passwort", "fr": "Mot de passe", "en": "Password", "sw": "Nenosiri" },
  "MyAccount.DELETE_CODE_LABEL": {
    "de": "Code aus der E-Mail",
    "fr": "Code reçu par e-mail",
    "en": "Code from the email",
    "sw": "Msimbo kutoka kwa barua pepe"
  },
  "MyAccount.DELETE_OPEN_INTRO": {
    "de": "Bevor du dein Konto löschen kannst, ist noch etwas offen:",
    "fr": "Avant de pouvoir supprimer ton compte, il reste quelque chose à régler :",
    "en": "Before you can delete your account, something is still open:",
    "sw": "Kabla ya kuweza kufuta akaunti yako, bado kuna jambo la kukamilisha:"
  },
  "MyAccount.DELETE_NEW_ADDRESS": {
    "de": "Deine E-Mail-Adresse ist neu. Zu deinem Schutz kannst du dein Konto erst ab dem {{date}}, {{time}} Uhr löschen.",
    "fr": "Ton adresse e-mail est nouvelle. Pour ta protection, tu ne peux supprimer ton compte qu’à partir du {{date}} à {{time}}.",
    "en": "Your email address is new. For your protection you can only delete your account from {{date}}, {{time}}.",
    "sw": "Anwani yako ya barua pepe ni mpya. Kwa ulinzi wako unaweza kufuta akaunti yako kuanzia {{date}}, {{time}} tu."
  },
  "MyAccount.DELETE_NO_EMAIL": {
    "de": "Zum Löschen schicken wir dir einen Code per E-Mail. Zu deinem Konto gehört aber keine Adresse. Bitte die Verwaltung der App, dein Konto zu löschen.",
    "fr": "Pour la suppression, nous t’envoyons un code par e-mail, mais aucune adresse n’est liée à ton compte. Demande à l’administration de l’application de supprimer ton compte.",
    "en": "To delete it we send you a code by email, but your account has no address. Ask the administration of the app to delete your account.",
    "sw": "Ili kufuta tunakutumia msimbo kwa barua pepe, lakini akaunti yako haina anwani. Omba usimamizi wa programu ufute akaunti yako."
  },
  "MyAccount.DELETE_SET_PASSWORD_FIRST": {
    "de": "Dein Konto hat noch nichts, womit du bestätigen kannst, dass du es bist. Setze zuerst ein Passwort.",
    "fr": "Ton compte n’a encore rien qui permette de confirmer que c’est bien toi. Définis d’abord un mot de passe.",
    "en": "Your account has nothing yet to confirm that it is you. Set a password first.",
    "sw": "Akaunti yako bado haina kitu cha kuthibitisha kwamba ni wewe. Kwanza weka nenosiri."
  },
  "MyAccount.DELETE_NO_CONFIRMATION": {
    "de": "Dein Konto hat nichts, womit du bestätigen kannst, dass du es bist. Bitte die Verwaltung der App, dein Konto zu löschen.",
    "fr": "Ton compte n’a rien qui permette de confirmer que c’est bien toi. Demande à l’administration de l’application de supprimer ton compte.",
    "en": "Your account has nothing to confirm that it is you. Ask the administration of the app to delete your account.",
    "sw": "Akaunti yako haina kitu cha kuthibitisha kwamba ni wewe. Omba usimamizi wa programu ufute akaunti yako."
  },
  "MyAccount.DELETE_SET_PASSWORD_BUTTON": { "de": "Passwort setzen", "fr": "Définir un mot de passe", "en": "Set a password", "sw": "Weka nenosiri" },
  "MyAccount.DELETE_UNKNOWN": {
    "de": "Die Verbindung ist abgebrochen. Ob dein Konto gelöscht wurde, wissen wir noch nicht.",
    "fr": "La connexion a été interrompue. Nous ne savons pas encore si ton compte a été supprimé.",
    "en": "The connection was lost. We do not know yet whether your account was deleted.",
    "sw": "Muunganisho umekatika. Bado hatujui kama akaunti yako imefutwa."
  },
  "MyAccount.DELETE_CHECK_AGAIN": { "de": "Nochmals prüfen", "fr": "Vérifier à nouveau", "en": "Check again", "sw": "Kagua tena" },
  "MyAccount.DELETE_NOT_DELETED": {
    "de": "Dein Konto wurde nicht gelöscht. Versuch es noch einmal.",
    "fr": "Ton compte n’a pas été supprimé. Réessaie.",
    "en": "Your account was not deleted. Try again.",
    "sw": "Akaunti yako haikufutwa. Jaribu tena."
  },
  "MyAccount.DELETE_FAILED": {
    "de": "Das Konto konnte nicht gelöscht werden. Versuch es noch einmal.",
    "fr": "Le compte n’a pas pu être supprimé. Réessaie.",
    "en": "The account could not be deleted. Try again.",
    "sw": "Akaunti haikuweza kufutwa. Jaribu tena."
  },
  "MyAccount.DELETE_SEND_FAILED": {
    "de": "Der Code konnte nicht gesendet werden. Versuch es noch einmal.",
    "fr": "Le code n’a pas pu être envoyé. Réessaie.",
    "en": "The code could not be sent. Try again.",
    "sw": "Msimbo haukuweza kutumwa. Jaribu tena."
  },
  "MyAccount.DELETE_PREPARE_FAILED": {
    "de": "Die Bestätigung konnte nicht gestartet werden. Versuch es noch einmal.",
    "fr": "La confirmation n’a pas pu être lancée. Réessaie.",
    "en": "The confirmation could not be started. Try again.",
    "sw": "Uthibitisho haukuweza kuanzishwa. Jaribu tena."
  },
  "MyAccount.DELETE_PASSKEY_FAILED": {
    "de": "Die Bestätigung mit dem Passkey hat nicht geklappt. Es wurde nichts gelöscht.",
    "fr": "La confirmation avec le passkey a échoué. Rien n’a été supprimé.",
    "en": "Confirming with the passkey did not work. Nothing was deleted.",
    "sw": "Uthibitisho kwa passkey haukufaulu. Hakuna kilichofutwa."
  },
  "MyAccount.DELETE_CONFIRM_FAILED": {
    "de": "Die Bestätigung mit {{provider}} hat nicht geklappt. Es wurde nichts gelöscht.",
    "fr": "La confirmation avec {{provider}} a échoué. Rien n’a été supprimé.",
    "en": "Confirming with {{provider}} did not work. Nothing was deleted.",
    "sw": "Uthibitisho kwa {{provider}} haukufaulu. Hakuna kilichofutwa."
  },
  "MyAccount.DELETE_CONFIRM_CANCELLED": {
    "de": "Du hast die Bestätigung mit {{provider}} abgebrochen. Es wurde nichts gelöscht.",
    "fr": "Tu as annulé la confirmation avec {{provider}}. Rien n’a été supprimé.",
    "en": "You cancelled confirming with {{provider}}. Nothing was deleted.",
    "sw": "Umeghairi uthibitisho kwa {{provider}}. Hakuna kilichofutwa."
  },
  "MyAccount.DELETE_CONFIRM_OTHER_ACCOUNT": {
    "de": "Das war ein anderes {{provider}}-Konto als das verbundene. Es wurde nichts gelöscht.",
    "fr": "C’était un autre compte {{provider}} que celui qui est associé. Rien n’a été supprimé.",
    "en": "That was another {{provider}} account than the connected one. Nothing was deleted.",
    "sw": "Hiyo ilikuwa akaunti nyingine ya {{provider}}, si ile iliyounganishwa. Hakuna kilichofutwa."
  },
  "MyAccount.DELETE_SIGNED_IN_AS_OTHER": {
    "de": "Du bist jetzt mit einem anderen Konto angemeldet. Es wurde nichts gelöscht.",
    "fr": "Tu es maintenant connecté avec un autre compte. Rien n’a été supprimé.",
    "en": "You are now signed in with another account. Nothing was deleted.",
    "sw": "Sasa umeingia kwa akaunti nyingine. Hakuna kilichofutwa."
  },
  "Auth.ACCOUNT_DELETED_NOTICE": {
    "de": "Dein Konto ist gelöscht. Die Bestätigung schicken wir dir per E-Mail.",
    "fr": "Ton compte est supprimé. Nous t’envoyons la confirmation par e-mail.",
    "en": "Your account is deleted. We are sending you the confirmation by email.",
    "sw": "Akaunti yako imefutwa. Tutakutumia uthibitisho kwa barua pepe."
  },

  // One sentence for every code of the server's account deletion contract.
  "Auth.ACCOUNT_DELETED": {
    "de": "Dein Konto ist gelöscht.",
    "fr": "Ton compte est supprimé.",
    "en": "Your account is deleted.",
    "sw": "Akaunti yako imefutwa."
  },
  "Auth.ACCOUNT_ALREADY_DELETED": {
    "de": "Dein Konto ist bereits gelöscht.",
    "fr": "Ton compte est déjà supprimé.",
    "en": "Your account is already deleted.",
    "sw": "Akaunti yako tayari imefutwa."
  },
  "Auth.ACCOUNT_DELETION_CODE_SENT": {
    "de": "Der Code ist unterwegs.",
    "fr": "Le code est en route.",
    "en": "The code is on its way.",
    "sw": "Msimbo uko njiani."
  },
  "Auth.ACCOUNT_DELETION_NOT_OFFERED": {
    "de": "In dieser App kannst du dein Konto nicht selbst löschen.",
    "fr": "Dans cette application, tu ne peux pas supprimer ton compte toi-même.",
    "en": "You cannot delete your account yourself in this app.",
    "sw": "Huwezi kufuta akaunti yako mwenyewe katika programu hii."
  },
  "Auth.ACCOUNT_DELETION_NOT_ALLOWED": {
    "de": "In dieser Sitzung kann das Konto nicht gelöscht werden. Melde dich selbst mit deinem Konto an.",
    "fr": "Le compte ne peut pas être supprimé dans cette session. Connecte-toi toi-même avec ton compte.",
    "en": "The account cannot be deleted in this session. Sign in with your account yourself.",
    "sw": "Akaunti haiwezi kufutwa katika kikao hiki. Ingia mwenyewe kwa akaunti yako."
  },
  "Auth.ACCOUNT_DELETION_CHECK_FAILED": {
    "de": "Es wurde nichts gelöscht. Versuch es später noch einmal.",
    "fr": "Rien n’a été supprimé. Réessaie plus tard.",
    "en": "Nothing was deleted. Try again later.",
    "sw": "Hakuna kilichofutwa. Jaribu tena baadaye."
  },
  "Auth.ACCOUNT_DELETION_BLOCKED": {
    "de": "Es wurde nichts gelöscht. Versuch es später noch einmal.",
    "fr": "Rien n’a été supprimé. Réessaie plus tard.",
    "en": "Nothing was deleted. Try again later.",
    "sw": "Hakuna kilichofutwa. Jaribu tena baadaye."
  },
  "Auth.ACCOUNT_DELETION_NEW_ADDRESS": {
    "de": "Deine E-Mail-Adresse ist neu. Zu deinem Schutz kannst du dein Konto erst in einigen Tagen löschen.",
    "fr": "Ton adresse e-mail est nouvelle. Pour ta protection, tu ne pourras supprimer ton compte que dans quelques jours.",
    "en": "Your email address is new. For your protection you can only delete your account in a few days.",
    "sw": "Anwani yako ya barua pepe ni mpya. Kwa ulinzi wako unaweza kufuta akaunti yako baada ya siku chache."
  },
  "Auth.ACCOUNT_DELETION_OPEN_MATTERS": {
    "de": "Bevor du dein Konto löschen kannst, ist noch etwas offen.",
    "fr": "Avant de pouvoir supprimer ton compte, il reste quelque chose à régler.",
    "en": "Before you can delete your account, something is still open.",
    "sw": "Kabla ya kuweza kufuta akaunti yako, bado kuna jambo la kukamilisha."
  },
  "Auth.ACCOUNT_DELETION_PASSWORD_REQUIRED": {
    "de": "Gib dein Passwort ein.",
    "fr": "Saisis ton mot de passe.",
    "en": "Enter your password.",
    "sw": "Weka nenosiri lako."
  },
  "Auth.ACCOUNT_DELETION_PASSWORD_INVALID": {
    "de": "Das Passwort stimmt nicht.",
    "fr": "Le mot de passe est incorrect.",
    "en": "The password is wrong.",
    "sw": "Nenosiri si sahihi."
  },
  "Auth.ACCOUNT_DELETION_RATE_LIMITED": {
    "de": "Zu viele Versuche. Versuch es später noch einmal.",
    "fr": "Trop de tentatives. Réessaie plus tard.",
    "en": "Too many attempts. Try again later.",
    "sw": "Majaribio mengi mno. Jaribu tena baadaye."
  },
  "Auth.ACCOUNT_DELETION_CONFIRMATION_REQUIRED": {
    "de": "Die Bestätigung gilt nicht mehr: sie hält nur 5 Minuten. Bestätige noch einmal, dass du es bist.",
    "fr": "La confirmation n’est plus valable : elle ne dure que 5 minutes. Confirme à nouveau que c’est bien toi.",
    "en": "The confirmation is no longer valid: it lasts only 5 minutes. Confirm again that it is you.",
    "sw": "Uthibitisho hautumiki tena: unadumu dakika 5 tu. Thibitisha tena kwamba ni wewe."
  },
  "Auth.ACCOUNT_DELETION_CODE_REQUIRED": {
    "de": "Gib den Code aus der E-Mail ein.",
    "fr": "Saisis le code reçu par e-mail.",
    "en": "Enter the code from the email.",
    "sw": "Weka msimbo kutoka kwa barua pepe."
  },
  "Auth.ACCOUNT_DELETION_CODE_INVALID": {
    "de": "Der Code stimmt nicht.",
    "fr": "Le code est incorrect.",
    "en": "The code is wrong.",
    "sw": "Msimbo si sahihi."
  },
  "Auth.ACCOUNT_DELETION_CODE_EXPIRED": {
    "de": "Der Code ist abgelaufen. Wähle «Neuen Code senden».",
    "fr": "Le code a expiré. Choisis « Envoyer un nouveau code ».",
    "en": "The code has expired. Choose “Send a new code”.",
    "sw": "Msimbo umeisha muda. Chagua “Tuma msimbo mpya”."
  },
  "Auth.ACCOUNT_DELETION_CODE_TOO_MANY_TRIES": {
    "de": "Zu oft ein falscher Code. Wähle «Neuen Code senden».",
    "fr": "Trop de codes incorrects. Choisis « Envoyer un nouveau code ».",
    "en": "A wrong code was entered too often. Choose “Send a new code”.",
    "sw": "Msimbo usio sahihi umewekwa mara nyingi mno. Chagua “Tuma msimbo mpya”."
  },
  "Auth.ACCOUNT_DELETION_CODE_RATE_LIMITED": {
    "de": "Du hast zu viele Codes angefordert. Versuch es später noch einmal.",
    "fr": "Tu as demandé trop de codes. Réessaie plus tard.",
    "en": "You asked for too many codes. Try again later.",
    "sw": "Umeomba misimbo mingi mno. Jaribu tena baadaye."
  },
  "Auth.ACCOUNT_DELETION_CODE_NOT_SENT": {
    "de": "Der Code konnte nicht gesendet werden. Versuch es später noch einmal.",
    "fr": "Le code n’a pas pu être envoyé. Réessaie plus tard.",
    "en": "The code could not be sent. Try again later.",
    "sw": "Msimbo haukuweza kutumwa. Jaribu tena baadaye."
  },
  "Auth.ACCOUNT_DELETION_CONFIRM_WITH_PASSWORD": {
    "de": "Bestätige mit deinem Passwort.",
    "fr": "Confirme avec ton mot de passe.",
    "en": "Confirm with your password.",
    "sw": "Thibitisha kwa nenosiri lako."
  },
  "Auth.ACCOUNT_DELETION_NO_CONFIRMATION_METHOD": {
    "de": "Setze zuerst ein Passwort. Damit bestätigst du, dass du es bist.",
    "fr": "Définis d’abord un mot de passe. Il te servira à confirmer que c’est bien toi.",
    "en": "Set a password first. You use it to confirm that it is you.",
    "sw": "Kwanza weka nenosiri. Utalitumia kuthibitisha kwamba ni wewe."
  },
  "Auth.ACCOUNT_DELETION_USE_OWN_ROUTE": {
    "de": "Dein eigenes Konto löschst du unter «Mein Konto».",
    "fr": "Tu supprimes ton propre compte sous « Mon compte ».",
    "en": "You delete your own account under “My account”.",
    "sw": "Unafuta akaunti yako mwenyewe chini ya “Akaunti yangu”."
  },
  "Auth.ACCOUNT_DELETION_BY_OTHER_ADMIN": {
    "de": "Dein eigenes Konto kann nur eine andere Person aus der Verwaltung löschen.",
    "fr": "Seule une autre personne de l’administration peut supprimer ton propre compte.",
    "en": "Only another administrator can delete your own account.",
    "sw": "Ni msimamizi mwingine tu anayeweza kufuta akaunti yako."
  },
  "Auth.OWN_ACCOUNT_DEACTIVATION": {
    "de": "Dein eigenes Konto kann nur eine andere Person aus der Verwaltung stilllegen.",
    "fr": "Seule une autre personne de l’administration peut désactiver ton propre compte.",
    "en": "Only another administrator can deactivate your own account.",
    "sw": "Ni msimamizi mwingine tu anayeweza kuzima akaunti yako."
  },
  "Auth.OWN_RECOVERY_REQUEST": {
    "de": "Über deine eigene Anfrage muss eine andere Person entscheiden.",
    "fr": "Une autre personne doit décider de ta propre demande.",
    "en": "Another person has to decide your own request.",
    "sw": "Mtu mwingine lazima aamue ombi lako mwenyewe."
  },
  "Auth.RECOVERY_REQUEST_ALREADY_DECIDED": {
    "de": "Über diese Anfrage wurde schon entschieden.",
    "fr": "Cette demande a déjà fait l’objet d’une décision.",
    "en": "This request has already been decided.",
    "sw": "Ombi hili tayari limeamuliwa."
  },

  // "Verwaltung" (UCM-AUTH-22): people and invitations, addressing the person with du / tu.
  "Auth.INVITE_LINK_FAILED": {
    "de": "Der Einladungslink konnte nicht abgerufen werden.",
    "fr": "Le lien d’invitation n’a pas pu être récupéré.",
    "en": "The invitation link could not be fetched.",
    "sw": "Kiungo cha mwaliko hakikuweza kupatikana."
  },
  "Auth.USE_PASSWORD_RESET": {
    "de": "Die Person hat sich schon angemeldet. Das Passwort lässt sich über «Passwort vergessen» zurücksetzen.",
    "fr": "Cette personne s’est déjà connectée. Elle peut réinitialiser son mot de passe via « Mot de passe oublié ».",
    "en": "This person has already signed in. They can reset their password with “Forgot password”.",
    "sw": "Mtu huyu tayari ameingia. Anaweza kuweka upya nenosiri lake kupitia «Umesahau nenosiri»."
  },
  "Auth.RANK_INSUFFICIENT": {
    "de": "Dafür reicht deine Rolle nicht aus.",
    "fr": "Ton rôle ne suffit pas pour cela.",
    "en": "Your role is not high enough for this.",
    "sw": "Jukumu lako halitoshi kwa hili."
  },
  "PeopleAdmin.TITLE": { "de": "Verwaltung", "fr": "Administration", "en": "Administration", "sw": "Usimamizi" },
  "PeopleAdmin.ROLE_ADMIN": { "de": "Administration", "fr": "Administration", "en": "Administration", "sw": "Utawala" },
  "PeopleAdmin.ROLE_SUPERVISOR": { "de": "Leitung", "fr": "Direction", "en": "Lead", "sw": "Msimamizi" },
  "PeopleAdmin.ROLE_MEMBER": { "de": "Mitglied", "fr": "Membre", "en": "Member", "sw": "Mwanachama" },
  "PeopleAdmin.ROLE_PARTICIPANT": { "de": "Teilnehmer/in", "fr": "Participant/e", "en": "Participant", "sw": "Mshiriki" },
  "PeopleAdmin.ROLE_TEAM": { "de": "Team", "fr": "Équipe", "en": "Team", "sw": "Timu" },
  "PeopleAdmin.ROLE_TEACHER": { "de": "Lehrperson", "fr": "Enseignant/e", "en": "Teacher", "sw": "Mwalimu" },
  "PeopleAdmin.ROLE_STUDENT": { "de": "Student/in", "fr": "Étudiant/e", "en": "Student", "sw": "Mwanafunzi" },
  "PeopleAdmin.ROLE_NONE": { "de": "Keine Rolle", "fr": "Aucun rôle", "en": "No role", "sw": "Hakuna jukumu" },
  "PeopleAdmin.TAB_PEOPLE": { "de": "Personen", "fr": "Personnes", "en": "People", "sw": "Watu" },
  "PeopleAdmin.NOT_SIGNED_IN": {
    "de": "Du bist nicht angemeldet.",
    "fr": "Tu n’es pas connecté.",
    "en": "You are not signed in.",
    "sw": "Hujaingia."
  },
  "PeopleAdmin.NO_RIGHT": {
    "de": "Du hast kein Recht, hier etwas zu verwalten.",
    "fr": "Tu n’as aucun droit de gérer quoi que ce soit ici.",
    "en": "You have no right to manage anything here.",
    "sw": "Huna haki ya kusimamia chochote hapa."
  },
  "PeopleAdmin.LOADING": { "de": "Wird geladen", "fr": "Chargement", "en": "Loading", "sw": "Inapakia" },
  "PeopleAdmin.RETRY": { "de": "Erneut versuchen", "fr": "Réessayer", "en": "Try again", "sw": "Jaribu tena" },
  "PeopleAdmin.CLOSE": { "de": "Schliessen", "fr": "Fermer", "en": "Close", "sw": "Funga" },
  "PeopleAdmin.INVITE_UNAVAILABLE": {
    "de": "Ob Einladen möglich ist, konnte nicht geprüft werden.",
    "fr": "Impossible de vérifier si l’invitation est possible.",
    "en": "Whether inviting is possible could not be checked.",
    "sw": "Haikuweza kukaguliwa kama kualika kunawezekana."
  },
  "PeopleAdmin.SEARCH_LABEL": { "de": "Person suchen", "fr": "Chercher une personne", "en": "Search people", "sw": "Tafuta mtu" },
  "PeopleAdmin.SEARCH_PLACEHOLDER": { "de": "Name oder E-Mail", "fr": "Nom ou e-mail", "en": "Name or email", "sw": "Jina au barua pepe" },
  "PeopleAdmin.FILTER_LABEL": { "de": "Personen filtern", "fr": "Filtrer les personnes", "en": "Filter people", "sw": "Chuja watu" },
  "PeopleAdmin.FILTER_ALL": { "de": "Alle Personen", "fr": "Toutes les personnes", "en": "Everybody", "sw": "Wote" },
  "PeopleAdmin.FILTER_NEVER_SIGNED_IN": {
    "de": "Noch nie angemeldet", "fr": "Jamais connecté", "en": "Never signed in", "sw": "Hawajawahi kuingia"
  },
  "PeopleAdmin.SORT_LABEL": { "de": "Sortieren", "fr": "Trier", "en": "Sort", "sw": "Panga" },
  "PeopleAdmin.SORT_BY": {
    "de": "Nach {{label}} sortieren", "fr": "Trier par {{label}}", "en": "Sort by {{label}}", "sw": "Panga kwa {{label}}"
  },
  "PeopleAdmin.COL_NAME": { "de": "Name", "fr": "Nom", "en": "Name", "sw": "Jina" },
  "PeopleAdmin.COL_ROLE": { "de": "Rolle", "fr": "Rôle", "en": "Role", "sw": "Jukumu" },
  "PeopleAdmin.COL_LAST_SIGN_IN": {
    "de": "Zuletzt angemeldet", "fr": "Dernière connexion", "en": "Last signed in", "sw": "Alingia mara ya mwisho"
  },
  "PeopleAdmin.INVITE_BUTTON": { "de": "Einladen", "fr": "Inviter", "en": "Invite", "sw": "Alika" },
  "PeopleAdmin.INVITED": { "de": "Eingeladen", "fr": "Invité", "en": "Invited", "sw": "Amealikwa" },
  "PeopleAdmin.NONE_FOUND": {
    "de": "Keine Person gefunden.", "fr": "Aucune personne trouvée.", "en": "No person found.", "sw": "Hakuna mtu aliyepatikana."
  },
  "PeopleAdmin.NO_PEOPLE": {
    "de": "Noch keine Personen.", "fr": "Aucune personne pour l’instant.", "en": "No people yet.", "sw": "Bado hakuna watu."
  },
  "PeopleAdmin.PER_PAGE": { "de": "Pro Seite", "fr": "Par page", "en": "Per page", "sw": "Kwa ukurasa" },
  "PeopleAdmin.PER_PAGE_LABEL": {
    "de": "Personen pro Seite", "fr": "Personnes par page", "en": "People per page", "sw": "Watu kwa ukurasa"
  },
  "PeopleAdmin.RANGE": {
    "de": "{{from}} bis {{to}} von {{total}}",
    "fr": "{{from}} à {{to}} sur {{total}}",
    "en": "{{from}} to {{to}} of {{total}}",
    "sw": "{{from}} hadi {{to}} kati ya {{total}}"
  },
  "PeopleAdmin.PREVIOUS_PAGE": {
    "de": "Vorherige Seite", "fr": "Page précédente", "en": "Previous page", "sw": "Ukurasa uliopita"
  },
  "PeopleAdmin.NEXT_PAGE": { "de": "Nächste Seite", "fr": "Page suivante", "en": "Next page", "sw": "Ukurasa unaofuata" },
  "PeopleAdmin.NEVER_SIGNED_IN": {
    "de": "Noch nie angemeldet", "fr": "Jamais connecté", "en": "Never signed in", "sw": "Hajawahi kuingia"
  },
  "PeopleAdmin.RESEND_INVITE": {
    "de": "Einladung erneut senden", "fr": "Renvoyer l’invitation", "en": "Send invitation again", "sw": "Tuma mwaliko tena"
  },
  "PeopleAdmin.COPY_LINK": { "de": "Link kopieren", "fr": "Copier le lien", "en": "Copy link", "sw": "Nakili kiungo" },
  "PeopleAdmin.INVITE_RESENT": {
    "de": "Einladung gesendet.", "fr": "Invitation envoyée.", "en": "Invitation sent.", "sw": "Mwaliko umetumwa."
  },
  "PeopleAdmin.LINK_COPIED": {
    "de": "Einladungslink kopiert.", "fr": "Lien d’invitation copié.", "en": "Invitation link copied.", "sw": "Kiungo cha mwaliko kimenakiliwa."
  },
  "PeopleAdmin.LINK_NOT_COPIED": {
    "de": "Der Link konnte nicht kopiert werden.",
    "fr": "Le lien n’a pas pu être copié.",
    "en": "The link could not be copied.",
    "sw": "Kiungo hakikuweza kunakiliwa."
  },
  "PeopleAdmin.DELETE_PERSON": {
    "de": "Person löschen", "fr": "Supprimer la personne", "en": "Delete person", "sw": "Futa mtu"
  },
  "PeopleAdmin.DELETE_CONFIRM": {
    "de": "Möchtest du {{name}} wirklich löschen?",
    "fr": "Veux-tu vraiment supprimer {{name}} ?",
    "en": "Do you really want to delete {{name}}?",
    "sw": "Je, unataka kumfuta {{name}} kweli?"
  },
  "PeopleAdmin.INVITE_TITLE": { "de": "Einladen", "fr": "Inviter", "en": "Invite", "sw": "Alika" },
  "PeopleAdmin.ADDRESSES_LABEL": {
    "de": "E-Mail-Adressen", "fr": "Adresses e-mail", "en": "Email addresses", "sw": "Anwani za barua pepe"
  },
  "PeopleAdmin.ADDRESSES_HINT": {
    "de": "Mehrere mit Komma oder neuer Zeile trennen.",
    "fr": "Sépare plusieurs adresses par une virgule ou un retour à la ligne.",
    "en": "Separate several with a comma or a new line.",
    "sw": "Tenganisha nyingi kwa koma au mstari mpya."
  },
  "PeopleAdmin.LOAD_CSV": {
    "de": "Aus CSV-Datei laden", "fr": "Charger depuis un fichier CSV", "en": "Load from CSV file", "sw": "Pakia kutoka faili ya CSV"
  },
  "PeopleAdmin.ALREADY_INVITED": {
    "de": "Alle Adressen in der Datei wurden bereits eingeladen.",
    "fr": "Toutes les adresses du fichier ont déjà reçu une invitation.",
    "en": "All addresses in this file have already been invited.",
    "sw": "Anwani zote kwenye faili hili tayari zimepokea mwaliko."
  },
  "PeopleAdmin.SEND_ONE": {
    "de": "Einladung senden", "fr": "Envoyer l’invitation", "en": "Send invitation", "sw": "Tuma mwaliko"
  },
  "PeopleAdmin.SEND_MANY": {
    "de": "{{count}} Einladungen senden",
    "fr": "Envoyer {{count}} invitations",
    "en": "Send {{count}} invitations",
    "sw": "Tuma mialiko {{count}}"
  },
  "PeopleAdmin.SENDING": { "de": "Wird gesendet", "fr": "Envoi en cours", "en": "Sending", "sw": "Inatuma" },
  "PeopleAdmin.SEND_PROGRESS": {
    "de": "Fortschritt beim Senden", "fr": "Progression de l’envoi", "en": "Sending progress", "sw": "Maendeleo ya kutuma"
  },
  "PeopleAdmin.SAVING": { "de": "Wird gespeichert", "fr": "Enregistrement en cours", "en": "Saving", "sw": "Inahifadhi" },
  "PeopleAdmin.PROGRESS": {
    "de": "{{done}} von {{total}}", "fr": "{{done}} sur {{total}}", "en": "{{done}} of {{total}}", "sw": "{{done}} kati ya {{total}}"
  },
  "PeopleAdmin.RESULT_SUMMARY": {
    "de": "{{ok}} von {{total}} gesendet",
    "fr": "{{ok}} sur {{total}} envoyées",
    "en": "{{ok}} of {{total}} sent",
    "sw": "{{ok}} kati ya {{total}} imetumwa"
  },
  "PeopleAdmin.NOT_AN_ADDRESS": {
    "de": "Keine gültige Adresse.", "fr": "Adresse non valide.", "en": "Not a valid address.", "sw": "Anwani si sahihi."
  }
};
