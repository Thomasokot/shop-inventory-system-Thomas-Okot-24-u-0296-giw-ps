CREATE TABLE roles (
    id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(40) NOT NULL UNIQUE,
    description VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE permissions (
    permission_key VARCHAR(80) PRIMARY KEY,
    description VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE role_permissions (
    role_id SMALLINT UNSIGNED NOT NULL,
    permission_key VARCHAR(80) NOT NULL,
    PRIMARY KEY (role_id, permission_key),
    CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles(id),
    CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_key) REFERENCES permissions(permission_key)
) ENGINE=InnoDB;

CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(160) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role_id SMALLINT UNSIGNED NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    password_changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

CREATE TABLE auth_tokens (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    device_name VARCHAR(120) NOT NULL,
    expires_at DATETIME NOT NULL,
    revoked_at DATETIME NULL,
    last_used_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_auth_tokens_user FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_auth_tokens_user_expiry (user_id, expires_at, revoked_at)
) ENGINE=InnoDB;

CREATE TABLE login_attempts (
    fingerprint CHAR(64) PRIMARY KEY,
    attempt_count SMALLINT UNSIGNED NOT NULL,
    window_started_at DATETIME NOT NULL,
    locked_until DATETIME NULL
) ENGINE=InnoDB;

INSERT INTO roles (name, description) VALUES
    ('administrator', 'Full access, including user and permission administration'),
    ('supervisor', 'Approvals, oversight, reconciliation, and reports'),
    ('cashier', 'Sales and assigned cash-session operations'),
    ('storekeeper', 'Goods receiving and inventory tasks'),
    ('accountant', 'Financial review, expenses, credit, and reports'),
    ('read_only', 'Explicitly permitted read-only access');

INSERT INTO permissions (permission_key, description) VALUES
    ('users.read', 'View users'),
    ('users.create', 'Create users'),
    ('users.update', 'Update users, status, and roles'),
    ('roles.manage', 'Manage role permissions'),
    ('products.read', 'View products and inventory'),
    ('products.create', 'Create products'),
    ('products.update', 'Update products'),
    ('products.archive', 'Archive products'),
    ('suppliers.read', 'View suppliers'),
    ('suppliers.create', 'Create suppliers'),
    ('suppliers.update', 'Update suppliers'),
    ('receipts.read', 'View goods receipts'),
    ('receipts.create', 'Receive goods'),
    ('receipts.reverse', 'Reverse a goods receipt'),
    ('sales.read', 'View sales'),
    ('sales.create', 'Create sales'),
    ('sales.discount', 'Apply discounts to sales'),
    ('sales.reverse', 'Reverse a sale'),
    ('cash.read', 'View cash sessions'),
    ('cash.open', 'Open a cash session'),
    ('cash.move', 'Record cash movements'),
    ('cash.close', 'Close a cash session'),
    ('cash.approve', 'Review cash variance'),
    ('customers.read', 'View customers and credit accounts'),
    ('customers.create', 'Create customers'),
    ('customers.update', 'Update customer credit settings'),
    ('credit.read', 'View customer credit'),
    ('credit.payment', 'Record customer credit payments'),
    ('expenses.read', 'View expenses'),
    ('expenses.create', 'Record expenses'),
    ('expenses.approve', 'Approve or reject expenses'),
    ('expenses.reverse', 'Reverse an approved expense with a reason'),
    ('stock.count', 'Create stock counts'),
    ('stock.approve', 'Approve stock counts and adjustments'),
    ('stock.adjust', 'Record a reasoned stock adjustment or loss'),
    ('reports.sales', 'View sales reports'),
    ('reports.stock', 'View stock reports'),
    ('reports.stock_movements', 'View stock movement history'),
    ('reports.finance', 'View financial reports'),
    ('reports.credit', 'View customer credit statements'),
    ('reports.export', 'Export authorized reports'),
    ('audit.read', 'View audit history'),
    ('trace.read', 'Trace transactions');

INSERT INTO role_permissions (role_id, permission_key)
SELECT r.id, p.permission_key
FROM roles r CROSS JOIN permissions p
WHERE r.name = 'administrator';

INSERT INTO role_permissions (role_id, permission_key)
SELECT r.id, p.permission_key
FROM roles r JOIN permissions p
WHERE r.name = 'supervisor'
  AND p.permission_key NOT IN ('users.create', 'roles.manage', 'sales.discount');

INSERT INTO role_permissions (role_id, permission_key)
SELECT r.id, p.permission_key
FROM roles r JOIN permissions p
WHERE r.name = 'cashier'
  AND p.permission_key IN (
    'products.read', 'sales.read', 'sales.create', 'cash.read', 'cash.open',
    'cash.move', 'cash.close', 'customers.read', 'credit.read'
  );

INSERT INTO role_permissions (role_id, permission_key)
SELECT r.id, p.permission_key
FROM roles r JOIN permissions p
WHERE r.name = 'storekeeper'
  AND p.permission_key IN (
    'products.read', 'products.create', 'products.update', 'suppliers.read',
    'suppliers.create', 'suppliers.update', 'receipts.read', 'receipts.create',
    'stock.count', 'reports.stock_movements'
  );

INSERT INTO role_permissions (role_id, permission_key)
SELECT r.id, p.permission_key
FROM roles r JOIN permissions p
WHERE r.name = 'accountant'
  AND p.permission_key IN (
    'products.read', 'suppliers.read', 'receipts.read', 'sales.read', 'cash.read',
    'customers.read', 'customers.create', 'customers.update', 'credit.read',
    'credit.payment', 'expenses.read', 'expenses.create', 'expenses.approve',
    'expenses.reverse', 'stock.adjust', 'reports.sales', 'reports.stock',
    'reports.stock_movements', 'reports.finance', 'reports.credit', 'reports.export',
    'audit.read', 'trace.read'
  );

INSERT INTO role_permissions (role_id, permission_key)
SELECT r.id, p.permission_key
FROM roles r JOIN permissions p
WHERE r.name = 'read_only'
  AND p.permission_key IN (
    'products.read', 'suppliers.read', 'receipts.read', 'sales.read', 'cash.read',
    'customers.read', 'credit.read', 'expenses.read', 'reports.sales',
    'reports.stock', 'reports.stock_movements', 'reports.finance',
    'reports.credit', 'audit.read', 'trace.read'
  );
