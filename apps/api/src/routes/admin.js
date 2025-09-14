const express = require('express');
const { q } = require('../db');

const router = express.Router();

router.get('/merchants', async (req,res)=>{
  if ((req.header('x-admin-key')||'') !== process.env.ADMIN_API_KEY) return res.status(403).json({error:'forbidden'});
  const rows = await q(`SELECT id, square_merchant_id, business_name, country_code, currency_code, created_at FROM merchants ORDER BY created_at DESC LIMIT 500`);
  res.json({ merchants: rows });
});

module.exports = router;
