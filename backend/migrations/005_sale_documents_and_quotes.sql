ALTER TABLE customers
    ADD COLUMN customer_type ENUM('individual', 'organization') NOT NULL DEFAULT 'individual' AFTER name,
    ADD COLUMN organization_name VARCHAR(180) NULL AFTER customer_type,
    ADD COLUMN contact_name VARCHAR(160) NULL AFTER organization_name,
    ADD COLUMN billing_address VARCHAR(255) NULL AFTER email;

ALTER TABLE sales
    ADD COLUMN document_type ENUM('receipt', 'invoice') NOT NULL DEFAULT 'receipt' AFTER customer_id,
    ADD COLUMN invoice_reference VARCHAR(40) NULL UNIQUE AFTER document_type,
    ADD COLUMN billing_name VARCHAR(180) NULL AFTER invoice_reference,
    ADD COLUMN billing_organization VARCHAR(180) NULL AFTER billing_name,
    ADD COLUMN billing_contact_name VARCHAR(160) NULL AFTER billing_organization,
    ADD COLUMN billing_address VARCHAR(255) NULL AFTER billing_contact_name,
    ADD COLUMN billing_phone VARCHAR(50) NULL AFTER billing_address,
    ADD COLUMN billing_email VARCHAR(190) NULL AFTER billing_phone;

CREATE TABLE sales_quotes (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reference VARCHAR(40) NOT NULL UNIQUE,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    customer_id BIGINT UNSIGNED NOT NULL,
    customer_name VARCHAR(180) NOT NULL,
    customer_type ENUM('individual', 'organization') NOT NULL,
    organization_name VARCHAR(180) NULL,
    contact_name VARCHAR(160) NULL,
    phone VARCHAR(50) NULL,
    email VARCHAR(190) NULL,
    billing_address VARCHAR(255) NULL,
    subtotal DECIMAL(14,2) NOT NULL,
    discount DECIMAL(14,2) NOT NULL DEFAULT 0,
    tax_rate_percent DECIMAL(7,4) NOT NULL DEFAULT 0,
    tax DECIMAL(14,2) NOT NULL DEFAULT 0,
    total DECIMAL(14,2) NOT NULL,
    valid_until DATE NOT NULL,
    status ENUM('open', 'converted', 'cancelled') NOT NULL DEFAULT 'open',
    converted_sale_id BIGINT UNSIGNED NULL UNIQUE,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sales_quotes_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
    CONSTRAINT fk_sales_quotes_sale FOREIGN KEY (converted_sale_id) REFERENCES sales(id),
    CONSTRAINT fk_sales_quotes_user FOREIGN KEY (created_by) REFERENCES users(id),
    INDEX idx_sales_quotes_customer_date (customer_id, created_at),
    INDEX idx_sales_quotes_status_expiry (status, valid_until)
) ENGINE=InnoDB;

CREATE TABLE sales_quote_lines (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    quote_id BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    product_name VARCHAR(180) NOT NULL,
    product_code VARCHAR(80) NOT NULL,
    unit VARCHAR(40) NOT NULL,
    quantity DECIMAL(14,3) NOT NULL,
    unit_price DECIMAL(14,2) NOT NULL,
    line_total DECIMAL(14,2) NOT NULL,
    CONSTRAINT fk_sales_quote_lines_quote FOREIGN KEY (quote_id) REFERENCES sales_quotes(id),
    CONSTRAINT fk_sales_quote_lines_product FOREIGN KEY (product_id) REFERENCES products(id),
    INDEX idx_sales_quote_lines_product (product_id)
) ENGINE=InnoDB;
