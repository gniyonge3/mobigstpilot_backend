-- Create DB (once)
-- CREATE DATABASE mobigstpilot CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- CREATE USER 'mobi'@'localhost' IDENTIFIED BY 'mobi';
-- GRANT ALL ON mobigstpilot.* TO 'mobi'@'localhost';
-- FLUSH PRIVILEGES;
-- USE mobigstpilot;

CREATE TABLE IF NOT EXISTS merchants (
  id                  CHAR(36)      NOT NULL PRIMARY KEY,
  square_merchant_id  VARCHAR(191)  UNIQUE,
  business_name       VARCHAR(191),
  country_code        VARCHAR(2),
  currency_code       VARCHAR(3),
  primary_location_id VARCHAR(191),
  created_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS merchant_psp_accounts (
  id                CHAR(36)      NOT NULL PRIMARY KEY,
  merchant_id       CHAR(36)      NOT NULL,
  psp               VARCHAR(32)   NOT NULL,
  environment       VARCHAR(16)   NOT NULL,
  account_label     VARCHAR(191),
  access_token_enc  BLOB,
  refresh_token_enc BLOB,
  short_lived       TINYINT(1)    NOT NULL DEFAULT 0,
  scopes            TEXT          NOT NULL,
  expires_at        DATETIME      NULL,
  created_at        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_mpa_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE,
  CONSTRAINT uniq_mpa_merchant_psp_env UNIQUE KEY merchant_id_psp_environment (merchant_id, psp, environment),
  KEY idx_mpa_merchant (merchant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS split_instructions (
  id                 CHAR(36)      NOT NULL PRIMARY KEY,
  merchant_id        CHAR(36)      NOT NULL,
  jurisdiction_code  VARCHAR(32)   NOT NULL,
  rule               JSON          NOT NULL,
  effective_from     DATETIME      NOT NULL,
  effective_to       DATETIME      NULL,
  created_at         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_si_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE,
  CONSTRAINT uniq_si_merchant_juris_from UNIQUE KEY merchant_id_jurisdiction_code_effective_from (merchant_id, jurisdiction_code, effective_from),
  KEY idx_si_merchant_juris (merchant_id, jurisdiction_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evidence_ledger (
  id           CHAR(36)     NOT NULL PRIMARY KEY,
  merchant_id  CHAR(36)     NOT NULL,
  event_type   VARCHAR(191) NOT NULL,
  payload      JSON         NOT NULL,
  prev_hash    VARBINARY(64),
  hash         VARBINARY(64),
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ev_merchant_time (merchant_id, created_at),
  CONSTRAINT fk_ev_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS signed_receipts (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  merchant_id    CHAR(36)     NOT NULL,
  psp_payment_id VARCHAR(191) NOT NULL,
  amount_cents   BIGINT       NOT NULL,
  currency_code  VARCHAR(3)   NOT NULL,
  receipt        JSON         NOT NULL,
  signature      BLOB         NOT NULL,
  key_id         VARCHAR(191) NOT NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uniq_sr_merchant_payment UNIQUE KEY (merchant_id, psp_payment_id),
  KEY idx_sr_merchant (merchant_id),
  CONSTRAINT fk_sr_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tax_quotes (
  id                 CHAR(36)    NOT NULL PRIMARY KEY,
  merchant_id        CHAR(36)    NOT NULL,
  jurisdiction_code  VARCHAR(32) NOT NULL,
  currency_code      VARCHAR(3)  NOT NULL,
  amount_cents       BIGINT      NOT NULL,
  result             JSON        NOT NULL,
  created_at         DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_tq_merchant_time (merchant_id, created_at),
  CONSTRAINT fk_tq_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoices (
  id             CHAR(36) PRIMARY KEY,
  external_id    VARCHAR(191) NOT NULL,
  merchant_id    CHAR(36) NOT NULL,
  issued_at      DATETIME NOT NULL,
  currency       VARCHAR(3) NOT NULL,
  subtotal_cents BIGINT NOT NULL,
  tax_cents      BIGINT NOT NULL,
  total_cents    BIGINT NOT NULL,
  marketplace    TINYINT(1) NOT NULL DEFAULT 0,
  payload        JSON NOT NULL,
  UNIQUE KEY uniq_invoice_ext (merchant_id, external_id),
  CONSTRAINT fk_inv_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoice_lines (
  id           CHAR(36) PRIMARY KEY,
  invoice_id   CHAR(36) NOT NULL,
  sku          VARCHAR(191),
  description  VARCHAR(191),
  qty          DECIMAL(12,4),
  unit_cents   BIGINT,
  tax_code     VARCHAR(64),
  tax_cents    BIGINT,
  CONSTRAINT fk_invline_inv FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS taxability_catalog (
  id        CHAR(36) PRIMARY KEY,
  version   INT NOT NULL,
  sku       VARCHAR(191) NOT NULL,
  tax_code  VARCHAR(64) NOT NULL,
  rate      DECIMAL(8,5) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_ver_sku (version, sku)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS compliance_flags (
  id            CHAR(36) PRIMARY KEY,
  merchant_id   CHAR(36) NOT NULL,
  invoice_id    CHAR(36) NULL,
  flag_type     ENUM('TAX_VARIANCE','NEXUS_TRIGGER','RECON_MISMATCH') NOT NULL,
  details       JSON NOT NULL,
  status        ENUM('OPEN','ACK','RESOLVED') NOT NULL DEFAULT 'OPEN',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cf_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE,
  CONSTRAINT fk_cf_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nexus_thresholds (
  id           CHAR(36) PRIMARY KEY,
  merchant_id  CHAR(36) NOT NULL,
  state_code   VARCHAR(2) NOT NULL,
  amount_cents BIGINT NOT NULL,
  tx_count     INT NOT NULL,
  window_days  INT NOT NULL DEFAULT 365,
  UNIQUE KEY uniq_merchant_state (merchant_id, state_code),
  CONSTRAINT fk_nt_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settlement_ledger (
  id           CHAR(36) PRIMARY KEY,
  merchant_id  CHAR(36) NOT NULL,
  src_payment  VARCHAR(191) NOT NULL,
  net_cents    BIGINT NOT NULL,
  tax_cents    BIGINT NOT NULL,
  routed_to_merchant   TINYINT(1) DEFAULT 0,
  routed_to_authority  TINYINT(1) DEFAULT 0,
  routed_at     DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_settle_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS filing_workpapers (
  id            CHAR(36) PRIMARY KEY,
  merchant_id   CHAR(36) NOT NULL,
  period        VARCHAR(7) NOT NULL,
  state_code    VARCHAR(2) NOT NULL,
  marketplace_sales_cents BIGINT NOT NULL DEFAULT 0,
  direct_sales_cents      BIGINT NOT NULL DEFAULT 0,
  tax_due_cents           BIGINT NOT NULL DEFAULT 0,
  payload       JSON NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_wp (merchant_id, period, state_code),
  CONSTRAINT fk_wp_merchant FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS consumer_rewards (
  id            CHAR(36) PRIMARY KEY,
  receipt_id    CHAR(36) NOT NULL,
  consumer_id   VARCHAR(191) NULL,
  points        INT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rewards_receipt FOREIGN KEY (receipt_id) REFERENCES signed_receipts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
