const express = require('express');
const { q } = require('../db');

const router = express.Router();
function requireMerchant(req,res,next){ if(!req.session?.merchant_id) return res.status(401).json({error:'not connected'}); next(); }

router.get('/flags', requireMerchant, async (req,res)=>{
  const rows = await q(`SELECT * FROM compliance_flags WHERE merchant_id=? ORDER BY created_at DESC`, [req.session.merchant_id]);
  res.json({ flags: rows });
});

router.post('/flags/:id/status', requireMerchant, async (req,res)=>{
  const { id } = req.params;
  const { status } = req.body || {};
  if (!['OPEN','ACK','RESOLVED'].includes(status||'')) return res.status(400).json({error:'bad status'});
  await q(`UPDATE compliance_flags SET status=? WHERE id=? AND merchant_id=?`, [status, id, req.session.merchant_id]);
  res.json({ ok:true });
});

module.exports = router;
