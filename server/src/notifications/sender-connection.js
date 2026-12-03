import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { HttpError } from '../errors.js';
import { createGmailMailer } from './gmail-mailer.js';
import { emailAddress } from './settings-store.js';

// Store the IV, authentication tag and encrypted password together. The key lives on the host.
export function managedMailer(pool, fallback, env, gmail = createGmailMailer) {
  const key = Buffer.from(env.SENDER_ENCRYPTION_KEY || '', 'base64');
  const editable = key.length === 32 && env.MAILPIT_ONLY !== 'true';
  async function row() {
    return (await pool.query('SELECT * FROM sender_connection WHERE id=1')).rows[0];
  }
  function provider(saved) {
    if (!saved) return fallback;
    if (!saved.address) throw new HttpError(503, 'Email delivery is disconnected.');
    if (!editable) throw new HttpError(503, 'The sender connection is unavailable.');
    const bytes = saved.credential;
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const password = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString();
    return gmail({ GMAIL_USER: saved.address, GMAIL_APP_PASSWORD: password });
  }
  return {
    async settings() {
      const saved = await row();
      if (!saved) return { ...fallback.settings(), editable };
      return { mode: saved.address ? 'gmail' : 'disconnected', authenticatedSender: saved.address,
        ready: Boolean(saved.address && editable), verifiedAt: saved.verified_at, editable };
    },
    async connect(input) {
      if (!editable) throw new HttpError(503, 'Sender changes are unavailable on this installation.');
      const address = emailAddress(input?.address, 'sender').toLowerCase();
      const password = typeof input?.password === 'string' ? input.password.replace(/\s/g, '') : '';
      if (!/^[a-zA-Z0-9]{16}$/.test(password)) throw new HttpError(400, 'Enter the 16-character Gmail app password.');
      await gmail({ GMAIL_USER: address, GMAIL_APP_PASSWORD: password }).verify();
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      const encrypted = Buffer.concat([cipher.update(password), cipher.final()]);
      await pool.query(`INSERT INTO sender_connection VALUES (1,$1,$2,now()) ON CONFLICT (id)
        DO UPDATE SET address=excluded.address, credential=excluded.credential, verified_at=excluded.verified_at`,
        [address, Buffer.concat([iv, cipher.getAuthTag(), encrypted])]);
    },
    async disconnect() {
      if (!editable) throw new HttpError(503, 'Sender changes are unavailable on this installation.');
      await pool.query(`INSERT INTO sender_connection VALUES (1,NULL,NULL,NULL) ON CONFLICT (id)
        DO UPDATE SET address=NULL, credential=NULL, verified_at=NULL`);
    },
    async send(message, settings) {
      const saved = await row();
      return provider(saved).send(message, saved ? { ...settings, senderAddress: saved.address } : settings);
    },
  };
}
