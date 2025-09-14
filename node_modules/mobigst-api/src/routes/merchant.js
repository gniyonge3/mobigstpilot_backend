const express = require('express');
const { one } = require('../db');

const router = express.Router();

function requireMerchant(req,res,next){ if(!req.session?.merchant_id) return res.status(401).json({error:'not connected'}); next(); }

router.get('/me', requireMerchant, async (req,res)=>{
  const m = await one(`SELECT * FROM merchants WHERE id=?`, [req.session.merchant_id]);
  res.json({ merchant: m });
});

router.get('/locations', requireMerchant, async (_req,res)=>{
  if (process.env.MOCK_MODE === 'true') {
    return res.json({ locations: [{ id:'L1', name:'Downtown', timezone:'America/Los_Angeles', currency:'USD' }] });
  }
  res.status(501).json({ error: 'Live Square call not wired in starter.' });
});

router.get('/payments', requireMerchant, async (_req,res)=>{
  if (process.env.MOCK_MODE === 'true') {
    return res.json({ payments: [{ id:'P1', status:'COMPLETED', amount_money:{amount:1299, currency:'USD'}, created_at: new Date().toISOString() }] });
  }
  res.status(501).json({ error: 'Live Square call not wired in starter.' });
});

module.exports = router;
