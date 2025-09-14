const express = require('express');
const { v4: uuid } = require('uuid');
const { q } = require('../db');

const router = express.Router();
function requireMerchant(req,res,next){ if(!req.session?.merchant_id) return res.status(401).json({error:'not connected'}); next(); }

router.post('/mock-route', requireMerchant, async (req,res)=>{
  const { src_payment='P1', net_cents=1000, tax_cents=180 } = req.body || {};
  await q(`INSERT INTO settlement_ledger (id, merchant_id, src_payment, net_cents, tax_cents, routed_to_merchant, routed_to_authority, routed_at)
           VALUES (?,?,?,?,?,?,?, NOW())`,
           [uuid(), req.session.merchant_id, src_payment, Number(net_cents), Number(tax_cents), 1, 1]);
  res.json({ ok:true });
});

router.get('/', requireMerchant, async (req,res)=>{
  const rows = await q(`SELECT * FROM settlement_ledger WHERE merchant_id=? ORDER BY created_at DESC`, [req.session.merchant_id]);
  res.json({ settlements: rows });
});

module.exports = router;
