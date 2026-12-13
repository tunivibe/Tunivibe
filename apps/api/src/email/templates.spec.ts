import { describe, expect, it } from 'vitest';
import { resetEmail, welcomeEmail } from './templates.js';

const link = 'http://localhost:5173/nouveau-mot-de-passe?jeton=abc';

describe('e-mail templates', () => {
  it('uses the brand colours', () => {
    const { html } = welcomeEmail('Sadek', link);
    expect(html).toContain('background:#F1E9DD;color:#332824');
    expect(html).toContain('background:#9B1B30;color:#F1E9DD');
    expect(html).toContain('color:#6B5A52');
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
