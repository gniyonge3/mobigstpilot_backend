const express = require('express');
const { v4: uuid } = require('uuid');
const { q, one } = require('../db');
const { splitPayment } = require('../tax/engine');

const router = express.Router();
function requireMerchant(req,res,next){ if(!req.session?.merchant_id) return res.status(401).json({error:'not connected'}); next(); }

router.post('/rules/upsert', requireMerchant, async (req,res)=>{
  const { jurisdiction_code, rule, effective_from } = req.body || {};
  if (!jurisdiction_code || !rule || !effective_from) return res.status(400).json({error:'bad params'});
  const now = new Date();
  await q(
    `INSERT INTO split_instructions (id, merchant_id, jurisdiction_code, rule, effective_from, effective_to, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE rule=VALUES(rule), updated_at=VALUES(updated_at)`,
    [uuid(), req.session.merchant_id, jurisdiction_code, JSON.stringify(rule), new Date(effective_from), null, now, now]
  );
  res.json({ ok: true });
});

router.post('/quote', requireMerchant, async (req,res)=>{
  const { amount_cents, currency, jurisdiction_code } = req.body || {};
  if(!amount_cents || !currency || !jurisdiction_code) return res.status(400).json({error:'bad params'});
  const ruleRow = await one(
    `SELECT * FROM split_instructions WHERE merchant_id=? AND jurisdiction_code=? ORDER BY effective_from DESC LIMIT 1`,
    [req.session.merchant_id, jurisdiction_code]
  );
  if(!ruleRow) return res.status(404).json({error:'no rule'});
  const result = splitPayment(Number(amount_cents), currency, ruleRow.rule);
  await q(
    `INSERT INTO tax_quotes (id, merchant_id, jurisdiction_code, currency_code, amount_cents, result, created_at)
     VALUES (?,?,?,?,?,?,NOW())`,
    [uuid(), req.session.merchant_id, jurisdiction_code, currency, Number(amount_cents), JSON.stringify(result)]
  );
  res.json(result);
});

module.exports = router;
