const express = require('express');
const { v4: uuid } = require('uuid');
const { q } = require('../db');

const router = express.Router();
function requireMerchant(req,res,next){ if(!req.session?.merchant_id) return res.status(401).json({error:'not connected'}); next(); }

router.post('/build', requireMerchant, async (req,res)=>{
  const { period='2025-09', state_code='TX' } = req.body || {};
  // Aggregate invoices for the period; demo logic uses invoice payload possibly containing state_code
  const invs = await q(`SELECT * FROM invoices WHERE merchant_id=? AND DATE_FORMAT(issued_at,'%Y-%m')=?`, [req.session.merchant_id, period]);
  let marketplace = 0, direct = 0, tax_due = 0;
  for (const r of invs) {
    const pay = r.payload || {};
    const st = (pay.state_code || state_code);
    if (st !== state_code) continue; // only this state for now
    if (r.marketplace) marketplace += Number(r.total_cents||0);
    else direct += Number(r.total_cents||0);
    tax_due += Number(r.tax_cents||0);
  }
  const payload = { period, state_code, marketplace_sales_cents: marketplace, direct_sales_cents: direct, tax_due_cents: tax_due };
  await q(`INSERT INTO filing_workpapers (id, merchant_id, period, state_code, marketplace_sales_cents, direct_sales_cents, tax_due_cents, payload)
           VALUES (?,?,?,?,?,?,?,?)
           ON DUPLICATE KEY UPDATE marketplace_sales_cents=VALUES(marketplace_sales_cents), direct_sales_cents=VALUES(direct_sales_cents), tax_due_cents=VALUES(tax_due_cents), payload=VALUES(payload)`,
           [uuid(), req.session.merchant_id, period, state_code, marketplace, direct, tax_due, JSON.stringify(payload)]);
  res.json({ ok:true, workpaper: payload });
});

router.get('/list', requireMerchant, async (req,res)=>{
  const rows = await q(`SELECT * FROM filing_workpapers WHERE merchant_id=? ORDER BY created_at DESC`, [req.session.merchant_id]);
  res.json({ workpapers: rows });
});

module.exports = router;
