/** The team e-mails, in French (features/team-sign-in.md). Plain and short. */
export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function layout(paragraphs: string[], link: string, button: string): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${p}</p>`).join('');
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:32px 16px;background:#EDE6DA;color:#342B29;font-family:Arial,sans-serif;font-size:16px;line-height:1.5">
<div style="max-width:480px;margin:0 auto">
<p style="margin:0 0 24px;font-size:28px;font-weight:bold;letter-spacing:1px">TUNIVIBE</p>
${body}
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="display:inline-block;padding:14px 24px;background:#722F37;color:#EDE6DA;font-weight:bold;text-decoration:none;border-radius:2px">${button}</a></p>
<p style="margin:0;font-size:14px;color:#5F514C">Si le bouton ne marche pas, copie ce lien dans ton navigateur :<br>${escapeHtml(link)}</p>
</div></body></html>`;
}

export function welcomeEmail(name: string, link: string): EmailContent {
  const lines = [
    `Salut ${name},`,
    "Tu fais maintenant partie de l'équipe TUNIVIBE. Choisis ton mot de passe pour te connecter au tableau de bord.",
    'Le lien fonctionne pendant 7 jours.',
  ];
  return {
    subject: "Bienvenue dans l'équipe TUNIVIBE",
    html: layout([`Salut ${escapeHtml(name)},`, ...lines.slice(1).map(escapeHtml)], link, 'Choisir mon mot de passe'),
    text: [...lines, '', `Choisir mon mot de passe : ${link}`].join('\n'),
  };
}

export function resetEmail(link: string): EmailContent {
  const lines = [
    'Tu as demandé à changer ton mot de passe TUNIVIBE.',
    "Le lien fonctionne pendant 1 heure, une seule fois. Si ce n'est pas toi, ignore cet e-mail : ton mot de passe ne change pas.",
  ];
  return {
    subject: 'Choisis un nouveau mot de passe TUNIVIBE',
    html: layout(lines.map(escapeHtml), link, 'Choisir un nouveau mot de passe'),
    text: [...lines, '', `Choisir un nouveau mot de passe : ${link}`].join('\n'),
  };
}
