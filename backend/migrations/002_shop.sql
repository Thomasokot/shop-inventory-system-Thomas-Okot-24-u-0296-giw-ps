CREATE TABLE product_categories (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE products (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(80) NOT NULL UNIQUE,
    barcode VARCHAR(100) NULL UNIQUE,
    name VARCHAR(180) NOT NULL,
    category_id BIGINT UNSIGNED NULL,
    unit VARCHAR(40) NOT NULL,
    average_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    selling_price DECIMAL(14,2) NOT NULL,
    reorder_level DECIMAL(14,3) NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    archived_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES product_categories(id),
    INDEX idx_products_name (name),
    INDEX idx_products_active (is_active, archived_at)
) ENGINE=InnoDB;

CREATE TABLE suppliers (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    contact_name VARCHAR(160) NULL,
    phone VARCHAR(50) NULL,
    email VARCHAR(190) NULL,
    address VARCHAR(255) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_suppliers_name (name)
) ENGINE=InnoDB;

CREATE TABLE inventory_locations (
    id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

INSERT INTO inventory_locations (name) VALUES ('Hospital Shop');

CREATE TABLE stock_balances (
    product_id BIGINT UNSIGNED NOT NULL,
    location_id SMALLINT UNSIGNED NOT NULL,
    quantity DECIMAL(14,3) NOT NULL DEFAULT 0,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (product_id, location_id),
    CONSTRAINT fk_stock_balances_product FOREIGN KEY (product_id) REFERENCES products(id),
    CONSTRAINT fk_stock_balances_location FOREIGN KEY (location_id) REFERENCES inventory_locations(id)
) ENGINE=InnoDB;

CREATE TABLE stock_movements (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT UNSIGNED NOT NULL,
    quantity_delta DECIMAL(14,3) NOT NULL,
    unit_cost DECIMAL(14,2) NOT NULL,
    movement_type ENUM(
        'receipt', 'receipt_reversal', 'sale', 'sale_reversal',
        'count_adjustment', 'loss', 'manual_adjustment'
    ) NOT NULL,
    reference_type VARCHAR(40) NOT NULL,
    reference_id BIGINT UNSIGNED NULL,
    reason VARCHAR(500) NOT NULL,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_stock_movements_product FOREIGN KEY (product_id) REFERENCES products(id),
    CONSTRAINT fk_stock_movements_user FOREIGN KEY (created_by) REFERENCES users(id),
    INDEX idx_stock_movements_product_date (product_id, created_at),
    INDEX idx_stock_movements_reference (reference_type, reference_id)
) ENGINE=InnoDB;

CREATE TABLE goods_receipts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reference VARCHAR(40) NOT NULL UNIQUE,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    supplier_id BIGINT UNSIGNED NOT NULL,
    invoice_reference VARCHAR(100) NULL,
    received_at DATETIME NOT NULL,
    status ENUM('posted', 'reversed') NOT NULL DEFAULT 'posted',
    created_by BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_goods_receipts_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
    CONSTRAINT fk_goods_receipts_user FOREIGN KEY (created_by) REFERENCES users(id),
    INDEX idx_goods_receipts_date (received_at)
) ENGINE=InnoDB;

CREATE TABLE goods_receipt_lines (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    receipt_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    quantity DECIMAL(14,3) NOT NULL,
    unit_cost DECIMAL(14,2) NOT NULL,
    previous_average_cost DECIMAL(14,2) NOT NULL,
    CONSTRAINT fk_receipt_lines_receipt FOREIGN KEY (receipt_id) REFERENCES goods_receipts(id),
    CONSTRAINT fk_receipt_lines_product FOREIGN KEY (product_id) REFERENCES products(id),
    INDEX idx_receipt_lines_product (product_id)
) ENGINE=InnoDB;

CREATE TABLE customers (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    phone VARCHAR(50) NULL,
    email VARCHAR(190) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_customers_name (name)
) ENGINE=InnoDB;

CREATE TABLE credit_accounts (
    customer_id BIGINT UNSIGNED PRIMARY KEY,
    credit_limit DECIMAL(14,2) NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_credit_accounts_customer FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB;

CREATE TABLE cash_sessions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reference VARCHAR(40) NOT NULL UNIQUE,
    user_id BIGINT UNSIGNED NOT NULL,
    opened_at DATETIME NOT NULL,
    opening_float DECIMAL(14,2) NOT NULL,
    expected_cash DECIMAL(14,2) NULL,
    counted_cash DECIMAL(14,2) NULL,
    variance DECIMAL(14,2) NULL,
    status ENUM('open', 'pending_review', 'closed') NOT NULL DEFAULT 'open',
    closed_at DATETIME NULL,
    reviewed_by BIGINT UNSIGNED NULL,
    reviewed_at DATETIME NULL,
    review_note VARCHAR(500) NULL,
    open_user_id BIGINT UNSIGNED GENERATED ALWAYS AS (
        CASE WHEN status IN ('open', 'pending_review') THEN user_id ELSE NULL END
    ) STORED UNIQUE,
    CONSTRAINT fk_cash_sessions_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_cash_sessions_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id),
    INDEX idx_cash_sessions_user_status (user_id, status),
    INDEX idx_cash_sessions_opened (opened_at)
) ENGINE=InnoDB;

