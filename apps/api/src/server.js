require('dotenv').config();
const express = require('express');
const session = require('express-session');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const { assertKeys } = require('./crypto');

assertKeys();
const cors = require('cors');
const FRONTEND =
  process.env.FRONTEND_ORIGIN ||
  'http://localhost:5173'; // adjust to your Vite port (5173/5174/5175)

const app = express();
app.use(morgan('dev'));
app.use(cookieParser());
app.use(express.json({ limit:'2mb' }));

app.use(session({
  name: 'mobigst_sess',
  secret: process.env.SESSION_SECRET || 'dev',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly:true, sameSite:'lax', secure:false }
}));


app.use(
  cors({
    origin: [FRONTEND, 'http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'],
    credentials: true, // allow cookies/sessions
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-admin-key'],
  })
);

// handle preflight for any route
app.options('*', cors({
  origin: true,
  credentials: true
}));


app.get('/healthz', (_,res)=> res.json({ ok:true, mock: process.env.MOCK_MODE === 'true' }));

app.use('/auth/square', require('./routes/auth.square'));
app.use('/api', require('./routes/merchant'));
app.use('/api/tax', require('./routes/tax'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/compliance', require('./routes/compliance'));
app.use('/api/filing', require('./routes/filing'));
app.use('/api/settlement', require('./routes/settlement'));
app.use('/api/verify', require('./routes/verify'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/webhooks', require('./routes/webhooks'));

const port = Number(process.env.PORT || 3020);
app.listen(port, () => console.log(`✅ API listening on http://localhost:${port}`));
