const express = require('express');
const { v4: uuid } = require('uuid');
const crypto = require('crypto');
const { q, one } = require('../db');

const router = express.Router();
function requireMerchant(req,res,next){ if(!req.session?.merchant_id) return res.status(401).json({error:'not connected'}); next(); }

// Ingest invoice (US-1/2/5): idempotent on (merchant_id, external_id)
router.post('/', requireMerchant, async (req,res)=>{
  try{
    const mId = req.session.merchant_id;
    const b = req.body || {};
    const now = new Date();

    if(!b.external_id || !b.issued_at || !b.currency || b.subtotal_cents==null || b.tax_cents==null || b.total_cents==null) {
      return res.status(400).json({error:'missing fields'});
    }

    // Upsert invoice idempotently
    let inv = await one(`SELECT * FROM invoices WHERE merchant_id=? AND external_id=?`, [mId, b.external_id]);
    let invoice_id = inv?.id || uuid();
    if(!inv){
      await q(`INSERT INTO invoices (id, external_id, merchant_id, issued_at, currency, subtotal_cents, tax_cents, total_cents, marketplace, payload)
               VALUES (?,?,?,?,?,?,?,?,?,?)`,
               [invoice_id, b.external_id, mId, new Date(b.issued_at), b.currency, b.subtotal_cents, b.tax_cents, b.total_cents, b.marketplace?1:0, JSON.stringify(b)]);
    }

    // Lines
    if (Array.isArray(b.lines)) {
      for (const ln of b.lines) {
        await q(`INSERT INTO invoice_lines (id, invoice_id, sku, description, qty, unit_cents, tax_code, tax_cents)
                 VALUES (?,?,?,?,?,?,?,?)`,
                 [uuid(), invoice_id, ln.sku||null, ln.description||null, ln.qty||0, ln.unit_cents||0, ln.tax_code||null, ln.tax_cents||0]);
      }
    }

    // Evidence hash-link
    const prev = await one(`SELECT hash FROM evidence_ledger WHERE merchant_id=? ORDER BY created_at DESC, id DESC LIMIT 1`, [mId]);
    const prev_hash = prev?.hash || null;
    const receiptStr = JSON.stringify({ invoice_id, external_id:b.external_id, issued_at:b.issued_at, totals:{subtotal_cents:b.subtotal_cents,tax_cents:b.tax_cents,total_cents:b.total_cents} });
    const hash = crypto.createHash('sha256')
      .update(prev_hash ? Buffer.from(prev_hash) : Buffer.alloc(0))
      .update(receiptStr)
      .update(now.toISOString())
      .digest();
    await q(`INSERT INTO evidence_ledger (id, merchant_id, event_type, payload, prev_hash, hash, created_at)
             VALUES (?,?,?,?,?,?,?)`,
             [uuid(), mId, 'invoice.ingested', JSON.stringify({invoice_id, external_id:b.external_id}), prev_hash, hash, now]);

    // Variance check vs expected_tax_cents (TI flag)
    if (b.expected_tax_cents != null) {
      const expected = Number(b.expected_tax_cents);
      const actual = Number(b.tax_cents);
      if (expected > 0) {
        const deltaPct = Math.abs(actual - expected) / expected;
        if (deltaPct > 0.005) {
          await q(`INSERT INTO compliance_flags (id, merchant_id, invoice_id, flag_type, details, status, created_at)
                   VALUES (?,?,?,?,?,'OPEN',NOW())`,
                   [uuid(), mId, invoice_id, 'TAX_VARIANCE', JSON.stringify({expected, actual, deltaPct})]);
        }
      }
    }

    res.json({ ok:true, invoice_id });
  }catch(e){
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
