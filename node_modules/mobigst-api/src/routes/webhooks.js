const express = require('express');
const { createHmac } = require('crypto');
const { q } = require('../db');
const { v4: uuid } = require('uuid');

const router = express.Router();
// Raw body needed for signature verification
router.post('/square', express.raw({ type: '*/*' }), async (req,res)=>{
  try{
    if (process.env.MOCK_MODE === 'true') {
      await q(`INSERT INTO webhook_events (id, merchant_id, source, event_type, delivery_id, signature, url, payload, received_at)
               VALUES (?,?,?,?,?,?,?, ?, NOW())`,
               [uuid(), null, 'square', null, null, 'MOCK', process.env.SQUARE_WEBHOOK_URL||'', req.body.toString('utf8') || '{}']);
      return res.json({ ok:true, mock:true });
    }
    const sigHeader = req.header('x-square-hmacsha256-signature') || '';
    const url = process.env.SQUARE_WEBHOOK_URL || '';
    const key = process.env.WEBHOOK_SIGNATURE_KEY || '';
    const expected = createHmac('sha256', key).update(url + req.body).digest('base64');
    if (sigHeader !== expected) return res.status(403).send('invalid signature');

    const payload = req.body.toString('utf8');
    await q(`INSERT INTO webhook_events (id, merchant_id, source, event_type, delivery_id, signature, url, payload, received_at)
             VALUES (?,?,?,?,?,?,?, ?, NOW())`,
             [uuid(), null, 'square', null, null, sigHeader, url, payload]);
    res.json({ ok:true });
  }catch(e){
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
