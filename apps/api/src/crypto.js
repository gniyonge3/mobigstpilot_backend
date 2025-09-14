const { randomBytes, createCipheriv, createDecipheriv, createHmac } = require('crypto');

const ENC_KEY = Buffer.from(process.env.ENCRYPTION_KEY_BASE64 || '', 'base64');
const SIG_KEY = Buffer.from(process.env.SIGNING_KEY_BASE64 || '', 'base64');

function assertKeys(){
  if (ENC_KEY.length !== 32) throw new Error('ENCRYPTION_KEY_BASE64 must be 32 bytes base64');
  if (SIG_KEY.length !== 32) throw new Error('SIGNING_KEY_BASE64 must be 32 bytes base64');
}

function encrypt(plain){
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', ENC_KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]);
}

function decrypt(buf){
  const iv = buf.subarray(0,12);
  const tag = buf.subarray(12,28);
  const enc = buf.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', ENC_KEY, iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(enc), decipher.final()]);
  return dec.toString('utf8');
}

function signPayload(str){
  return createHmac('sha256', SIG_KEY).update(str).digest();
}

module.exports = { assertKeys, encrypt, decrypt, signPayload };
