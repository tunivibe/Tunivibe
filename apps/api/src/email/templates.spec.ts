import { describe, expect, it } from 'vitest';
import { resetEmail, welcomeEmail } from './templates.js';

const link = 'http://localhost:5173/nouveau-mot-de-passe?jeton=abc';

describe('e-mail templates', () => {
  it('uses the brand colours', () => {
    const { html } = welcomeEmail('Sadek', link);
    expect(html).toContain('background:#EDE6DA;color:#342B29');
    expect(html).toContain('background:#722F37;color:#EDE6DA');
    expect(html).toContain('color:#5F514C');
  });

  it('welcomes a new team member', () => {
    const email = welcomeEmail('Sadek', link);
    expect(email.subject).toBe("Bienvenue dans l'équipe TUNIVIBE");
    expect(email.text).toContain(link);
    expect(email.html).toContain(`href="${link}"`);
    expect(email.text).toContain('7 jours');
  });

  it('sends a reset link', () => {
    const email = resetEmail(link);
    expect(email.subject).toBe('Choisis un nouveau mot de passe TUNIVIBE');
    expect(email.text).toContain(link);
    expect(email.html).toContain(`href="${link}"`);
    expect(email.text).toContain('1 heure');
  });

  it('escapes the name in the html', () => {
    expect(welcomeEmail('<script>x</script>', link).html).not.toContain('<script>');
  });
});
