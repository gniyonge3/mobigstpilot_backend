const express = require('express');
const { one } = require('../db');
const { signPayload } = require('../crypto');

const router = express.Router();

router.get('/:id', async (req,res)=>{
  const rec = await one(`SELECT * FROM signed_receipts WHERE id=?`, [req.params.id]);
  if (!rec) return res.status(404).json({error:'not found'});
  const payloadStr = typeof rec.receipt === 'string' ? rec.receipt : JSON.stringify(rec.receipt);
  const sig = signPayload(payloadStr);
  const ok = Buffer.compare(sig, Buffer.from(rec.signature)) === 0;
  res.json({ ok, receipt: rec });
});

module.exports = router;