CREATE TABLE sales (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reference VARCHAR(40) NOT NULL UNIQUE,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    cashier_id BIGINT UNSIGNED NOT NULL,
    cash_session_id BIGINT UNSIGNED NOT NULL,
    customer_id BIGINT UNSIGNED NULL,
    subtotal DECIMAL(14,2) NOT NULL,
    discount DECIMAL(14,2) NOT NULL DEFAULT 0,
    tax DECIMAL(14,2) NOT NULL DEFAULT 0,
    total DECIMAL(14,2) NOT NULL,
    status ENUM('posted', 'reversed') NOT NULL DEFAULT 'posted',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reversed_at DATETIME NULL,
    reversed_by BIGINT UNSIGNED NULL,
    reversal_reason VARCHAR(500) NULL,
    CONSTRAINT fk_sales_cashier FOREIGN KEY (cashier_id) REFERENCES users(id),
    CONSTRAINT fk_sales_session FOREIGN KEY (cash_session_id) REFERENCES cash_sessions(id),
    CONSTRAINT fk_sales_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
    CONSTRAINT fk_sales_reversed_by FOREIGN KEY (reversed_by) REFERENCES users(id),
    INDEX idx_sales_date (created_at),
    INDEX idx_sales_cashier (cashier_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE sale_lines (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sale_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    product_name VARCHAR(180) NOT NULL,
    product_code VARCHAR(80) NOT NULL,
    unit VARCHAR(40) NOT NULL,
    quantity DECIMAL(14,3) NOT NULL,
    unit_price DECIMAL(14,2) NOT NULL,
    unit_cost DECIMAL(14,2) NOT NULL,
    line_total DECIMAL(14,2) NOT NULL,
    CONSTRAINT fk_sale_lines_sale FOREIGN KEY (sale_id) REFERENCES sales(id),
    CONSTRAINT fk_sale_lines_product FOREIGN KEY (product_id) REFERENCES products(id),
    INDEX idx_sale_lines_product (product_id)
) ENGINE=InnoDB;

CREATE TABLE sale_payments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sale_id BIGINT UNSIGNED NOT NULL,
    method ENUM('cash', 'mobile_money', 'card', 'bank_transfer', 'credit') NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    reference VARCHAR(120) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sale_payments_sale FOREIGN KEY (sale_id) REFERENCES sales(id),
    INDEX idx_sale_payments_method_date (method, created_at)
) ENGINE=InnoDB;

CREATE TABLE credit_ledger (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    customer_id BIGINT UNSIGNED NOT NULL,
    sale_id BIGINT UNSIGNED NULL,
    payment_reference VARCHAR(40) NULL,
    entry_type ENUM('sale', 'payment', 'reversal') NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    note VARCHAR(500) NULL,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_credit_ledger_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
    CONSTRAINT fk_credit_ledger_sale FOREIGN KEY (sale_id) REFERENCES sales(id),
    CONSTRAINT fk_credit_ledger_user FOREIGN KEY (created_by) REFERENCES users(id),
    INDEX idx_credit_ledger_customer_date (customer_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE credit_payments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reference VARCHAR(40) NOT NULL UNIQUE,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    customer_id BIGINT UNSIGNED NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    method ENUM('cash', 'mobile_money', 'card', 'bank_transfer') NOT NULL,
    payment_reference VARCHAR(120) NULL,
    cash_session_id BIGINT UNSIGNED NULL,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_credit_payments_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
    CONSTRAINT fk_credit_payments_session FOREIGN KEY (cash_session_id) REFERENCES cash_sessions(id),
    CONSTRAINT fk_credit_payments_user FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE credit_payment_allocations (
    payment_id BIGINT UNSIGNED NOT NULL,
    sale_id BIGINT UNSIGNED NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    PRIMARY KEY (payment_id, sale_id),
    CONSTRAINT fk_credit_allocations_payment FOREIGN KEY (payment_id) REFERENCES credit_payments(id),
    CONSTRAINT fk_credit_allocations_sale FOREIGN KEY (sale_id) REFERENCES sales(id)
) ENGINE=InnoDB;

CREATE TABLE cash_movements (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    session_id BIGINT UNSIGNED NOT NULL,
    movement_type ENUM('in', 'out') NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    source_type VARCHAR(40) NOT NULL,
    source_id BIGINT UNSIGNED NULL,
    reason VARCHAR(500) NOT NULL,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cash_movements_session FOREIGN KEY (session_id) REFERENCES cash_sessions(id),
    CONSTRAINT fk_cash_movements_user FOREIGN KEY (created_by) REFERENCES users(id),
    INDEX idx_cash_movements_session (session_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE expenses (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reference VARCHAR(40) NOT NULL UNIQUE,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    category VARCHAR(100) NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    expense_date DATE NOT NULL,
    description VARCHAR(500) NOT NULL,
    payment_method ENUM('cash', 'mobile_money', 'card', 'bank_transfer') NOT NULL,
    external_reference VARCHAR(120) NULL,
    status ENUM('pending', 'approved', 'rejected', 'reversed') NOT NULL DEFAULT 'pending',
    recorded_by BIGINT UNSIGNED NOT NULL,
    approved_by BIGINT UNSIGNED NULL,
    approved_at DATETIME NULL,
    reversed_at DATETIME NULL,
    reversed_by BIGINT UNSIGNED NULL,
    reversal_reason VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_expenses_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id),
    CONSTRAINT fk_expenses_approved_by FOREIGN KEY (approved_by) REFERENCES users(id),
    CONSTRAINT fk_expenses_reversed_by FOREIGN KEY (reversed_by) REFERENCES users(id),
    INDEX idx_expenses_date_status (expense_date, status)
) ENGINE=InnoDB;

CREATE TABLE stock_counts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reference VARCHAR(40) NOT NULL UNIQUE,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    reason VARCHAR(500) NOT NULL,
    created_by BIGINT UNSIGNED NOT NULL,
    reviewed_by BIGINT UNSIGNED NULL,
    reviewed_at DATETIME NULL,
    review_note VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_stock_counts_created_by FOREIGN KEY (created_by) REFERENCES users(id),
    CONSTRAINT fk_stock_counts_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users(id),
    INDEX idx_stock_counts_status_date (status, created_at)
) ENGINE=InnoDB;

CREATE TABLE stock_count_lines (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    count_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    system_quantity DECIMAL(14,3) NOT NULL,
    counted_quantity DECIMAL(14,3) NOT NULL,
    variance DECIMAL(14,3) NOT NULL,
    CONSTRAINT fk_stock_count_lines_count FOREIGN KEY (count_id) REFERENCES stock_counts(id),
    CONSTRAINT fk_stock_count_lines_product FOREIGN KEY (product_id) REFERENCES products(id),
    UNIQUE KEY uq_stock_count_product (count_id, product_id)
) ENGINE=InnoDB;

CREATE TABLE audit_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(80) NOT NULL,
    entity_id BIGINT UNSIGNED NULL,
    reference VARCHAR(80) NULL,
    reason VARCHAR(500) NULL,
    changes_json JSON NULL,
    request_id CHAR(32) NOT NULL,
    ip_address VARCHAR(45) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_events_user FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_audit_events_date (created_at),
    INDEX idx_audit_events_actor (user_id, created_at),
    INDEX idx_audit_events_entity (entity_type, entity_id, created_at),
    INDEX idx_audit_events_reference (reference)
) ENGINE=InnoDB;

CREATE TABLE reversals (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    source_type VARCHAR(40) NOT NULL,
    source_id BIGINT UNSIGNED NOT NULL,
    reference VARCHAR(40) NOT NULL UNIQUE,
    reason VARCHAR(500) NOT NULL,
    reversed_by BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_reversal_source (source_type, source_id),
    CONSTRAINT fk_reversals_user FOREIGN KEY (reversed_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE system_settings (
    setting_key VARCHAR(80) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    updated_by BIGINT UNSIGNED NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_settings_user FOREIGN KEY (updated_by) REFERENCES users(id)
) ENGINE=InnoDB;

INSERT INTO system_settings (setting_key, setting_value) VALUES
    ('currency_code', 'UGX'),
    ('tax_rate_percent', '0'),
    ('costing_method', 'moving_weighted_average');
