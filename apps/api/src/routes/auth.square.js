const express = require('express');
const { v4: uuid } = require('uuid');
const { q } = require('../db');
const { encrypt } = require('../crypto');

const router = express.Router();

router.get('/start', async (req,res)=>{
  if (process.env.MOCK_MODE !== 'true') {
    return res.status(501).send('Live OAuth not configured in this starter. Set MOCK_MODE=true for demo.');
  }
  const merchantId = uuid();
  const now = new Date();
  await q(
    `INSERT INTO merchants (id, business_name, country_code, currency_code, created_at, updated_at)
     VALUES (?,?,?,?,?,?)`,
    [merchantId, 'Demo Coffee', 'US', 'USD', now, now]
  );
  await q(
    `INSERT INTO merchant_psp_accounts (id, merchant_id, psp, environment, account_label, access_token_enc, scopes, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?, ?, ?)`,
    [uuid(), merchantId, 'square', 'sandbox', 'Square Sandbox', encrypt('MOCK_TOKEN'), 'MERCHANT_PROFILE_READ,PAYMENTS_READ', now, now]
  );
  req.session.merchant_id = merchantId;
  console.log("BE Logger:Calling..");
  res.redirect((process.env.BASE_URL || 'http://localhost:5173') + '/dashboard');
});

module.exports = router;
