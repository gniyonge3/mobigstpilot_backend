function rounder(n, m='nearest'){ if(m==='up') return Math.ceil(n); if(m==='down') return Math.floor(n); return Math.round(n); }
function splitPayment(amountCents, currency, rule){
  const base = rule.inclusive ? amount_cents_safe(amountCents) / (1 + Number(rule.rate||0)) : amount_cents_safe(amountCents);
  const tax = rule.inclusive ? (amount_cents_safe(amountCents) - base) : (base * Number(rule.rate||0));
  const taxC = rounder(tax, rule.round || 'nearest');
  const netC = rule.inclusive ? amount_cents_safe(amountCents) - taxC : amount_cents_safe(amountCents);
  const grossC = rule.inclusive ? amount_cents_safe(amountCents) : amount_cents_safe(amountCents) + taxC;
  return { currency, jurisdiction: rule.jurisdiction, net_cents: netC, tax_cents: taxC, gross_cents: grossC };
}
function amount_cents_safe(n){ return Math.max(0, Math.round(Number(n)||0)); }
module.exports = { splitPayment };
