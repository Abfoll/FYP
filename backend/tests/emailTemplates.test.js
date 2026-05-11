const { inviteTemplate } = require('../src/services/emailTemplates');

describe('inviteTemplate', () => {
  test('returns subject and html containing name and link', () => {
    const name = 'Test User';
    const link = 'https://example.com/reset?token=abc123';
    const { subject, html } = inviteTemplate(name, link);

    expect(subject).toMatch(/Welcome to School Bus Tracker/i);
    expect(html).toContain('Test User');
    expect(html).toContain(link);
  });
});
