<?php
declare(strict_types=1);

final class Api
{
    private PDO $db;
    private string $requestId;
    private string $method;
    private string $path;

    public function __construct()
    {
        $this->requestId = bin2hex(random_bytes(16));
        $GLOBALS['request_id'] = $this->requestId;
        $this->method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
        $this->path = rtrim((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), '/') ?: '/';
    }

    public function run(): never
    {
        try {
            $this->configureCors();
            if ($this->method === 'OPTIONS') {
                http_response_code(204);
                exit;
            }
            $this->db = Database::connection();
            $data = $this->dispatch();
            $this->send(['ok' => true, 'data' => $data, 'meta' => ['requestId' => $this->requestId]]);
        } catch (HttpException $exception) {
            $this->send([
                'ok' => false,
                'error' => [
                    'code' => $exception->errorCode,
                    'message' => $exception->getMessage(),
                    'details' => $exception->details,
                ],
                'meta' => ['requestId' => $this->requestId],
            ], $exception->status);
        } catch (Throwable $exception) {
            error_log(sprintf('[%s] %s: %s', $this->requestId, get_class($exception), $exception->getMessage()));
            $this->send([
                'ok' => false,
                'error' => [
                    'code' => 'internal_error',
                    'message' => 'The request could not be completed. Share the reference ID with an administrator.',
                    'details' => [],
                ],
                'meta' => ['requestId' => $this->requestId],
            ], 500);
        }
    }

    private function dispatch(): array
    {
        if ($this->path === '/api/v1/health' && $this->method === 'GET') {
            $this->db->query('SELECT 1');
            return ['status' => 'ok', 'apiVersion' => 'v1'];
        }
        if ($this->path === '/api/v1/auth/csrf' && $this->method === 'GET') {
            return ['csrfToken' => Auth::csrfToken()];
        }
        if ($this->path === '/api/v1/auth/login' && $this->method === 'POST') {
            return Auth::login($this->db, $this->body());
        }
        if ($this->path === '/api/v1/auth/logout' && $this->method === 'POST') {
            $user = Auth::user($this->db);
            Auth::verifyCsrf();
            Auth::logout($this->db, $user);
            return ['message' => 'You have been signed out.'];
        }
        if ($this->path === '/api/v1/auth/me' && $this->method === 'GET') {
            return $this->publicUser(Auth::user($this->db));
        }
        if ($this->path === '/api/v1/auth/change-password' && $this->method === 'POST') {
            return $this->changePassword();
        }
        if ($this->path === '/api/v1/auth/password-reset/request' && $this->method === 'POST') {
            return $this->requestPasswordReset();
        }
        if ($this->path === '/api/v1/auth/password-reset/confirm' && $this->method === 'POST') {
            return $this->confirmPasswordReset();
        }
        if ($this->path === '/api/v1/dashboard' && $this->method === 'GET') {
            return $this->dashboard();
        }
        if ($this->path === '/api/v1/users' && $this->method === 'GET') {
            return $this->listUsers();
        }
        if ($this->path === '/api/v1/users' && $this->method === 'POST') {
            return $this->createUser();
        }
        if (preg_match('#^/api/v1/users/(\d+)$#', $this->path, $matches) === 1 && $this->method === 'PATCH') {
            return $this->updateUser((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/users/(\d+)/password$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->resetUserPassword((int) $matches[1]);
        }
        if ($this->path === '/api/v1/roles' && $this->method === 'GET') {
            return $this->listRoles();
        }
        if ($this->path === '/api/v1/roles' && $this->method === 'POST') {
            return $this->createRole();
        }
        if ($this->path === '/api/v1/permissions' && $this->method === 'GET') {
            return $this->listPermissions();
        }
        if (preg_match('#^/api/v1/roles/(\d+)/permissions$#', $this->path, $matches) === 1 && $this->method === 'PATCH') {
            return $this->updateRolePermissions((int) $matches[1]);
        }
        if ($this->path === '/api/v1/settings' && $this->method === 'GET') {
            return $this->getSettings();
        }
        if ($this->path === '/api/v1/settings' && $this->method === 'PATCH') {
            return $this->updateSettings();
        }
        if ($this->path === '/api/v1/products' && $this->method === 'GET') {
            return $this->listProducts();
        }
        if ($this->path === '/api/v1/products' && $this->method === 'POST') {
            return $this->createProduct();
        }
        if (preg_match('#^/api/v1/products/(\d+)$#', $this->path, $matches) === 1 && $this->method === 'PATCH') {
            return $this->updateProduct((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/products/(\d+)/archive$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->archiveProduct((int) $matches[1]);
        }
        if ($this->path === '/api/v1/categories' && $this->method === 'GET') {
            return $this->listCategories();
        }
        if ($this->path === '/api/v1/categories' && $this->method === 'POST') {
            return $this->createCategory();
        }
        if ($this->path === '/api/v1/suppliers' && $this->method === 'GET') {
            return $this->listSuppliers();
        }
        if ($this->path === '/api/v1/suppliers' && $this->method === 'POST') {
            return $this->createSupplier();
        }
        if (preg_match('#^/api/v1/suppliers/(\d+)$#', $this->path, $matches) === 1 && $this->method === 'PATCH') {
            return $this->updateSupplier((int) $matches[1]);
        }
        if ($this->path === '/api/v1/receipts' && $this->method === 'GET') {
            return $this->listReceipts();
        }
        if ($this->path === '/api/v1/receipts' && $this->method === 'POST') {
            return $this->createReceipt();
        }
        if (preg_match('#^/api/v1/receipts/(\d+)/reverse$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->reverseReceipt((int) $matches[1]);
        }
        if ($this->path === '/api/v1/sales' && $this->method === 'GET') {
            return $this->listSales();
        }
        if ($this->path === '/api/v1/sales' && $this->method === 'POST') {
            return $this->createSale();
        }
        if ($this->path === '/api/v1/sales/quote' && $this->method === 'POST') {
            return $this->quoteSale();
        }
        if (preg_match('#^/api/v1/sales/(\d+)$#', $this->path, $matches) === 1 && $this->method === 'GET') {
            return $this->getSale((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/sales/(\d+)/reverse$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->reverseSale((int) $matches[1]);
        }
        if ($this->path === '/api/v1/quotes' && $this->method === 'GET') {
            return $this->listQuotes();
        }
        if ($this->path === '/api/v1/quotes' && $this->method === 'POST') {
            return $this->createQuote();
        }
        if (preg_match('#^/api/v1/quotes/(\d+)$#', $this->path, $matches) === 1 && $this->method === 'GET') {
            return $this->getQuote((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/quotes/(\d+)/convert$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->convertQuote((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/quotes/(\d+)/cancel$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->cancelQuote((int) $matches[1]);
        }
        if ($this->path === '/api/v1/cash/sessions' && $this->method === 'GET') {
            return $this->listCashSessions();
        }
        if (preg_match('#^/api/v1/cash/sessions/(\d+)$#', $this->path, $matches) === 1 && $this->method === 'GET') {
            return $this->cashSessionDetail((int) $matches[1]);
        }
        if ($this->path === '/api/v1/cash/sessions/open' && $this->method === 'POST') {
            return $this->openCashSession();
        }
        if (preg_match('#^/api/v1/cash/sessions/(\d+)/close$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->closeCashSession((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/cash/sessions/(\d+)/review$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->reviewCashSession((int) $matches[1]);
        }
        if ($this->path === '/api/v1/cash/movements' && $this->method === 'POST') {
            return $this->createCashMovement();
        }
        if ($this->path === '/api/v1/customers' && $this->method === 'GET') {
            return $this->listCustomers();
        }
        if ($this->path === '/api/v1/customers' && $this->method === 'POST') {
            return $this->createCustomer();
        }
        if (preg_match('#^/api/v1/customers/(\d+)$#', $this->path, $matches) === 1 && $this->method === 'PATCH') {
            return $this->updateCustomer((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/customers/(\d+)/credit-payments$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->createCreditPayment((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/customers/(\d+)/statement$#', $this->path, $matches) === 1 && $this->method === 'GET') {
            return $this->customerStatement((int) $matches[1]);
        }
        if ($this->path === '/api/v1/expenses' && $this->method === 'GET') {
            return $this->listExpenses();
        }
        if ($this->path === '/api/v1/expenses' && $this->method === 'POST') {
            return $this->createExpense();
        }
        if (preg_match('#^/api/v1/expenses/(\d+)/review$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->reviewExpense((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/expenses/(\d+)/reverse$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->reverseExpense((int) $matches[1]);
        }
        if ($this->path === '/api/v1/stock-counts' && $this->method === 'GET') {
            return $this->listStockCounts();
        }
        if ($this->path === '/api/v1/stock-counts' && $this->method === 'POST') {
            return $this->createStockCount();
        }
        if (preg_match('#^/api/v1/stock-counts/(\d+)$#', $this->path, $matches) === 1 && $this->method === 'GET') {
            return $this->getStockCount((int) $matches[1]);
        }
        if (preg_match('#^/api/v1/stock-counts/(\d+)/review$#', $this->path, $matches) === 1 && $this->method === 'POST') {
            return $this->reviewStockCount((int) $matches[1]);
        }
        if ($this->path === '/api/v1/stock-adjustments' && $this->method === 'POST') {
            return $this->createStockAdjustment();
        }
        if ($this->path === '/api/v1/reports/sales' && $this->method === 'GET') {
            return $this->salesReport();
        }
        if ($this->path === '/api/v1/reports/stock' && $this->method === 'GET') {
            return $this->stockReport();
        }
        if ($this->path === '/api/v1/reports/stock-movements' && $this->method === 'GET') {
            return $this->stockMovementReport();
        }
        if ($this->path === '/api/v1/reports/finance' && $this->method === 'GET') {
            return $this->financeReport();
        }
        if ($this->path === '/api/v1/reports/credit' && $this->method === 'GET') {
            return $this->creditReport();
        }
        if ($this->path === '/api/v1/reports/export' && $this->method === 'GET') {
            return $this->exportReport();
        }
        if ($this->path === '/api/v1/audit' && $this->method === 'GET') {
            return $this->auditHistory();
        }
        if ($this->path === '/api/v1/trace' && $this->method === 'GET') {
            return $this->traceTransaction();
        }

        throw new HttpException(404, 'not_found', 'The requested API resource was not found.');
    }

    private function dashboard(): array
    {
        $user = Auth::user($this->db);
        $today = $this->db->query(
            "SELECT COUNT(*) AS sale_count, COALESCE(SUM(total), 0) AS sales_total
             FROM sales WHERE status = 'posted' AND DATE(created_at) = UTC_DATE()"
        )->fetch();
        $lowStock = $this->db->query(
            'SELECT COUNT(*) FROM products p
             LEFT JOIN stock_balances b ON b.product_id = p.id
             WHERE p.is_active = 1 AND p.archived_at IS NULL
               AND COALESCE(b.quantity, 0) <= p.reorder_level'
        )->fetchColumn();
        $open = $this->db->prepare(
            "SELECT id, reference, opening_float, opened_at
             FROM cash_sessions WHERE user_id = :user_id AND status = 'open' LIMIT 1"
        );
        $open->execute(['user_id' => $user['id']]);
        return [
            'currency' => $this->setting('currency_code', 'UGX'),
            'todaySalesCount' => (int) $today['sale_count'],
            'todaySalesTotal' => $today['sales_total'],
            'lowStockProducts' => (int) $lowStock,
            'openCashSession' => $open->fetch() ?: null,
        ];
    }

    private function exportReport(): array
    {
        Auth::requirePermission($this->db, 'reports.export');
        $report = (string) ($_GET['report'] ?? '');
        $dataset = (string) ($_GET['dataset'] ?? '');
        $headers = [];
        $rows = [];
        $from = null;
        $to = null;
        switch ($report) {
            case 'sales':
                $data = $this->salesReport();
                $from = $data['from'];
                $to = $data['to'];
                $selectedDataset = $dataset !== '' ? $dataset : 'products';
                $allowed = [
                    'products' => ['Product code', 'Product', 'Unit', 'Quantity sold', 'Gross sales (UGX)'],
                    'cashiers' => ['Cashier', 'Sales count', 'Sales total (UGX)'],
                    'payments' => ['Payment method', 'Amount (UGX)'],
                ];
                if (!isset($allowed[$selectedDataset])) {
                    throw new HttpException(422, 'validation_failed', 'Choose a supported sales export.');
                }
                $headers = $allowed[$selectedDataset];
                $rows = match ($selectedDataset) {
                    'cashiers' => array_map(
                        static fn(array $item): array => [$item['full_name'], $item['sale_count'], $item['total_sales']],
                        $data['byCashier']
                    ),
                    'payments' => array_map(
                        static fn(array $item): array => [$item['method'], $item['amount']],
                        $data['byPaymentMethod']
                    ),
                    default => array_map(
                        static fn(array $item): array => [$item['product_code'], $item['product_name'], $item['unit'], $item['quantity_sold'], $item['gross_sales']],
                        $data['byProduct']
                    ),
                };
                break;
            case 'stock':
                Auth::requirePermission($this->db, 'reports.stock');
                $data = $this->stockReport();
                $headers = ['Product code', 'Product', 'Unit', 'On hand', 'Reorder level', 'Unit cost (UGX)', 'Selling price (UGX)', 'Stock value (UGX)', 'Low stock'];
                $rows = array_map(
                    static fn(array $item): array => [
                        $item['code'], $item['name'], $item['unit'], $item['quantity_on_hand'],
                        $item['reorder_level'], $item['average_cost'], $item['selling_price'],
                        $item['stock_value'], (bool) $item['is_low_stock'] ? 'Yes' : 'No',
                    ],
                    $data['items']
                );
                break;
            case 'stock-movements':
                Auth::requirePermission($this->db, 'reports.stock_movements');
                $data = $this->stockMovementReport();
                $from = $data['from'];
                $to = $data['to'];
                $headers = ['Date', 'Product code', 'Product', 'Unit', 'Quantity change', 'Movement type', 'Reference type', 'Reference ID', 'Unit cost (UGX)', 'Reason', 'Actor'];
                $rows = array_map(
                    static fn(array $item): array => [
                        $item['created_at'], $item['code'], $item['product'], $item['unit'],
                        $item['quantity_delta'], $item['movement_type'], $item['reference_type'],
                        $item['reference_id'], $item['unit_cost'], $item['reason'], $item['actor'],
                    ],
                    $data['items']
                );
                break;
            case 'credit':
                Auth::requirePermission($this->db, 'reports.credit');
                $data = $this->creditReport();
                $headers = ['Customer', 'Phone', 'Credit limit (UGX)', 'Outstanding (UGX)', 'Available (UGX)', 'Latest activity'];
                $rows = array_map(
                    static fn(array $item): array => [
                        $item['name'], $item['phone'], $item['credit_limit'],
                        $item['outstanding_balance'], $item['available_credit'], $item['latest_activity'],
                    ],
                    $data['items']
                );
                break;
            case 'finance':
                Auth::requirePermission($this->db, 'reports.finance');
                $data = $this->financeReport();
                $from = $data['from'];
                $to = $data['to'];
                if ($dataset === 'cash') {
                    $headers = ['Session count', 'Variance total (UGX)', 'Awaiting review'];
                    $rows = [[
                        $data['cashSessions']['session_count'],
                        $data['cashSessions']['total_variance'],
                        $data['cashSessions']['pending_review_count'],
                    ]];
                } else {
                    $headers = ['Expense category', 'Expense count', 'Approved total (UGX)'];
                    $rows = array_map(
                        static fn(array $item): array => [$item['category'], $item['expense_count'], $item['total']],
                        $data['expensesByCategory']
                    );
                }
                break;
            default:
                throw new HttpException(422, 'validation_failed', 'Choose a supported report to export.');
        }

        $csvLines = [implode(',', array_map(fn(string $header): string => $this->csvCell($header), $headers))];
        foreach ($rows as $row) {
            $csvLines[] = implode(',', array_map(fn(mixed $value): string => $this->csvCell($value), $row));
        }
        $range = $from !== null && $to !== null ? '-' . $from . '-to-' . $to : '';
        return [
            'filename' => 'hospital-shop-' . $report . $range . '.csv',
            'csv' => "\xEF\xBB\xBF" . implode("\r\n", $csvLines) . "\r\n",
            'rowCount' => count($rows),
        ];
    }

    private function csvCell(mixed $value): string
    {
        $text = $value === null ? '' : (is_bool($value) ? ($value ? 'Yes' : 'No') : (string) $value);
        if (!is_numeric($text) && preg_match('/^[\s]*[=+\-@]/u', $text) === 1) {
            $text = "'" . $text;
        }
        return '"' . str_replace('"', '""', $text) . '"';
    }

    private function listUsers(): array
    {
        Auth::requirePermission($this->db, 'users.read');
        $rows = $this->db->query(
            'SELECT u.id, u.full_name, u.email, u.is_active, r.id AS role_id, r.name AS role, u.created_at
             FROM users u JOIN roles r ON r.id = u.role_id ORDER BY u.full_name, u.id'
        )->fetchAll();
        return ['items' => $rows];
    }

    private function createUser(): array
    {
        $actor = Auth::requirePermission($this->db, 'users.create');
        Auth::verifyCsrf();
        $body = $this->body();
        $name = $this->requiredText($body, 'fullName', 'Full name', 160);
        $email = strtolower($this->requiredText($body, 'email', 'Email', 190));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new HttpException(422, 'validation_failed', 'Enter a valid email address.', ['email' => 'Invalid email address.']);
        }
        $roleId = $this->positiveInteger($body['roleId'] ?? null, 'roleId');
        $password = $body['password'] ?? null;
        if (!is_string($password) || strlen($password) < 12) {
            throw new HttpException(422, 'validation_failed', 'The initial password must contain at least 12 characters.', ['password' => 'Use at least 12 characters.']);
        }
        $this->assertRoleExists($roleId);
        $statement = $this->db->prepare(
            'INSERT INTO users (full_name, email, password_hash, role_id)
             VALUES (:full_name, :email, :password_hash, :role_id)'
        );
        try {
            $statement->execute([
                'full_name' => $name,
                'email' => $email,
                'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                'role_id' => $roleId,
            ]);
        } catch (PDOException $exception) {
            if ($exception->getCode() === '23000') {
                throw new HttpException(409, 'email_exists', 'A user with this email address already exists.');
            }
            throw $exception;
        }
        $id = (int) $this->db->lastInsertId();
        Audit::record($this->db, $this->requestId, $actor['id'], 'users.create', 'user', $id, null, null, ['roleId' => $roleId]);
        return ['user' => $this->userById($id), 'message' => 'User created. Share the initial password securely.'];
    }

    private function updateUser(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'users.update');
        Auth::verifyCsrf();
        $target = $this->userById($id);
        $body = $this->body();
        $name = isset($body['fullName']) ? trim((string) $body['fullName']) : $target['full_name'];
        $email = isset($body['email']) ? strtolower(trim((string) $body['email'])) : $target['email'];
        $roleId = isset($body['roleId']) ? $this->positiveInteger($body['roleId'], 'roleId') : (int) $target['role_id'];
        $active = isset($body['isActive']) ? filter_var($body['isActive'], FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE) : (bool) $target['is_active'];
        if ($name === '' || strlen($name) > 160 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190 || $active === null) {
            throw new HttpException(422, 'validation_failed', 'Check the user name, email, and active status.');
        }
        $this->assertRoleExists($roleId);
        $this->db->beginTransaction();
        try {
            if ($target['role'] === 'administrator' && (!$active || $roleId !== (int) $target['role_id'])) {
                $this->assertAnotherAdministrator($id);
            }
            $statement = $this->db->prepare(
                'UPDATE users SET full_name = :full_name, email = :email, role_id = :role_id, is_active = :is_active
                 WHERE id = :id'
            );
            $statement->execute([
                'full_name' => $name,
                'email' => $email,
                'role_id' => $roleId,
                'is_active' => (int) $active,
                'id' => $id,
            ]);
            if (!$active || $roleId !== (int) $target['role_id']) {
                $this->db->prepare(
                    'UPDATE auth_tokens SET revoked_at = UTC_TIMESTAMP()
                     WHERE user_id = :id AND revoked_at IS NULL'
                )->execute(['id' => $id]);
            }
            Audit::record(
                $this->db,
                $this->requestId,
                $actor['id'],
                'users.update',
                'user',
                $id,
                null,
                null,
                ['roleId' => $roleId, 'isActive' => $active]
            );
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['user' => $this->userById($id)];
    }

    private function resetUserPassword(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'users.update');
        Auth::verifyCsrf();
        $target = $this->userById($id);
        $temporaryPassword = bin2hex(random_bytes(18));
        $this->db->beginTransaction();
        try {
            $this->db->prepare(
                'UPDATE users SET password_hash = :password_hash,
                    password_changed_at = UTC_TIMESTAMP() WHERE id = :id'
            )->execute([
                'password_hash' => password_hash($temporaryPassword, PASSWORD_DEFAULT),
                'id' => $id,
            ]);
            $this->db->prepare(
                'UPDATE auth_tokens SET revoked_at = UTC_TIMESTAMP()
                 WHERE user_id = :id AND revoked_at IS NULL'
            )->execute(['id' => $id]);
            Audit::record(
                $this->db,
                $this->requestId,
                $actor['id'],
                'users.password_reset',
                'user',
                $id,
                null,
                'Administrator-issued temporary password'
            );
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return [
            'message' => 'Password reset. Deliver the temporary password to the user through an approved private channel.',
            'temporaryPassword' => $temporaryPassword,
            'user' => ['id' => (int) $target['id'], 'fullName' => $target['full_name']],
        ];
    }

    private function listRoles(): array
    {
        Auth::requirePermission($this->db, 'users.read');
        $rows = $this->db->query(
            'SELECT id, name, description FROM roles ORDER BY name, id'
        )->fetchAll();
        $permissionQuery = $this->db->prepare(
            'SELECT permission_key FROM role_permissions WHERE role_id = :role_id ORDER BY permission_key'
        );
        foreach ($rows as &$row) {
            $permissionQuery->execute(['role_id' => $row['id']]);
            $row['permissions'] = array_column($permissionQuery->fetchAll(), 'permission_key');
            $row['id'] = (int) $row['id'];
        }
        unset($row);
        return ['items' => $rows];
    }

    private function createRole(): array
    {
        $actor = Auth::requirePermission($this->db, 'roles.manage');
        Auth::verifyCsrf();
        $body = $this->body();
        $name = strtolower($this->requiredText($body, 'name', 'Role name', 40));
        if (preg_match('/^[a-z][a-z0-9_]{1,39}$/', $name) !== 1) {
            throw new HttpException(422, 'validation_failed', 'Role names must use lowercase letters, digits and underscores.');
        }
        $description = $this->requiredText($body, 'description', 'Role description', 255);
        $keys = $body['permissions'] ?? [];
        if (!is_array($keys) || count($keys) > 200) {
            throw new HttpException(422, 'validation_failed', 'Provide a valid list of role permissions.');
        }
        $keys = array_values(array_unique(array_filter(
            $keys,
            static fn(mixed $key): bool => is_string($key) && preg_match('/^[a-z][a-z0-9_.-]{1,79}$/', $key) === 1
        )));
        if (count($keys) !== count($body['permissions'])) {
            throw new HttpException(422, 'validation_failed', 'One or more permission keys are invalid.');
        }
        $this->db->beginTransaction();
        try {
            $this->db->prepare('INSERT INTO roles (name, description) VALUES (:name, :description)')
                ->execute(['name' => $name, 'description' => $description]);
            $roleId = (int) $this->db->lastInsertId();
            if ($keys !== []) {
                $placeholders = implode(',', array_fill(0, count($keys), '?'));
                $known = $this->db->prepare(
                    'SELECT permission_key FROM permissions WHERE permission_key IN (' . $placeholders . ')'
                );
                $known->execute($keys);
                if (count($known->fetchAll()) !== count($keys)) {
                    throw new HttpException(422, 'validation_failed', 'A permission key does not exist.');
                }
                $insert = $this->db->prepare(
                    'INSERT INTO role_permissions (role_id, permission_key) VALUES (:role_id, :permission_key)'
                );
                foreach ($keys as $key) {
                    $insert->execute(['role_id' => $roleId, 'permission_key' => $key]);
                }
            }
            $permissions = $keys;
            sort($permissions);
            Audit::record(
                $this->db,
                $this->requestId,
                $actor['id'],
                'roles.create',
                'role',
                $roleId,
                null,
                null,
                ['name' => $name, 'permissions' => $permissions]
            );
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($exception instanceof PDOException && $exception->getCode() === '23000') {
                throw new HttpException(409, 'role_exists', 'A role with this name already exists.');
            }
            throw $exception;
        }
        return ['role' => ['id' => $roleId, 'name' => $name, 'description' => $description, 'permissions' => $permissions]];
    }

    private function listPermissions(): array
    {
        Auth::requirePermission($this->db, 'roles.manage');
        $permissions = $this->db->query(
            'SELECT permission_key, description FROM permissions ORDER BY permission_key'
        )->fetchAll();
        return ['items' => $permissions];
    }

    private function updateRolePermissions(int $roleId): array
    {
        $actor = Auth::requirePermission($this->db, 'roles.manage');
        Auth::verifyCsrf();
        $body = $this->body();
        $keys = $body['permissions'] ?? null;
        if (!is_array($keys) || count($keys) > 200) {
            throw new HttpException(422, 'validation_failed', 'Provide a list of permission keys for this role.');
        }
        $keys = array_values(array_unique(array_filter(
            $keys,
            static fn(mixed $key): bool => is_string($key) && preg_match('/^[a-z][a-z0-9_.-]{1,79}$/', $key) === 1
        )));
        if (count($keys) !== count($body['permissions'])) {
            throw new HttpException(422, 'validation_failed', 'One or more permission keys are invalid.');
        }
        $roleQuery = $this->db->prepare('SELECT id, name FROM roles WHERE id = :id FOR UPDATE');
        $this->db->beginTransaction();
        try {
            $roleQuery->execute(['id' => $roleId]);
            $role = $roleQuery->fetch();
            if ($role === false) {
                throw new HttpException(404, 'role_not_found', 'The requested role was not found.');
            }
            if ($role['name'] === 'administrator' && !in_array('roles.manage', $keys, true)) {
                throw new HttpException(409, 'administrator_permission_required', 'The administrator role must retain permission administration.');
            }
            if ($role['name'] === 'administrator' && !in_array('users.create', $keys, true)) {
                throw new HttpException(409, 'administrator_permission_required', 'The administrator role must retain user administration.');
            }
            if ($role['name'] === 'administrator' && !in_array('users.update', $keys, true)) {
                throw new HttpException(409, 'administrator_permission_required', 'The administrator role must retain user administration.');
            }
            if ($role['name'] === 'administrator' && !in_array('users.create', $keys, true)) {
                throw new HttpException(409, 'administrator_permission_required', 'Administrators must retain the ability to create staff accounts.');
            }
            $activeAdmins = (int) $this->db->query(
                "SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id
                 WHERE u.is_active = 1 AND r.name = 'administrator'"
            )->fetchColumn();
            if ($role['name'] === 'administrator' && $activeAdmins > 0) {
                foreach (['roles.manage', 'users.create', 'users.update'] as $requiredPermission) {
                    if (!in_array($requiredPermission, $keys, true)) {
                        throw new HttpException(409, 'last_administrator', 'Active administrators cannot lose their essential administration permissions.');
                    }
                }
            }
            if ($keys !== []) {
                $placeholders = implode(',', array_fill(0, count($keys), '?'));
                $known = $this->db->prepare(
                    'SELECT permission_key FROM permissions WHERE permission_key IN (' . $placeholders . ')'
                );
                $known->execute($keys);
                if (count($known->fetchAll()) !== count($keys)) {
                    throw new HttpException(422, 'validation_failed', 'A permission key does not exist.');
                }
            }
            $oldQuery = $this->db->prepare(
                'SELECT permission_key FROM role_permissions WHERE role_id = :role_id ORDER BY permission_key'
            );
            $oldQuery->execute(['role_id' => $roleId]);
            $oldPermissions = array_column($oldQuery->fetchAll(), 'permission_key');
            $this->db->prepare('DELETE FROM role_permissions WHERE role_id = :role_id')
                ->execute(['role_id' => $roleId]);
            if ($keys !== []) {
                $insert = $this->db->prepare(
                    'INSERT INTO role_permissions (role_id, permission_key) VALUES (:role_id, :permission_key)'
                );
                foreach ($keys as $key) {
                    $insert->execute(['role_id' => $roleId, 'permission_key' => $key]);
                }
            }
            $newPermissions = $keys;
            sort($newPermissions);
            Audit::record(
                $this->db,
                $this->requestId,
                $actor['id'],
                'roles.permissions.update',
                'role',
                $roleId,
                null,
                null,
                ['previous' => $oldPermissions, 'current' => $newPermissions]
            );
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['roleId' => $roleId, 'permissions' => $newPermissions];
    }

    private function getSettings(): array
    {
        Auth::requirePermission($this->db, 'products.read');
        $rows = $this->db->query(
            'SELECT setting_key, setting_value, updated_at FROM system_settings ORDER BY setting_key'
        )->fetchAll();
        $settings = [];
        foreach ($rows as $row) {
            $settings[$row['setting_key']] = $row['setting_value'];
        }
        return ['settings' => $settings];
    }

    private function updateSettings(): array
    {
        $actor = Auth::requirePermission($this->db, 'roles.manage');
        Auth::verifyCsrf();
        $body = $this->body();
        $changes = [];
        if (array_key_exists('currencyCode', $body)) {
            $currency = strtoupper(trim((string) $body['currencyCode']));
            if (preg_match('/^[A-Z]{3}$/', $currency) !== 1) {
                throw new HttpException(422, 'validation_failed', 'Currency must be a three-letter ISO 4217 code.');
            }
            $changes['currency_code'] = $currency;
        }
        if (array_key_exists('taxRatePercent', $body)) {
            $tax = $body['taxRatePercent'];
            if (!is_scalar($tax) || !preg_match('/^\d{1,3}(?:\.\d{1,4})?$/', (string) $tax)
                || (float) $tax < 0 || (float) $tax > 100) {
                throw new HttpException(422, 'validation_failed', 'Tax rate must be a percentage from 0 to 100.');
            }
            $changes['tax_rate_percent'] = number_format((float) $tax, 4, '.', '');
        }
        if (array_key_exists('cashSessionReminderHours', $body)) {
            $hours = $body['cashSessionReminderHours'];
            if (!is_scalar($hours) || preg_match('/^(?:[1-9]|1\d|2[0-4])$/', (string) $hours) !== 1) {
                throw new HttpException(422, 'validation_failed', 'Cash session reminders must be set from 1 to 24 hours after opening.');
            }
            $changes['cash_session_reminder_hours'] = (string) (int) $hours;
        }
        if ($changes === []) {
            throw new HttpException(422, 'validation_failed', 'Provide a supported setting to update.');
        }
        $this->db->beginTransaction();
        try {
            $update = $this->db->prepare(
                'INSERT INTO system_settings (setting_key, setting_value, updated_by)
                 VALUES (:setting_key, :setting_value, :updated_by)
                 ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value),
                    updated_by = VALUES(updated_by), updated_at = UTC_TIMESTAMP()'
            );
            foreach ($changes as $key => $value) {
                $update->execute(['setting_key' => $key, 'setting_value' => $value, 'updated_by' => $actor['id']]);
            }
            Audit::record($this->db, $this->requestId, $actor['id'], 'settings.update', 'system_settings', null, null, null, $changes);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return $this->getSettings();
    }

    private function listProducts(): array
    {
        Auth::requirePermission($this->db, 'products.read');
        [$limit, $offset] = $this->page();
        $search = trim((string) ($_GET['search'] ?? ''));
        $query = $this->db->prepare(
            'SELECT p.id, p.code, p.barcode, p.name, p.category_id, c.name AS category, p.unit,
                    p.average_cost, p.selling_price, p.reorder_level, p.is_active,
                    COALESCE(b.quantity, 0) AS on_hand,
                    CASE WHEN COALESCE(b.quantity, 0) <= p.reorder_level THEN 1 ELSE 0 END AS is_low_stock
             FROM products p
             LEFT JOIN product_categories c ON c.id = p.category_id
             LEFT JOIN stock_balances b ON b.product_id = p.id
             WHERE p.archived_at IS NULL
               AND (:search = \'\' OR p.name LIKE :name_search OR p.code LIKE :code_search OR p.barcode LIKE :barcode_search)
             ORDER BY p.name, p.id LIMIT :limit OFFSET :offset'
        );
        $query->bindValue(':search', $search);
        $query->bindValue(':name_search', '%' . $search . '%');
        $query->bindValue(':code_search', '%' . $search . '%');
        $query->bindValue(':barcode_search', '%' . $search . '%');
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return ['items' => $query->fetchAll(), 'pagination' => ['limit' => $limit, 'offset' => $offset]];
    }

    private function generateProductCode(): string
    {
        do {
            $code = 'PRD-' . strtoupper(bin2hex(random_bytes(8)));
            $statement = $this->db->prepare('SELECT 1 FROM products WHERE code = :code LIMIT 1');
            $statement->execute(['code' => $code]);
        } while ($statement->fetchColumn() !== false);

        return $code;
    }

    private function createProduct(): array
    {
        $actor = Auth::requirePermission($this->db, 'products.create');
        Auth::verifyCsrf();
        $body = $this->body();
        $code = $this->generateProductCode();
        $barcode = isset($body['barcode']) && trim((string) $body['barcode']) !== '' ? trim((string) $body['barcode']) : null;
        $name = $this->requiredText($body, 'name', 'Product name', 180);
        $unit = $this->requiredText($body, 'unit', 'Unit', 40);
        $price = $this->moneyInput($body['sellingPrice'] ?? null, 'sellingPrice');
        $cost = isset($body['averageCost']) ? $this->moneyInput($body['averageCost'], 'averageCost') : 0;
        $reorder = $this->quantityInput($body['reorderLevel'] ?? '0', 'reorderLevel', true);
        $categoryId = isset($body['categoryId']) && $body['categoryId'] !== '' ? $this->positiveInteger($body['categoryId'], 'categoryId') : null;
        $this->assertCategoryExists($categoryId);
        $statement = $this->db->prepare(
            'INSERT INTO products (code, barcode, name, category_id, unit, average_cost, selling_price, reorder_level)
             VALUES (:code, :barcode, :name, :category_id, :unit, :average_cost, :selling_price, :reorder_level)'
        );
        try {
            $statement->execute([
                'code' => $code,
                'barcode' => $barcode,
                'name' => $name,
                'category_id' => $categoryId,
                'unit' => $unit,
                'average_cost' => $this->moneyString($cost),
                'selling_price' => $this->moneyString($price),
                'reorder_level' => $reorder,
            ]);
        } catch (PDOException $exception) {
            if ($exception->getCode() === '23000') {
                throw new HttpException(409, 'product_barcode_exists', 'This product barcode is already in use.');
            }
            throw $exception;
        }
        $id = (int) $this->db->lastInsertId();
        Audit::record($this->db, $this->requestId, $actor['id'], 'products.create', 'product', $id, $code);
        return ['product' => $this->productById($id)];
    }

    private function updateProduct(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'products.update');
        Auth::verifyCsrf();
        $current = $this->productById($id);
        $body = $this->body();
        if (array_key_exists('code', $body) && (string) $body['code'] !== (string) $current['code']) {
            throw new HttpException(422, 'product_code_immutable', 'Product codes are generated automatically and cannot be changed.');
        }
        if (array_key_exists('averageCost', $body)) {
            throw new HttpException(422, 'validation_failed', 'Average cost is calculated from goods receipts and cannot be edited directly.', ['averageCost' => 'Use goods receipts to update average cost.']);
        }
        $name = isset($body['name']) ? trim((string) $body['name']) : $current['name'];
        $code = (string) $current['code'];
        $unit = isset($body['unit']) ? trim((string) $body['unit']) : $current['unit'];
        $barcode = array_key_exists('barcode', $body) ? (trim((string) $body['barcode']) ?: null) : $current['barcode'];
        $categoryId = array_key_exists('categoryId', $body)
            ? ($body['categoryId'] === null || $body['categoryId'] === '' ? null : $this->positiveInteger($body['categoryId'], 'categoryId'))
            : ($current['category_id'] === null ? null : (int) $current['category_id']);
        $active = isset($body['isActive'])
            ? filter_var($body['isActive'], FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE)
            : (bool) $current['is_active'];
        if ($name === '' || $unit === '' || strlen($name) > 180 || strlen($unit) > 40 || $active === null) {
            throw new HttpException(422, 'validation_failed', 'Check the product name, unit, and active status.');
        }
        $this->assertCategoryExists($categoryId);
        $price = isset($body['sellingPrice']) ? $this->moneyInput($body['sellingPrice'], 'sellingPrice') : $this->moneyInput($current['selling_price'], 'sellingPrice');
        $reorder = isset($body['reorderLevel'])
            ? $this->quantityInput($body['reorderLevel'], 'reorderLevel', true)
            : (string) $current['reorder_level'];
        try {
            $this->db->prepare(
                'UPDATE products SET code = :code, barcode = :barcode, name = :name, category_id = :category_id,
                    unit = :unit, selling_price = :selling_price,
                    reorder_level = :reorder_level, is_active = :is_active WHERE id = :id'
            )->execute([
                'code' => $code,
                'barcode' => $barcode,
                'name' => $name,
                'category_id' => $categoryId,
                'unit' => $unit,
                'selling_price' => $this->moneyString($price),
                'reorder_level' => $reorder,
                'is_active' => (int) $active,
                'id' => $id,
            ]);
        } catch (PDOException $exception) {
            if ($exception->getCode() === '23000') {
                throw new HttpException(409, 'product_code_exists', 'This product code or barcode is already in use.');
            }
            throw $exception;
        }
        $changes = [];
        foreach ([
            'code' => [(string) $current['code'], $code],
            'barcode' => [$current['barcode'], $barcode],
            'name' => [(string) $current['name'], $name],
            'categoryId' => [$current['category_id'] === null ? null : (int) $current['category_id'], $categoryId],
            'unit' => [(string) $current['unit'], $unit],
            'sellingPrice' => [(string) $current['selling_price'], $this->moneyString($price)],
            'reorderLevel' => [(string) $current['reorder_level'], $reorder],
            'isActive' => [(bool) $current['is_active'], $active],
        ] as $field => [$before, $after]) {
            if ($before !== $after) {
                $changes[$field] = ['from' => $before, 'to' => $after];
            }
        }
        Audit::record($this->db, $this->requestId, $actor['id'], 'products.update', 'product', $id, $code, null, $changes);
        return ['product' => $this->productById($id)];
    }

    private function archiveProduct(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'products.archive');
        Auth::verifyCsrf();
        $product = $this->productById($id);
        $this->db->prepare(
            'UPDATE products SET archived_at = UTC_TIMESTAMP(), is_active = 0 WHERE id = :id'
        )->execute(['id' => $id]);
        Audit::record($this->db, $this->requestId, $actor['id'], 'products.archive', 'product', $id, $product['code']);
        return ['message' => 'Product archived. Its history has been retained.'];
    }

    private function listCategories(): array
    {
        Auth::requirePermission($this->db, 'products.read');
        return ['items' => $this->db->query('SELECT id, name FROM product_categories ORDER BY name')->fetchAll()];
    }

    private function createCategory(): array
    {
        $actor = Auth::requirePermission($this->db, 'products.create');
        Auth::verifyCsrf();
        $name = $this->requiredText($this->body(), 'name', 'Category name', 100);
        try {
            $statement = $this->db->prepare('INSERT INTO product_categories (name) VALUES (:name)');
            $statement->execute(['name' => $name]);
        } catch (PDOException $exception) {
            if ($exception->getCode() === '23000') {
                throw new HttpException(409, 'category_exists', 'A category with this name already exists.');
            }
            throw $exception;
        }
        $id = (int) $this->db->lastInsertId();
        Audit::record($this->db, $this->requestId, $actor['id'], 'categories.create', 'category', $id);
        return ['id' => $id, 'name' => $name];
    }

    private function listSuppliers(): array
    {
        Auth::requirePermission($this->db, 'suppliers.read');
        [$limit, $offset] = $this->page();
        $query = $this->db->prepare(
            'SELECT id, name, contact_name, phone, email, address, is_active, created_at
             FROM suppliers ORDER BY name, id LIMIT :limit OFFSET :offset'
        );
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return ['items' => $query->fetchAll()];
    }

    private function createSupplier(): array
    {
        $actor = Auth::requirePermission($this->db, 'suppliers.create');
        Auth::verifyCsrf();
        $body = $this->body();
        $name = $this->requiredText($body, 'name', 'Supplier name', 180);
        $contact = $this->optionalText($body, 'contactName', 160);
        $phone = $this->optionalText($body, 'phone', 50);
        $email = $this->optionalText($body, 'email', 190);
        if ($email !== null && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new HttpException(422, 'validation_failed', 'Enter a valid supplier email address.');
        }
        $address = $this->optionalText($body, 'address', 255);
        $statement = $this->db->prepare(
            'INSERT INTO suppliers (name, contact_name, phone, email, address)
             VALUES (:name, :contact_name, :phone, :email, :address)'
        );
        $statement->execute([
            'name' => $name,
            'contact_name' => $contact,
            'phone' => $phone,
            'email' => $email,
            'address' => $address,
        ]);
        $id = (int) $this->db->lastInsertId();
        Audit::record($this->db, $this->requestId, $actor['id'], 'suppliers.create', 'supplier', $id);
        return ['supplier' => $this->supplierById($id)];
    }

    private function updateSupplier(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'suppliers.update');
        Auth::verifyCsrf();
        $current = $this->supplierById($id);
        $body = $this->body();
        $name = isset($body['name']) ? trim((string) $body['name']) : $current['name'];
        $active = isset($body['isActive'])
            ? filter_var($body['isActive'], FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE)
            : (bool) $current['is_active'];
        if ($name === '' || strlen($name) > 180 || $active === null) {
            throw new HttpException(422, 'validation_failed', 'Check the supplier name and active status.');
        }
        $this->db->prepare(
            'UPDATE suppliers SET name = :name,
                contact_name = :contact_name, phone = :phone, email = :email,
                address = :address, is_active = :is_active WHERE id = :id'
        )->execute([
            'name' => $name,
            'contact_name' => array_key_exists('contactName', $body) ? $this->optionalText($body, 'contactName', 160) : $current['contact_name'],
            'phone' => array_key_exists('phone', $body) ? $this->optionalText($body, 'phone', 50) : $current['phone'],
            'email' => array_key_exists('email', $body) ? $this->optionalText($body, 'email', 190) : $current['email'],
            'address' => array_key_exists('address', $body) ? $this->optionalText($body, 'address', 255) : $current['address'],
            'is_active' => (int) $active,
            'id' => $id,
        ]);
        Audit::record($this->db, $this->requestId, $actor['id'], 'suppliers.update', 'supplier', $id);
        return ['supplier' => $this->supplierById($id)];
    }

    private function createReceipt(): array
    {
        $actor = Auth::requirePermission($this->db, 'receipts.create');
        Auth::verifyCsrf();
        $body = $this->body();
        $key = $this->idempotencyKey($body);
        $existing = $this->db->prepare('SELECT id, reference FROM goods_receipts WHERE idempotency_key = :key');
        $existing->execute(['key' => $key]);
        if ($row = $existing->fetch()) {
            return ['receipt' => $this->receiptById((int) $row['id']), 'duplicate' => true];
        }

        $supplierId = $this->positiveInteger($body['supplierId'] ?? null, 'supplierId');
        $this->assertSupplierActive($supplierId);
        $invoice = $this->optionalText($body, 'invoiceReference', 100);
        $lines = $this->normalizeLines($body['items'] ?? null, 'unitCost');
        $reference = $this->reference('GR');
        $this->db->beginTransaction();
        try {
            $this->db->prepare(
                'INSERT INTO goods_receipts (reference, idempotency_key, supplier_id, invoice_reference, received_at, created_by)
                 VALUES (:reference, :idempotency_key, :supplier_id, :invoice_reference, UTC_TIMESTAMP(), :created_by)'
            )->execute([
                'reference' => $reference,
                'idempotency_key' => $key,
                'supplier_id' => $supplierId,
                'invoice_reference' => $invoice,
                'created_by' => $actor['id'],
            ]);
            $receiptId = (int) $this->db->lastInsertId();
            foreach ($lines as $line) {
                $product = $this->lockProduct((int) $line['productId']);
                $this->assertStockRow((int) $product['id']);
                $stock = $this->lockStock((int) $product['id']);
                $quantity = (float) $line['quantity'];
                $oldQuantity = (float) $stock['quantity'];
                $incomingCost = (int) $line['amountMinor'];
                $oldCost = $this->moneyInput($product['average_cost'], 'averageCost');
                $newQuantity = $oldQuantity + $quantity;
                $weightedCost = $newQuantity > 0
                    ? (int) round((($oldQuantity * $oldCost) + ($quantity * $incomingCost)) / $newQuantity)
                    : $incomingCost;
                $this->db->prepare(
                    'INSERT INTO goods_receipt_lines
                        (receipt_id, product_id, quantity, unit_cost, previous_average_cost)
                     VALUES (:receipt_id, :product_id, :quantity, :unit_cost, :previous_average_cost)'
                )->execute([
                    'receipt_id' => $receiptId,
                    'product_id' => $product['id'],
                    'quantity' => $line['quantity'],
                    'unit_cost' => $this->moneyString($incomingCost),
                    'previous_average_cost' => $this->moneyString($oldCost),
                ]);
                $this->db->prepare(
                    'UPDATE products SET average_cost = :average_cost WHERE id = :id'
                )->execute(['average_cost' => $this->moneyString($weightedCost), 'id' => $product['id']]);
                $this->db->prepare('UPDATE stock_balances SET quantity = quantity + :quantity WHERE product_id = :id')
                    ->execute(['quantity' => $line['quantity'], 'id' => $product['id']]);
                $this->addStockMovement(
                    (int) $product['id'],
                    (float) $line['quantity'],
                    'receipt',
                    'goods_receipt',
                    $receiptId,
                    (int) $actor['id'],
                    'Goods received'
                );
            }
            Audit::record($this->db, $this->requestId, $actor['id'], 'receipts.create', 'goods_receipt', $receiptId, $reference);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($exception instanceof PDOException && $exception->getCode() === '23000') {
                $existing->execute(['key' => $key]);
                if ($row = $existing->fetch()) {
                    return ['receipt' => $this->receiptById((int) $row['id']), 'duplicate' => true];
                }
            }
            throw $exception;
        }
        return ['receipt' => $this->receiptById($receiptId), 'duplicate' => false];
    }

    private function listReceipts(): array
    {
        Auth::requirePermission($this->db, 'receipts.read');
        [$limit, $offset] = $this->page();
        $query = $this->db->prepare(
            'SELECT r.id, r.reference, r.invoice_reference, r.received_at, r.status, s.name AS supplier,
                    u.full_name AS received_by, COUNT(l.id) AS line_count
             FROM goods_receipts r JOIN suppliers s ON s.id = r.supplier_id
             JOIN users u ON u.id = r.created_by
             LEFT JOIN goods_receipt_lines l ON l.receipt_id = r.id
             GROUP BY r.id ORDER BY r.received_at DESC, r.id DESC LIMIT :limit OFFSET :offset'
        );
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return ['items' => $query->fetchAll(), 'pagination' => ['limit' => $limit, 'offset' => $offset]];
    }

    private function reverseReceipt(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'receipts.reverse');
        Auth::verifyCsrf();
        $reason = $this->requiredText($this->body(), 'reason', 'Reason', 500);
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare('SELECT * FROM goods_receipts WHERE id = :id FOR UPDATE');
            $query->execute(['id' => $id]);
            $receipt = $query->fetch();
            if (!$receipt || $receipt['status'] !== 'posted') {
                throw new HttpException(409, 'receipt_not_reversible', 'This receipt does not exist or has already been reversed.');
            }
            $lines = $this->db->prepare('SELECT * FROM goods_receipt_lines WHERE receipt_id = :id ORDER BY product_id FOR UPDATE');
            $lines->execute(['id' => $id]);
            foreach ($lines->fetchAll() as $line) {
                $product = $this->lockProduct((int) $line['product_id']);
                $this->assertStockRow((int) $product['id']);
                $stock = $this->lockStock((int) $product['id']);
                if ((float) $stock['quantity'] < (float) $line['quantity']) {
                    throw new HttpException(409, 'insufficient_stock_to_reverse', 'Some received stock has already been sold or otherwise used. Reconcile inventory before reversing this receipt.');
                }
                $this->db->prepare('UPDATE stock_balances SET quantity = quantity - :quantity WHERE product_id = :id')
                    ->execute(['quantity' => $line['quantity'], 'id' => $product['id']]);
                $this->addStockMovement(
                    (int) $product['id'],
                    -(float) $line['quantity'],
                    'receipt_reversal',
                    'goods_receipt',
                    $id,
                    (int) $actor['id'],
                    $reason
                );
            }
            $this->db->prepare("UPDATE goods_receipts SET status = 'reversed' WHERE id = :id")->execute(['id' => $id]);
            $reversalReference = $this->reference('REV');
            $this->db->prepare(
                'INSERT INTO reversals (source_type, source_id, reference, reason, reversed_by)
                 VALUES (\'goods_receipt\', :source_id, :reference, :reason, :user_id)'
            )->execute(['source_id' => $id, 'reference' => $reversalReference, 'reason' => $reason, 'user_id' => $actor['id']]);
            Audit::record($this->db, $this->requestId, $actor['id'], 'receipts.reverse', 'goods_receipt', $id, $receipt['reference'], $reason);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['reference' => $receipt['reference'], 'reversalReference' => $reversalReference, 'status' => 'reversed'];
    }

    private function listSales(): array
    {
        Auth::requirePermission($this->db, 'sales.read');
        [$limit, $offset] = $this->page();
        $query = $this->db->prepare(
            'SELECT s.id, s.reference, s.document_type, s.invoice_reference, s.subtotal, s.discount, s.tax, s.total, s.status, s.created_at,
                    u.full_name AS cashier, COALESCE(s.billing_name, c.name) AS customer
             FROM sales s JOIN users u ON u.id = s.cashier_id
             LEFT JOIN customers c ON c.id = s.customer_id
             ORDER BY s.created_at DESC, s.id DESC LIMIT :limit OFFSET :offset'
        );
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return ['items' => $query->fetchAll(), 'pagination' => ['limit' => $limit, 'offset' => $offset]];
    }

    private function getSale(int $id): array
    {
        Auth::requirePermission($this->db, 'sales.read');
        return ['sale' => $this->saleById($id)];
    }

    private function quoteSale(): array
    {
        Auth::requirePermission($this->db, 'sales.create');
        return $this->calculateSaleQuote($this->body());
    }

    private function calculateSaleQuote(array $body, bool $checkStock = true, bool $lockProducts = false): array
    {
        $lines = $this->normalizeLines($body['items'] ?? null, null);
        $discount = isset($body['discount']) ? $this->moneyInput($body['discount'], 'discount') : 0;
        if ($discount > 0) {
            Auth::requirePermission($this->db, 'sales.discount');
        }
        $subtotal = 0;
        $quotedLines = [];
        foreach ($lines as $line) {
            $query = $this->db->prepare(
                'SELECT p.id, p.code, p.name, p.unit, p.selling_price, p.is_active, p.archived_at,
                        COALESCE(b.quantity, 0) AS on_hand
                 FROM products p LEFT JOIN stock_balances b ON b.product_id = p.id
                 WHERE p.id = :id LIMIT 1' . ($lockProducts ? ' FOR UPDATE' : '')
            );
            $query->execute(['id' => $line['productId']]);
            $product = $query->fetch();
            if ($product === false || !(bool) $product['is_active'] || $product['archived_at'] !== null) {
                throw new HttpException(409, 'product_unavailable', 'A selected product is inactive, archived, or no longer exists.');
            }
            if ($checkStock && $this->quantityMinor((string) $product['on_hand']) < $this->quantityMinor($line['quantity'])) {
                throw new HttpException(
                    409,
                    'insufficient_stock',
                    'There is not enough stock to complete this sale.',
                    ['productId' => (int) $product['id'], 'available' => $product['on_hand']]
                );
            }
            $unitPrice = $this->moneyInput($product['selling_price'], 'sellingPrice');
            $lineTotal = (int) round($this->quantityMinor($line['quantity']) * $unitPrice / 1000);
            $subtotal += $lineTotal;
            $quotedLines[] = [
                'productId' => (int) $product['id'],
                'code' => $product['code'],
                'name' => $product['name'],
                'unit' => $product['unit'],
                'quantity' => $line['quantity'],
                'unitPrice' => $this->moneyString($unitPrice),
                'lineTotal' => $this->moneyString($lineTotal),
                'available' => $product['on_hand'],
            ];
        }
        if ($discount > $subtotal) {
            throw new HttpException(422, 'validation_failed', 'The discount cannot exceed the subtotal.');
        }
        $taxPercent = (float) $this->setting('tax_rate_percent', '0');
        $tax = (int) round(($subtotal - $discount) * max(0, $taxPercent) / 100);
        return [
            'currency' => $this->setting('currency_code', 'UGX'),
            'items' => $quotedLines,
            'subtotal' => $this->moneyString($subtotal),
            'discount' => $this->moneyString($discount),
            'taxRatePercent' => number_format($taxPercent, 4, '.', ''),
            'tax' => $this->moneyString($tax),
            'total' => $this->moneyString($subtotal - $discount + $tax),
        ];
    }

    private function createSale(?array $requestBody = null): array
    {
        $actor = Auth::requirePermission($this->db, 'sales.create');
        Auth::verifyCsrf();
        $body = $requestBody ?? $this->body();
        $key = $this->idempotencyKey($body);
        $existing = $this->db->prepare('SELECT id FROM sales WHERE idempotency_key = :key');
        $existing->execute(['key' => $key]);
        if ($row = $existing->fetch()) {
            return ['sale' => $this->saleById((int) $row['id']), 'duplicate' => true];
        }

        $quoteId = isset($body['quoteId']) ? $this->positiveInteger($body['quoteId'], 'quoteId') : null;
        $conversionQuote = $quoteId === null ? null : $this->quoteDataById($quoteId);
        if ($conversionQuote !== null) {
            if ($conversionQuote['status'] !== 'open' || $conversionQuote['valid_until'] < gmdate('Y-m-d')) {
                throw new HttpException(409, 'quote_not_convertible', 'This quotation has expired or is no longer open.');
            }
            $lines = $this->normalizeLines(array_map(
                static fn(array $line): array => ['productId' => $line['productId'], 'quantity' => $line['quantity']],
                $conversionQuote['items']
            ), null);
        } else {
            $lines = $this->normalizeLines($body['items'] ?? null, null);
        }
        $payments = $this->normalizePayments($body['payments'] ?? null);
        $discount = $conversionQuote !== null
            ? $this->moneyInput($conversionQuote['discount'], 'discount')
            : (isset($body['discount']) ? $this->moneyInput($body['discount'], 'discount') : 0);
        if ($discount > 0) {
            Auth::requirePermission($this->db, 'sales.discount');
        }
        $documentType = $body['documentType'] ?? 'receipt';
        if (!in_array($documentType, ['receipt', 'invoice'], true)) {
            throw new HttpException(422, 'validation_failed', 'Choose either a receipt or an invoice.');
        }
        $customerId = $conversionQuote !== null
            ? ($conversionQuote['customer_id'] === null ? null : (int) $conversionQuote['customer_id'])
            : (isset($body['customerId']) && $body['customerId'] !== ''
                ? $this->positiveInteger($body['customerId'], 'customerId')
                : null);
        $customerDetails = isset($body['customerDetails'])
            ? $this->normalizeCustomerDetails($body['customerDetails'])
            : null;
        $saveCustomer = $body['saveCustomer'] ?? false;
        if (!is_bool($saveCustomer)) {
            throw new HttpException(422, 'validation_failed', 'Choose whether to save the client to the customer list.');
        }
        if ($conversionQuote !== null && ($customerDetails !== null || $saveCustomer)) {
            throw new HttpException(422, 'customer_mismatch', 'A quotation must be converted using its saved client details.');
        }
        if ($customerId !== null && $customerDetails !== null) {
            throw new HttpException(422, 'validation_failed', 'Choose an existing customer or enter new client details, not both.');
        }
        if ($saveCustomer && $customerDetails === null) {
            throw new HttpException(422, 'validation_failed', 'Enter client details before saving the client to the customer list.');
        }
        if ($conversionQuote !== null && isset($body['customerId']) && $body['customerId'] !== ''
            && $this->positiveInteger($body['customerId'], 'customerId') !== $customerId) {
            throw new HttpException(422, 'customer_mismatch', 'A quotation must be converted for its original customer.');
        }
        if ($documentType === 'invoice' && $customerId === null && $customerDetails === null && $conversionQuote === null) {
            throw new HttpException(422, 'customer_required', 'Enter client details or select a customer before issuing an invoice.');
        }
        if ($saveCustomer) {
            Auth::requirePermission($this->db, 'customers.create');
        }
        $reference = $this->reference('SALE');
        $invoiceReference = $documentType === 'invoice' ? $this->reference('INV') : null;
        $this->db->beginTransaction();
        try {
            $existing->execute(['key' => $key]);
            if ($row = $existing->fetch()) {
                $this->db->commit();
                return ['sale' => $this->saleById((int) $row['id']), 'duplicate' => true];
            }
            if ($quoteId !== null) {
                $lockedQuote = $this->db->prepare('SELECT status, valid_until FROM sales_quotes WHERE id = :id FOR UPDATE');
                $lockedQuote->execute(['id' => $quoteId]);
                $quoteStatus = $lockedQuote->fetch();
                if (!$quoteStatus || $quoteStatus['status'] !== 'open' || $quoteStatus['valid_until'] < gmdate('Y-m-d')) {
                    throw new HttpException(409, 'quote_not_convertible', 'This quotation has expired or is no longer open.');
                }
            }
            $cashSession = $this->openSessionForUser((int) $actor['id'], true);
            $lineProducts = [];
            $subtotal = 0;
            $quotedLineByProduct = [];
            if ($conversionQuote !== null) {
                foreach ($conversionQuote['items'] as $quotedLine) {
                    $quotedLineByProduct[(int) $quotedLine['productId']] = $this->moneyInput($quotedLine['unitPrice'], 'unitPrice');
                }
            }
            foreach ($lines as $line) {
                $product = $this->lockProduct((int) $line['productId']);
                $this->assertStockRow((int) $product['id']);
                $stock = $this->lockStock((int) $product['id']);
                $quantityMilli = $this->quantityMinor($line['quantity']);
                $availableMilli = $this->quantityMinor((string) $stock['quantity']);
                if ($availableMilli < $quantityMilli) {
                    throw new HttpException(
                        409,
                        'insufficient_stock',
                        'There is not enough stock to complete this sale.',
                        ['productId' => (int) $product['id'], 'available' => $stock['quantity']]
                    );
                }
                $unitPrice = $this->moneyInput($product['selling_price'], 'sellingPrice');
                if ($conversionQuote !== null && ($quotedLineByProduct[(int) $product['id']] ?? null) !== $unitPrice) {
                    throw new HttpException(409, 'quote_prices_changed', 'Prices changed after this quotation was created. Review and create a new quotation before completing the sale.');
                }
                $unitCost = $this->moneyInput($product['average_cost'], 'averageCost');
                $lineTotal = (int) round($quantityMilli * $unitPrice / 1000);
                $subtotal += $lineTotal;
                $lineProducts[] = [
                    'product' => $product,
                    'quantity' => $line['quantity'],
                    'unitPrice' => $unitPrice,
                    'unitCost' => $unitCost,
                    'lineTotal' => $lineTotal,
                ];
            }
            if ($discount > $subtotal) {
                throw new HttpException(422, 'validation_failed', 'The discount cannot exceed the subtotal.');
            }
            $taxPercent = (float) $this->setting('tax_rate_percent', '0');
            $taxableMinor = $subtotal - $discount;
            $tax = (int) round($taxableMinor * max(0, $taxPercent) / 100);
            $total = $taxableMinor + $tax;
            if ($conversionQuote !== null
                && ($this->moneyInput($conversionQuote['total'], 'total') !== $total
                    || abs((float) $conversionQuote['tax_rate_percent'] - $taxPercent) > 0.00005)) {
                throw new HttpException(409, 'quote_totals_changed', 'The quotation totals changed. Review and create a new quotation before completing the sale.');
            }
            $paymentTotal = array_sum(array_column($payments, 'amountMinor'));
            if ($paymentTotal !== $total) {
                throw new HttpException(
                    422,
                    'payment_total_mismatch',
                    'Payment amounts must equal the server-calculated sale total.',
                    ['total' => $this->moneyString($total), 'paymentTotal' => $this->moneyString($paymentTotal)]
                );
            }
            $creditAmount = array_sum(array_map(
                static fn(array $payment): int => $payment['method'] === 'credit' ? $payment['amountMinor'] : 0,
                $payments
            ));
            if ($creditAmount > 0) {
                if ($customerId === null) {
                    throw new HttpException(422, 'customer_required', 'Select a customer for a credit sale.');
                }
                $this->assertCreditAvailable($customerId, $creditAmount);
            }
            if ($saveCustomer) {
                $customerId = $this->insertCustomerRecord($customerDetails, (int) $actor['id']);
            }
            $customer = null;
            if ($customerId !== null) {
                $customerLock = $this->db->prepare('SELECT id FROM customers WHERE id = :id FOR UPDATE');
                $customerLock->execute(['id' => $customerId]);
                if (!$customerLock->fetchColumn()) {
                    throw new HttpException(404, 'customer_not_found', 'The requested customer was not found.');
                }
                $customer = $this->customerById($customerId);
                if (!(bool) $customer['is_active']) {
                    throw new HttpException(409, 'customer_inactive', 'This customer is inactive.');
                }
            }
            $billingSnapshot = $conversionQuote ?? $customer ?? $customerDetails;
            $this->db->prepare(
                'INSERT INTO sales
                    (reference, idempotency_key, cashier_id, cash_session_id, customer_id, document_type, invoice_reference,
                     billing_name, billing_organization, billing_contact_name, billing_address, billing_phone, billing_email,
                     subtotal, discount, tax, total)
                 VALUES
                    (:reference, :idempotency_key, :cashier_id, :cash_session_id, :customer_id, :document_type, :invoice_reference,
                     :billing_name, :billing_organization, :billing_contact_name, :billing_address, :billing_phone, :billing_email,
                     :subtotal, :discount, :tax, :total)'
            )->execute([
                'reference' => $reference,
                'idempotency_key' => $key,
                'cashier_id' => $actor['id'],
                'cash_session_id' => $cashSession['id'],
                'customer_id' => $customerId,
                'document_type' => $documentType,
                'invoice_reference' => $invoiceReference,
                'billing_name' => $billingSnapshot['customer_name'] ?? $billingSnapshot['name'] ?? null,
                'billing_organization' => $billingSnapshot['organization_name'] ?? null,
                'billing_contact_name' => $billingSnapshot['contact_name'] ?? null,
                'billing_address' => $billingSnapshot['billing_address'] ?? null,
                'billing_phone' => $billingSnapshot['phone'] ?? null,
                'billing_email' => $billingSnapshot['email'] ?? null,
                'subtotal' => $this->moneyString($subtotal),
                'discount' => $this->moneyString($discount),
                'tax' => $this->moneyString($tax),
                'total' => $this->moneyString($total),
            ]);
            $saleId = (int) $this->db->lastInsertId();
            foreach ($lineProducts as $line) {
                $product = $line['product'];
                $this->db->prepare(
                    'INSERT INTO sale_lines
                        (sale_id, product_id, product_name, product_code, unit, quantity, unit_price, unit_cost, line_total)
                     VALUES
                        (:sale_id, :product_id, :product_name, :product_code, :unit, :quantity, :unit_price, :unit_cost, :line_total)'
                )->execute([
                    'sale_id' => $saleId,
                    'product_id' => $product['id'],
                    'product_name' => $product['name'],
                    'product_code' => $product['code'],
                    'unit' => $product['unit'],
                    'quantity' => $line['quantity'],
                    'unit_price' => $this->moneyString($line['unitPrice']),
                    'unit_cost' => $this->moneyString($line['unitCost']),
                    'line_total' => $this->moneyString($line['lineTotal']),
                ]);
                $this->db->prepare('UPDATE stock_balances SET quantity = quantity - :quantity WHERE product_id = :id')
                    ->execute(['quantity' => $line['quantity'], 'id' => $product['id']]);
                $this->addStockMovement(
                    (int) $product['id'],
                    -(float) $line['quantity'],
                    'sale',
                    'sale',
                    $saleId,
                    (int) $actor['id'],
                    'Point-of-sale transaction',
                    $line['unitCost']
                );
            }
            foreach ($payments as $payment) {
                $this->db->prepare(
                    'INSERT INTO sale_payments (sale_id, method, amount, reference)
                     VALUES (:sale_id, :method, :amount, :reference)'
                )->execute([
                    'sale_id' => $saleId,
                    'method' => $payment['method'],
                    'amount' => $this->moneyString($payment['amountMinor']),
                    'reference' => $payment['reference'],
                ]);
            }
            if ($creditAmount > 0) {
                $this->db->prepare(
                    'INSERT INTO credit_ledger (customer_id, sale_id, entry_type, amount, note, created_by)
                     VALUES (:customer_id, :sale_id, \'sale\', :amount, :note, :created_by)'
                )->execute([
                    'customer_id' => $customerId,
                    'sale_id' => $saleId,
                    'amount' => $this->moneyString($creditAmount),
                    'note' => 'Credit portion of sale ' . $reference,
                    'created_by' => $actor['id'],
                ]);
            }
            if ($quoteId !== null) {
                $this->db->prepare(
                    "UPDATE sales_quotes SET status = 'converted', converted_sale_id = :sale_id WHERE id = :id"
                )->execute(['sale_id' => $saleId, 'id' => $quoteId]);
            }
            Audit::record($this->db, $this->requestId, $actor['id'], 'sales.create', 'sale', $saleId, $reference);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($exception instanceof PDOException && $exception->getCode() === '23000') {
                $existing->execute(['key' => $key]);
                if ($row = $existing->fetch()) {
                    return ['sale' => $this->saleById((int) $row['id']), 'duplicate' => true];
                }
            }
            throw $exception;
        }
        return ['sale' => $this->saleById($saleId), 'duplicate' => false];
    }

    private function createQuote(): array
    {
        $actor = Auth::requirePermission($this->db, 'sales.create');
        Auth::verifyCsrf();
        $body = $this->body();
        $key = $this->idempotencyKey($body);
        $existing = $this->db->prepare('SELECT id FROM sales_quotes WHERE idempotency_key = :key');
        $existing->execute(['key' => $key]);
        if ($row = $existing->fetch()) {
            return ['quote' => $this->quoteById((int) $row['id']), 'duplicate' => true];
        }

        $customerId = isset($body['customerId']) && $body['customerId'] !== ''
            ? $this->positiveInteger($body['customerId'], 'customerId')
            : null;
        $customerDetails = isset($body['customerDetails'])
            ? $this->normalizeCustomerDetails($body['customerDetails'])
            : null;
        $saveCustomer = $body['saveCustomer'] ?? false;
        if (!is_bool($saveCustomer)) {
            throw new HttpException(422, 'validation_failed', 'Choose whether to save the client to the customer list.');
        }
        if ($customerId !== null && $customerDetails !== null) {
            throw new HttpException(422, 'validation_failed', 'Choose an existing customer or enter new client details, not both.');
        }
        if ($customerId === null && $customerDetails === null) {
            throw new HttpException(422, 'customer_required', 'Select a customer or enter client details for the quotation.');
        }
        if ($saveCustomer && $customerDetails === null) {
            throw new HttpException(422, 'validation_failed', 'Enter client details before saving the client to the customer list.');
        }
        if ($saveCustomer) {
            Auth::requirePermission($this->db, 'customers.create');
        }
        $today = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $validUntil = isset($body['validUntil'])
            ? $this->dateInput($body['validUntil'])
            : $today->modify('+30 days')->format('Y-m-d');
        if ($validUntil < $today->format('Y-m-d') || $validUntil > $today->modify('+90 days')->format('Y-m-d')) {
            throw new HttpException(422, 'validation_failed', 'A quotation must be valid from today through the next 90 days.');
        }
        $reference = $this->reference('QUO');

        $this->db->beginTransaction();
        try {
            $existing->execute(['key' => $key]);
            if ($row = $existing->fetch()) {
                $this->db->commit();
                return ['quote' => $this->quoteById((int) $row['id']), 'duplicate' => true];
            }
            $calculated = $this->calculateSaleQuote($body, false, true);
            if ($saveCustomer) {
                $customerId = $this->insertCustomerRecord($customerDetails, (int) $actor['id']);
            }
            $customer = null;
            if ($customerId !== null) {
                $customerLock = $this->db->prepare('SELECT id FROM customers WHERE id = :id FOR UPDATE');
                $customerLock->execute(['id' => $customerId]);
                if (!$customerLock->fetchColumn()) {
                    throw new HttpException(404, 'customer_not_found', 'The requested customer was not found.');
                }
                $customer = $this->customerById($customerId);
                if (!(bool) $customer['is_active']) {
                    throw new HttpException(409, 'customer_inactive', 'This customer is inactive.');
                }
            }
            $billingSnapshot = $customer ?? $customerDetails;
            $this->db->prepare(
                'INSERT INTO sales_quotes
                    (reference, idempotency_key, customer_id, customer_name, customer_type, organization_name,
                     contact_name, phone, email, billing_address, subtotal, discount, tax_rate_percent, tax, total,
                     valid_until, created_by)
                 VALUES
                    (:reference, :idempotency_key, :customer_id, :customer_name, :customer_type, :organization_name,
                     :contact_name, :phone, :email, :billing_address, :subtotal, :discount, :tax_rate_percent, :tax,
                     :total, :valid_until, :created_by)'
            )->execute([
                'reference' => $reference,
                'idempotency_key' => $key,
                'customer_id' => $customerId,
                'customer_name' => $billingSnapshot['name'],
                'customer_type' => $billingSnapshot['customer_type'],
                'organization_name' => $billingSnapshot['organization_name'],
                'contact_name' => $billingSnapshot['contact_name'],
                'phone' => $billingSnapshot['phone'],
                'email' => $billingSnapshot['email'],
                'billing_address' => $billingSnapshot['billing_address'],
                'subtotal' => $calculated['subtotal'],
                'discount' => $calculated['discount'],
                'tax_rate_percent' => $calculated['taxRatePercent'],
                'tax' => $calculated['tax'],
                'total' => $calculated['total'],
                'valid_until' => $validUntil,
                'created_by' => $actor['id'],
            ]);
            $quoteId = (int) $this->db->lastInsertId();
            $insertLine = $this->db->prepare(
                'INSERT INTO sales_quote_lines
                    (quote_id, product_id, product_name, product_code, unit, quantity, unit_price, line_total)
                 VALUES
                    (:quote_id, :product_id, :product_name, :product_code, :unit, :quantity, :unit_price, :line_total)'
            );
            foreach ($calculated['items'] as $line) {
                $insertLine->execute([
                    'quote_id' => $quoteId,
                    'product_id' => $line['productId'],
                    'product_name' => $line['name'],
                    'product_code' => $line['code'],
                    'unit' => $line['unit'],
                    'quantity' => $line['quantity'],
                    'unit_price' => $line['unitPrice'],
                    'line_total' => $line['lineTotal'],
                ]);
            }
            Audit::record($this->db, $this->requestId, $actor['id'], 'quotes.create', 'sales_quote', $quoteId, $reference);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($exception instanceof PDOException && $exception->getCode() === '23000') {
                $existing->execute(['key' => $key]);
                if ($row = $existing->fetch()) {
                    return ['quote' => $this->quoteById((int) $row['id']), 'duplicate' => true];
                }
            }
            throw $exception;
        }
        return ['quote' => $this->quoteById($quoteId), 'duplicate' => false];
    }

    private function listQuotes(): array
    {
        Auth::requirePermission($this->db, 'sales.read');
        [$limit, $offset] = $this->page();
        $query = $this->db->prepare(
            "SELECT q.id, q.reference, q.customer_name, q.organization_name, q.total, q.valid_until,
                    CASE WHEN q.status = 'open' AND q.valid_until < UTC_DATE() THEN 'expired' ELSE q.status END AS status,
                    q.converted_sale_id, q.created_at
             FROM sales_quotes q ORDER BY q.created_at DESC, q.id DESC LIMIT :limit OFFSET :offset"
        );
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return ['items' => $query->fetchAll(), 'pagination' => ['limit' => $limit, 'offset' => $offset]];
    }

    private function getQuote(int $id): array
    {
        Auth::requirePermission($this->db, 'sales.read');
        return ['quote' => $this->quoteById($id)];
    }

    private function quoteById(int $id): array
    {
        $quote = $this->quoteDataById($id);
        if ($quote['status'] === 'open' && $quote['valid_until'] < gmdate('Y-m-d')) {
            $quote['status'] = 'expired';
        }
        $quote['currency'] = $this->setting('currency_code', 'UGX');
        return $quote;
    }

    private function quoteDataById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT q.id, q.reference, q.customer_id, q.customer_name, q.customer_type, q.organization_name,
                    q.contact_name, q.phone, q.email, q.billing_address, q.subtotal, q.discount,
                    q.tax_rate_percent, q.tax, q.total, q.valid_until, q.status, q.converted_sale_id,
                    q.created_by, q.created_at, u.full_name AS created_by_name
             FROM sales_quotes q JOIN users u ON u.id = q.created_by WHERE q.id = :id'
        );
        $query->execute(['id' => $id]);
        $quote = $query->fetch();
        if ($quote === false) {
            throw new HttpException(404, 'quote_not_found', 'The requested quotation was not found.');
        }
        $lines = $this->db->prepare(
            'SELECT product_id AS productId, product_name AS name, product_code AS code, unit, quantity,
                    unit_price AS unitPrice, line_total AS lineTotal
             FROM sales_quote_lines WHERE quote_id = :id ORDER BY id'
        );
        $lines->execute(['id' => $id]);
        $quote['items'] = $lines->fetchAll();
        return $quote;
    }

    private function convertQuote(int $id): array
    {
        $body = $this->body();
        $body['quoteId'] = $id;
        return $this->createSale($body);
    }

    private function cancelQuote(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'sales.create');
        Auth::verifyCsrf();
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare('SELECT reference, status FROM sales_quotes WHERE id = :id FOR UPDATE');
            $query->execute(['id' => $id]);
            $quote = $query->fetch();
            if ($quote === false) {
                throw new HttpException(404, 'quote_not_found', 'The requested quotation was not found.');
            }
            if ($quote['status'] !== 'open') {
                throw new HttpException(409, 'quote_not_cancellable', 'Only open quotations can be cancelled.');
            }
            $this->db->prepare("UPDATE sales_quotes SET status = 'cancelled' WHERE id = :id")->execute(['id' => $id]);
            Audit::record($this->db, $this->requestId, $actor['id'], 'quotes.cancel', 'sales_quote', $id, $quote['reference']);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['id' => $id, 'status' => 'cancelled'];
    }

    private function reverseSale(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'sales.reverse');
        Auth::verifyCsrf();
        $reason = $this->requiredText($this->body(), 'reason', 'Reason', 500);
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare('SELECT * FROM sales WHERE id = :id FOR UPDATE');
            $query->execute(['id' => $id]);
            $sale = $query->fetch();
            if (!$sale || $sale['status'] !== 'posted') {
                throw new HttpException(409, 'sale_not_reversible', 'This sale does not exist or has already been reversed.');
            }
            $paymentQuery = $this->db->prepare('SELECT method, amount FROM sale_payments WHERE sale_id = :id');
            $paymentQuery->execute(['id' => $id]);
            $payments = $paymentQuery->fetchAll();
            $creditPaymentQuery = $this->db->prepare(
                'SELECT COUNT(*) FROM credit_payment_allocations WHERE sale_id = :id'
            );
            $creditPaymentQuery->execute(['id' => $id]);
            if ((int) $creditPaymentQuery->fetchColumn() > 0) {
                throw new HttpException(409, 'credit_already_paid', 'This credit sale has payments allocated. Reconcile the customer account before reversing it.');
            }
            $cashRefund = 0;
            $creditReversal = 0;
            foreach ($payments as $payment) {
                $amount = $this->moneyInput($payment['amount'], 'payment');
                if ($payment['method'] === 'cash') {
                    $cashRefund += $amount;
                } elseif ($payment['method'] === 'credit') {
                    $creditReversal += $amount;
                }
            }
            if ($cashRefund > 0) {
                $this->openSessionForUser((int) $actor['id'], true);
            }
            if ($creditReversal > 0 && $sale['customer_id'] === null) {
                throw new RuntimeException('Credit sale is missing its customer.');
            }
            $lines = $this->db->prepare('SELECT * FROM sale_lines WHERE sale_id = :id ORDER BY product_id FOR UPDATE');
            $lines->execute(['id' => $id]);
            foreach ($lines->fetchAll() as $line) {
                $this->lockProduct((int) $line['product_id']);
                $this->assertStockRow((int) $line['product_id']);
                $this->lockStock((int) $line['product_id']);
                $this->db->prepare('UPDATE stock_balances SET quantity = quantity + :quantity WHERE product_id = :id')
                    ->execute(['quantity' => $line['quantity'], 'id' => $line['product_id']]);
                $this->addStockMovement(
                    (int) $line['product_id'],
                    (float) $line['quantity'],
                    'sale_reversal',
                    'sale',
                    $id,
                    (int) $actor['id'],
                    $reason,
                    $this->moneyInput($line['unit_cost'], 'unitCost')
                );
            }
            if ($creditReversal > 0) {
                $this->db->prepare(
                    'INSERT INTO credit_ledger (customer_id, sale_id, entry_type, amount, note, created_by)
                     VALUES (:customer_id, :sale_id, \'reversal\', :amount, :note, :created_by)'
                )->execute([
                    'customer_id' => $sale['customer_id'],
                    'sale_id' => $id,
                    'amount' => $this->moneyString(-$creditReversal),
                    'note' => $reason,
                    'created_by' => $actor['id'],
                ]);
            }
            $this->db->prepare(
                "UPDATE sales SET status = 'reversed', reversed_at = UTC_TIMESTAMP(),
                    reversed_by = :user_id, reversal_reason = :reason WHERE id = :id"
            )->execute(['user_id' => $actor['id'], 'reason' => $reason, 'id' => $id]);
            if ($cashRefund > 0) {
                $session = $this->openSessionForUser((int) $actor['id'], true);
                $this->db->prepare(
                    'INSERT INTO cash_movements
                        (idempotency_key, session_id, movement_type, amount, source_type, source_id, reason, created_by)
                     VALUES (:key, :session_id, \'out\', :amount, \'sale_reversal\', :source_id, :reason, :created_by)'
                )->execute([
                    'key' => 'sale-reversal-' . $id,
                    'session_id' => $session['id'],
                    'amount' => $this->moneyString($cashRefund),
                    'source_id' => $id,
                    'reason' => 'Cash refund: ' . $reason,
                    'created_by' => $actor['id'],
                ]);
            }
            $reversalReference = $this->reference('REV');
            $this->db->prepare(
                'INSERT INTO reversals (source_type, source_id, reference, reason, reversed_by)
                 VALUES (\'sale\', :source_id, :reference, :reason, :user_id)'
            )->execute(['source_id' => $id, 'reference' => $reversalReference, 'reason' => $reason, 'user_id' => $actor['id']]);
            Audit::record($this->db, $this->requestId, $actor['id'], 'sales.reverse', 'sale', $id, $sale['reference'], $reason);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['reference' => $sale['reference'], 'reversalReference' => $reversalReference, 'status' => 'reversed'];
    }

    private function openCashSession(): array
    {
        $actor = Auth::requirePermission($this->db, 'cash.open');
        Auth::verifyCsrf();
        $openingFloat = $this->moneyInput($this->body()['openingFloat'] ?? null, 'openingFloat');
        $this->db->beginTransaction();
        try {
            $existing = $this->db->prepare(
                "SELECT id FROM cash_sessions WHERE user_id = :user_id AND status IN ('open', 'pending_review') FOR UPDATE"
            );
            $existing->execute(['user_id' => $actor['id']]);
            if ($existing->fetch()) {
                throw new HttpException(409, 'cash_session_open', 'You already have an open cash session.');
            }
            $reference = $this->reference('CASH');
            $this->db->prepare(
                'INSERT INTO cash_sessions (reference, user_id, opened_at, opening_float)
                 VALUES (:reference, :user_id, UTC_TIMESTAMP(), :opening_float)'
            )->execute([
                'reference' => $reference,
                'user_id' => $actor['id'],
                'opening_float' => $this->moneyString($openingFloat),
            ]);
            $id = (int) $this->db->lastInsertId();
            Audit::record($this->db, $this->requestId, $actor['id'], 'cash.open', 'cash_session', $id, $reference);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['session' => $this->cashSessionById($id)];
    }

    private function listCashSessions(): array
    {
        $actor = Auth::requirePermission($this->db, 'cash.read');
        [$limit, $offset] = $this->page();
        $canViewAll = in_array($actor['role_name'], ['administrator', 'supervisor', 'accountant'], true);
        $ownOnly = !$canViewAll || filter_var($_GET['mine'] ?? false, FILTER_VALIDATE_BOOL);
        $sql = 'SELECT c.id, c.reference, c.user_id, u.full_name AS cashier, c.opened_at, c.closed_at,
                       c.opening_float, c.expected_cash, c.counted_cash, c.variance, c.status
                FROM cash_sessions c JOIN users u ON u.id = c.user_id';
        if ($ownOnly) {
            $sql .= ' WHERE c.user_id = :user_id';
        }
        $sql .= ' ORDER BY c.opened_at DESC, c.id DESC LIMIT :limit OFFSET :offset';
        $query = $this->db->prepare($sql);
        if ($ownOnly) {
            $query->bindValue(':user_id', $actor['id'], PDO::PARAM_INT);
        }
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        $items = $query->fetchAll();
        $reminderHours = (int) $this->setting('cash_session_reminder_hours', '8');
        foreach ($items as &$session) {
            $session['reminder_after_hours'] = $reminderHours;
            $session['reminder_due'] = $this->cashSessionReminderDue($session, $reminderHours);
            if ($session['status'] === 'open') {
                $session['expected_cash'] = $this->moneyString(
                    $this->expectedCash((int) $session['id'], (string) $session['opening_float'])
                );
            }
        }
        unset($session);
        return ['items' => $items, 'pagination' => ['limit' => $limit, 'offset' => $offset]];
    }

    private function cashSessionDetail(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'cash.read');
        $session = $this->cashSessionById($id);
        $mayViewAll = in_array($actor['role_name'], ['administrator', 'supervisor', 'accountant'], true);
        if (!$mayViewAll && (int) $session['user_id'] !== (int) $actor['id']) {
            throw new HttpException(403, 'forbidden', 'You may only inspect your own cash session.');
        }
        $movements = $this->db->prepare(
            'SELECT id, movement_type, amount, source_type, source_id, reason, created_by, created_at
             FROM cash_movements WHERE session_id = :session_id ORDER BY created_at, id'
        );
        $movements->execute(['session_id' => $id]);
        return [
            'session' => $session,
            'expectedCash' => $this->moneyString($this->expectedCash($id, $session['opening_float'])),
            'movements' => $movements->fetchAll(),
        ];
    }

    private function closeCashSession(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'cash.close');
        Auth::verifyCsrf();
        $counted = $this->moneyInput($this->body()['countedCash'] ?? null, 'countedCash');
        $mismatch = null;
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare('SELECT * FROM cash_sessions WHERE id = :id FOR UPDATE');
            $query->execute(['id' => $id]);
            $session = $query->fetch();
            if (!$session || (int) $session['user_id'] !== (int) $actor['id'] || $session['status'] !== 'open') {
                throw new HttpException(409, 'cash_session_not_open', 'This open cash session does not belong to your account.');
            }
            $expected = $this->expectedCash($id, $session['opening_float']);
            $variance = $counted - $expected;
            if ($variance !== 0) {
                $mismatch = [
                    'expected' => $this->moneyString($expected),
                    'counted' => $this->moneyString($counted),
                    'variance' => $this->moneyString($variance),
                ];
                Audit::record(
                    $this->db,
                    $this->requestId,
                    $actor['id'],
                    'cash.close_mismatch',
                    'cash_session',
                    $id,
                    $session['reference'],
                    'Session remains open; counted cash did not match expected cash.',
                    $mismatch
                );
                $this->db->commit();
            } else {
                $this->db->prepare(
                    "UPDATE cash_sessions SET expected_cash = :expected, counted_cash = :counted,
                        variance = '0.00', status = 'closed', closed_at = UTC_TIMESTAMP() WHERE id = :id"
                )->execute([
                    'expected' => $this->moneyString($expected),
                    'counted' => $this->moneyString($counted),
                    'id' => $id,
                ]);
                Audit::record(
                    $this->db,
                    $this->requestId,
                    $actor['id'],
                    'cash.close',
                    'cash_session',
                    $id,
                    $session['reference'],
                    null,
                    ['expected' => $this->moneyString($expected), 'counted' => $this->moneyString($counted), 'variance' => '0.00']
                );
                $this->db->commit();
            }
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        if ($mismatch !== null) {
            throw new HttpException(
                409,
                'cash_count_mismatch',
                sprintf(
                    'Session remains open. Counted cash (%s) does not match expected cash (%s). Recount the drawer and review recorded transactions; supervisor variance approval is disabled.',
                    $mismatch['counted'],
                    $mismatch['expected']
                ),
                $mismatch
            );
        }
        return ['session' => $this->cashSessionById($id)];
    }

    private function reviewCashSession(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'cash.approve');
        Auth::verifyCsrf();
        $body = $this->body();
        $decision = $body['decision'] ?? null;
        if (!in_array($decision, ['approve', 'reject'], true)) {
            throw new HttpException(422, 'validation_failed', 'Choose approve or reject.');
        }
        $note = $this->requiredText($body, 'note', 'Review note', 500);
        if ($decision === 'approve') {
            throw new HttpException(
                409,
                'cash_variance_override_disabled',
                'Cash session variance overrides are disabled. Return the session for recounting instead.'
            );
        }
        $query = $this->db->prepare('SELECT * FROM cash_sessions WHERE id = :id FOR UPDATE');
        $this->db->beginTransaction();
        try {
            $query->execute(['id' => $id]);
            $session = $query->fetch();
            if (!$session || $session['status'] !== 'pending_review') {
                throw new HttpException(409, 'cash_session_not_reviewable', 'This session is not waiting for review.');
            }
            if ($decision === 'approve') {
                $this->db->prepare(
                    "UPDATE cash_sessions SET status = 'closed', reviewed_by = :user_id,
                        reviewed_at = UTC_TIMESTAMP(), review_note = :note WHERE id = :id"
                )->execute(['user_id' => $actor['id'], 'note' => $note, 'id' => $id]);
            } else {
                $this->db->prepare(
                    "UPDATE cash_sessions SET status = 'open', closed_at = NULL, counted_cash = NULL,
                        expected_cash = NULL, variance = NULL, reviewed_by = NULL,
                        reviewed_at = NULL, review_note = NULL WHERE id = :id"
                )->execute(['id' => $id]);
            }
            Audit::record(
                $this->db,
                $this->requestId,
                $actor['id'],
                'cash.review',
                'cash_session',
                $id,
                $session['reference'],
                $note,
                ['decision' => $decision, 'variance' => $session['variance']]
            );
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['session' => $this->cashSessionById($id)];
    }

    private function createCashMovement(): array
    {
        $actor = Auth::requirePermission($this->db, 'cash.move');
        Auth::verifyCsrf();
        $body = $this->body();
        $key = $this->idempotencyKey($body);
        $existing = $this->db->prepare('SELECT id FROM cash_movements WHERE idempotency_key = :key');
        $existing->execute(['key' => $key]);
        if ($id = $existing->fetchColumn()) {
            return ['movement' => $this->cashMovementById((int) $id), 'duplicate' => true];
        }
        $type = $body['type'] ?? null;
        if (!in_array($type, ['in', 'out'], true)) {
            throw new HttpException(422, 'validation_failed', 'Cash movement type must be in or out.');
        }
        $amount = $this->moneyInput($body['amount'] ?? null, 'amount');
        if ($amount < 1) {
            throw new HttpException(422, 'validation_failed', 'Enter a cash movement amount greater than zero.');
        }
        $reason = $this->requiredText($body, 'reason', 'Reason', 500);
        $session = $this->openSessionForUser((int) $actor['id'], true);
        $this->db->prepare(
            'INSERT INTO cash_movements
                (idempotency_key, session_id, movement_type, amount, source_type, reason, created_by)
             VALUES (:key, :session_id, :type, :amount, \'manual\', :reason, :created_by)'
        )->execute([
            'key' => $key,
            'session_id' => $session['id'],
            'type' => $type,
            'amount' => $this->moneyString($amount),
            'reason' => $reason,
            'created_by' => $actor['id'],
        ]);
        $id = (int) $this->db->lastInsertId();
        Audit::record($this->db, $this->requestId, $actor['id'], 'cash.movement', 'cash_movement', $id, $session['reference'], $reason);
        return ['movement' => $this->cashMovementById($id), 'duplicate' => false];
    }

    private function listCustomers(): array
    {
        Auth::requirePermission($this->db, 'customers.read');
        [$limit, $offset] = $this->page();
        $query = $this->db->prepare(
            'SELECT c.id, c.name, c.customer_type, c.organization_name, c.contact_name,
                    c.phone, c.email, c.billing_address, c.is_active,
                    COALESCE(a.credit_limit, 0) AS credit_limit,
                    COALESCE(SUM(l.amount), 0) AS outstanding_balance
             FROM customers c
             LEFT JOIN credit_accounts a ON a.customer_id = c.id
             LEFT JOIN credit_ledger l ON l.customer_id = c.id
             GROUP BY c.id ORDER BY c.name, c.id LIMIT :limit OFFSET :offset'
        );
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return ['items' => $query->fetchAll(), 'pagination' => ['limit' => $limit, 'offset' => $offset]];
    }

    private function createCustomer(): array
    {
        $actor = Auth::requirePermission($this->db, 'customers.create');
        Auth::verifyCsrf();
        $body = $this->body();
        $details = $this->normalizeCustomerDetails($body);
        $limit = isset($body['creditLimit']) ? $this->moneyInput($body['creditLimit'], 'creditLimit') : 0;
        $this->db->beginTransaction();
        try {
            $id = $this->insertCustomerRecord($details, (int) $actor['id'], $limit);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['customer' => $this->customerById($id)];
    }

    private function normalizeCustomerDetails(mixed $value): array
    {
        if (!is_array($value)) {
            throw new HttpException(422, 'validation_failed', 'Enter valid client details.');
        }
        $name = $this->requiredText($value, 'name', 'Client name', 180);
        $customerType = $value['customerType'] ?? 'individual';
        if (!in_array($customerType, ['individual', 'organization'], true)) {
            throw new HttpException(422, 'validation_failed', 'Choose an individual or organization client type.');
        }
        $organizationName = $this->optionalText($value, 'organizationName', 180);
        if ($customerType === 'organization' && $organizationName === null) {
            throw new HttpException(422, 'validation_failed', 'Enter the company or organization name.');
        }
        $email = $this->optionalText($value, 'email', 190);
        if ($email !== null && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new HttpException(422, 'validation_failed', 'Enter a valid client email address.');
        }
        return [
            'name' => $name,
            'customer_type' => $customerType,
            'organization_name' => $organizationName,
            'contact_name' => $this->optionalText($value, 'contactName', 160),
            'phone' => $this->optionalText($value, 'phone', 50),
            'email' => $email,
            'billing_address' => $this->optionalText($value, 'billingAddress', 255),
        ];
    }

    private function insertCustomerRecord(array $details, int $actorId, int $creditLimit = 0): int
    {
        $this->db->prepare(
            'INSERT INTO customers (name, customer_type, organization_name, contact_name, phone, email, billing_address)
             VALUES (:name, :customer_type, :organization_name, :contact_name, :phone, :email, :billing_address)'
        )->execute([
            'name' => $details['name'],
            'customer_type' => $details['customer_type'],
            'organization_name' => $details['organization_name'],
            'contact_name' => $details['contact_name'],
            'phone' => $details['phone'],
            'email' => $details['email'],
            'billing_address' => $details['billing_address'],
        ]);
        $id = (int) $this->db->lastInsertId();
        $this->db->prepare(
            'INSERT INTO credit_accounts (customer_id, credit_limit) VALUES (:id, :credit_limit)'
        )->execute(['id' => $id, 'credit_limit' => $this->moneyString($creditLimit)]);
        Audit::record($this->db, $this->requestId, $actorId, 'customers.create', 'customer', $id);
        return $id;
    }

    private function updateCustomer(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'customers.update');
        Auth::verifyCsrf();
        $current = $this->customerById($id);
        $body = $this->body();
        $name = isset($body['name']) ? trim((string) $body['name']) : $current['name'];
        $customerType = $body['customerType'] ?? $current['customer_type'];
        $organizationName = array_key_exists('organizationName', $body)
            ? $this->optionalText($body, 'organizationName', 180)
            : $current['organization_name'];
        $contactName = array_key_exists('contactName', $body)
            ? $this->optionalText($body, 'contactName', 160)
            : $current['contact_name'];
        $billingAddress = array_key_exists('billingAddress', $body)
            ? $this->optionalText($body, 'billingAddress', 255)
            : $current['billing_address'];
        $phone = array_key_exists('phone', $body) ? $this->optionalText($body, 'phone', 50) : $current['phone'];
        $email = array_key_exists('email', $body) ? $this->optionalText($body, 'email', 190) : $current['email'];
        $active = isset($body['isActive'])
            ? filter_var($body['isActive'], FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE)
            : (bool) $current['is_active'];
        $limit = isset($body['creditLimit'])
            ? $this->moneyInput($body['creditLimit'], 'creditLimit')
            : $this->moneyInput($current['credit_limit'], 'creditLimit');
        $balance = $this->customerBalanceMinor($id);
        if ($name === '' || strlen($name) > 180
            || !in_array($customerType, ['individual', 'organization'], true)
            || ($customerType === 'organization' && $organizationName === null)
            || $active === null || ($email !== null && !filter_var($email, FILTER_VALIDATE_EMAIL))) {
            throw new HttpException(422, 'validation_failed', 'Check the customer type, name, organization, email, and active status.');
        }
        if ($limit < $balance) {
            throw new HttpException(409, 'credit_limit_below_balance', 'The credit limit cannot be lower than the current outstanding balance.');
        }
        $this->db->beginTransaction();
        try {
            $this->db->prepare(
                'UPDATE customers SET name = :name, customer_type = :customer_type, organization_name = :organization_name,
                    contact_name = :contact_name, phone = :phone, email = :email, billing_address = :billing_address,
                    is_active = :active WHERE id = :id'
            )->execute([
                'name' => $name,
                'customer_type' => $customerType,
                'organization_name' => $organizationName,
                'contact_name' => $contactName,
                'phone' => $phone,
                'email' => $email,
                'billing_address' => $billingAddress,
                'active' => (int) $active,
                'id' => $id,
            ]);
            $this->db->prepare(
                'UPDATE credit_accounts SET credit_limit = :credit_limit, is_active = :active WHERE customer_id = :id'
            )->execute(['credit_limit' => $this->moneyString($limit), 'active' => (int) $active, 'id' => $id]);
            Audit::record($this->db, $this->requestId, $actor['id'], 'customers.update', 'customer', $id);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['customer' => $this->customerById($id)];
    }

    private function createCreditPayment(int $customerId): array
    {
        $actor = Auth::requirePermission($this->db, 'credit.payment');
        Auth::verifyCsrf();
        $body = $this->body();
        $key = $this->idempotencyKey($body);
        $existing = $this->db->prepare('SELECT id FROM credit_payments WHERE idempotency_key = :key');
        $existing->execute(['key' => $key]);
        if ($paymentId = $existing->fetchColumn()) {
            return ['payment' => $this->creditPaymentById((int) $paymentId), 'duplicate' => true];
        }
        $method = $body['method'] ?? null;
        if (!in_array($method, ['cash', 'mobile_money', 'card', 'bank_transfer'], true)) {
            throw new HttpException(422, 'validation_failed', 'Choose a supported payment method.');
        }
        $amount = $this->moneyInput($body['amount'] ?? null, 'amount');
        if ($amount < 1) {
            throw new HttpException(422, 'validation_failed', 'Enter an amount greater than zero.');
        }
        $allocations = $body['allocations'] ?? null;
        if (!is_array($allocations) || $allocations === []) {
            throw new HttpException(422, 'validation_failed', 'Allocate this payment to one or more outstanding sales.');
        }
        $normalized = [];
        $allocated = 0;
        foreach ($allocations as $allocation) {
            if (!is_array($allocation)) {
                throw new HttpException(422, 'validation_failed', 'Each payment allocation must include a sale and amount.');
            }
            $saleId = $this->positiveInteger($allocation['saleId'] ?? null, 'saleId');
            $allocationAmount = $this->moneyInput($allocation['amount'] ?? null, 'allocation amount');
            if ($allocationAmount < 1 || isset($normalized[$saleId])) {
                throw new HttpException(422, 'validation_failed', 'Payment allocations must be positive and each sale may appear only once.');
            }
            $normalized[$saleId] = $allocationAmount;
            $allocated += $allocationAmount;
        }
        if ($allocated !== $amount) {
            throw new HttpException(422, 'allocation_mismatch', 'The allocations must equal the payment amount.');
        }
        $reference = $this->reference('CP');
        $this->db->beginTransaction();
        try {
            $existing->execute(['key' => $key]);
            if ($paymentId = $existing->fetchColumn()) {
                $this->db->commit();
                return ['payment' => $this->creditPaymentById((int) $paymentId), 'duplicate' => true];
            }
            $account = $this->db->prepare(
                'SELECT a.credit_limit, a.is_active, c.is_active AS customer_active
                 FROM credit_accounts a JOIN customers c ON c.id = a.customer_id
                 WHERE a.customer_id = :id FOR UPDATE'
            );
            $account->execute(['id' => $customerId]);
            if (!$accountRow = $account->fetch()) {
                throw new HttpException(404, 'customer_not_found', 'The customer credit account was not found.');
            }
            if (!(bool) $accountRow['is_active'] || !(bool) $accountRow['customer_active']) {
                throw new HttpException(409, 'credit_account_inactive', 'This customer credit account is inactive.');
            }
            $sessionId = null;
            if ($method === 'cash') {
                $sessionId = (int) $this->openSessionForUser((int) $actor['id'], true)['id'];
            }
            $this->db->prepare(
                'INSERT INTO credit_payments
                    (reference, idempotency_key, customer_id, amount, method, payment_reference, cash_session_id, created_by)
                 VALUES (:reference, :idempotency_key, :customer_id, :amount, :method, :payment_reference, :cash_session_id, :created_by)'
            )->execute([
                'reference' => $reference,
                'idempotency_key' => $key,
                'customer_id' => $customerId,
                'amount' => $this->moneyString($amount),
                'method' => $method,
                'payment_reference' => $this->optionalText($body, 'paymentReference', 120),
                'cash_session_id' => $sessionId,
                'created_by' => $actor['id'],
            ]);
            $paymentId = (int) $this->db->lastInsertId();
            foreach ($normalized as $saleId => $allocationAmount) {
                $saleQuery = $this->db->prepare(
                    "SELECT id, customer_id, status FROM sales WHERE id = :id FOR UPDATE"
                );
                $saleQuery->execute(['id' => $saleId]);
                $sale = $saleQuery->fetch();
                if (!$sale || (int) $sale['customer_id'] !== $customerId || $sale['status'] !== 'posted') {
                    throw new HttpException(409, 'invalid_credit_sale', 'Each allocation must reference an active credit sale for this customer.');
                }
                $dueQuery = $this->db->prepare(
                    "SELECT COALESCE(SUM(amount), 0) FROM credit_ledger
                     WHERE customer_id = :customer_id AND sale_id = :sale_id"
                );
                $dueQuery->execute(['customer_id' => $customerId, 'sale_id' => $saleId]);
                $due = $this->moneyInput((string) $dueQuery->fetchColumn(), 'balance');
                if ($allocationAmount > $due) {
                    throw new HttpException(409, 'allocation_exceeds_balance', 'An allocation exceeds the sale’s outstanding credit balance.');
                }
                $this->db->prepare(
                    'INSERT INTO credit_payment_allocations (payment_id, sale_id, amount)
                     VALUES (:payment_id, :sale_id, :amount)'
                )->execute([
                    'payment_id' => $paymentId,
                    'sale_id' => $saleId,
                    'amount' => $this->moneyString($allocationAmount),
                ]);
                $this->db->prepare(
                    'INSERT INTO credit_ledger
                        (customer_id, sale_id, payment_reference, entry_type, amount, note, created_by)
                     VALUES (:customer_id, :sale_id, :payment_reference, \'payment\', :amount, :note, :created_by)'
                )->execute([
                    'customer_id' => $customerId,
                    'sale_id' => $saleId,
                    'payment_reference' => $reference,
                    'amount' => $this->moneyString(-$allocationAmount),
                    'note' => 'Payment allocation ' . $reference,
                    'created_by' => $actor['id'],
                ]);
            }
            if ($method === 'cash') {
                $this->db->prepare(
                    'INSERT INTO cash_movements
                        (idempotency_key, session_id, movement_type, amount, source_type, source_id, reason, created_by)
                     VALUES (:key, :session_id, \'in\', :amount, \'credit_payment\', :source_id, :reason, :created_by)'
                )->execute([
                    'key' => 'credit-payment-' . $paymentId,
                    'session_id' => $sessionId,
                    'amount' => $this->moneyString($amount),
                    'source_id' => $paymentId,
                    'reason' => 'Credit account payment ' . $reference,
                    'created_by' => $actor['id'],
                ]);
            }
            Audit::record($this->db, $this->requestId, $actor['id'], 'credit.payment', 'credit_payment', $paymentId, $reference);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['payment' => $this->creditPaymentById($paymentId), 'duplicate' => false];
    }

    private function customerStatement(int $customerId): array
    {
        Auth::requirePermission($this->db, 'credit.read');
        $customer = $this->customerById($customerId);
        [$limit, $offset] = $this->page();
        $query = $this->db->prepare(
            'SELECT l.id, l.sale_id, s.reference AS sale_reference, l.payment_reference,
                    l.entry_type, l.amount, l.note, u.full_name AS actor, l.created_at
             FROM credit_ledger l LEFT JOIN sales s ON s.id = l.sale_id
             JOIN users u ON u.id = l.created_by
             WHERE l.customer_id = :customer_id
             ORDER BY l.created_at DESC, l.id DESC LIMIT :limit OFFSET :offset'
        );
        $query->bindValue(':customer_id', $customerId, PDO::PARAM_INT);
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return [
            'currency' => $this->setting('currency_code', 'UGX'),
            'customer' => $customer,
            'items' => $query->fetchAll(),
            'pagination' => ['limit' => $limit, 'offset' => $offset],
        ];
    }

    private function listExpenses(): array
    {
        Auth::requirePermission($this->db, 'expenses.read');
        [$limit, $offset] = $this->page();
        $query = $this->db->prepare(
            'SELECT e.id, e.reference, e.category, e.amount, e.expense_date, e.description, e.payment_method,
                    e.status, e.external_reference, u.full_name AS recorded_by, e.created_at
             FROM expenses e JOIN users u ON u.id = e.recorded_by
             ORDER BY e.expense_date DESC, e.id DESC LIMIT :limit OFFSET :offset'
        );
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return ['items' => $query->fetchAll(), 'pagination' => ['limit' => $limit, 'offset' => $offset]];
    }

    private function createExpense(): array
    {
        $actor = Auth::requirePermission($this->db, 'expenses.create');
        Auth::verifyCsrf();
        $body = $this->body();
        $key = $this->idempotencyKey($body);
        $existing = $this->db->prepare('SELECT id FROM expenses WHERE idempotency_key = :key');
        $existing->execute(['key' => $key]);
        if ($id = $existing->fetchColumn()) {
            return ['expense' => $this->expenseById((int) $id), 'duplicate' => true];
        }
        $category = $this->requiredText($body, 'category', 'Category', 100);
        $amount = $this->moneyInput($body['amount'] ?? null, 'amount');
        if ($amount < 1) {
            throw new HttpException(422, 'validation_failed', 'Expense amount must be greater than zero.');
        }
        $date = $this->dateInput($body['expenseDate'] ?? null);
        $description = $this->requiredText($body, 'description', 'Description', 500);
        $method = $body['paymentMethod'] ?? null;
        if (!in_array($method, ['cash', 'mobile_money', 'card', 'bank_transfer'], true)) {
            throw new HttpException(422, 'validation_failed', 'Choose a supported payment method.');
        }
        $reference = $this->reference('EXP');
        $this->db->prepare(
            'INSERT INTO expenses
                (reference, idempotency_key, category, amount, expense_date, description, payment_method, external_reference, recorded_by)
             VALUES
                (:reference, :idempotency_key, :category, :amount, :expense_date, :description, :payment_method, :external_reference, :recorded_by)'
        )->execute([
            'reference' => $reference,
            'idempotency_key' => $key,
            'category' => $category,
            'amount' => $this->moneyString($amount),
            'expense_date' => $date,
            'description' => $description,
            'payment_method' => $method,
            'external_reference' => $this->optionalText($body, 'externalReference', 120),
            'recorded_by' => $actor['id'],
        ]);
        $id = (int) $this->db->lastInsertId();
        Audit::record($this->db, $this->requestId, $actor['id'], 'expenses.create', 'expense', $id, $reference);
        return ['expense' => $this->expenseById($id), 'duplicate' => false];
    }

    private function reviewExpense(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'expenses.approve');
        Auth::verifyCsrf();
        $body = $this->body();
        $decision = $body['decision'] ?? null;
        if (!in_array($decision, ['approve', 'reject'], true)) {
            throw new HttpException(422, 'validation_failed', 'Choose approve or reject.');
        }
        $note = $this->requiredText($body, 'note', 'Review note', 500);
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare('SELECT * FROM expenses WHERE id = :id FOR UPDATE');
            $query->execute(['id' => $id]);
            $expense = $query->fetch();
            if (!$expense || $expense['status'] !== 'pending') {
                throw new HttpException(409, 'expense_not_reviewable', 'This expense is not waiting for review.');
            }
            $status = $decision === 'approve' ? 'approved' : 'rejected';
            $this->db->prepare(
                'UPDATE expenses SET status = :status, approved_by = :approved_by, approved_at = UTC_TIMESTAMP()
                 WHERE id = :id'
            )->execute(['status' => $status, 'approved_by' => $actor['id'], 'id' => $id]);
            if ($decision === 'approve' && $expense['payment_method'] === 'cash') {
                $session = $this->openSessionForUser((int) $actor['id'], true);
                $this->db->prepare(
                    'INSERT INTO cash_movements
                        (idempotency_key, session_id, movement_type, amount, source_type, source_id, reason, created_by)
                     VALUES (:key, :session_id, \'out\', :amount, \'expense\', :source_id, :reason, :created_by)'
                )->execute([
                    'key' => 'expense-' . $id,
                    'session_id' => $session['id'],
                    'amount' => $expense['amount'],
                    'source_id' => $id,
                    'reason' => 'Approved expense ' . $expense['reference'],
                    'created_by' => $actor['id'],
                ]);
            }
            Audit::record($this->db, $this->requestId, $actor['id'], 'expenses.review', 'expense', $id, $expense['reference'], $note, ['decision' => $decision]);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['expense' => $this->expenseById($id)];
    }

    private function reverseExpense(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'expenses.reverse');
        Auth::verifyCsrf();
        $reason = $this->requiredText($this->body(), 'reason', 'Reversal reason', 500);
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare('SELECT * FROM expenses WHERE id = :id FOR UPDATE');
            $query->execute(['id' => $id]);
            $expense = $query->fetch();
            if ($expense === false || $expense['status'] !== 'approved') {
                throw new HttpException(409, 'expense_not_reversible', 'Only an approved expense can be reversed.');
            }
            if ($expense['payment_method'] === 'cash') {
                $session = $this->openSessionForUser((int) $actor['id'], true);
                $this->db->prepare(
                    'INSERT INTO cash_movements
                        (idempotency_key, session_id, movement_type, amount, source_type, source_id, reason, created_by)
                     VALUES (:key, :session_id, \'in\', :amount, \'expense_reversal\', :source_id, :reason, :created_by)'
                )->execute([
                    'key' => 'expense-reversal-' . $id,
                    'session_id' => $session['id'],
                    'amount' => $expense['amount'],
                    'source_id' => $id,
                    'reason' => 'Cash refund for reversed expense ' . $expense['reference'] . ': ' . $reason,
                    'created_by' => $actor['id'],
                ]);
            }
            $this->db->prepare(
                "UPDATE expenses SET status = 'reversed', reversed_at = UTC_TIMESTAMP(),
                    reversed_by = :reversed_by, reversal_reason = :reason WHERE id = :id"
            )->execute(['reversed_by' => $actor['id'], 'reason' => $reason, 'id' => $id]);
            $reversalReference = $this->reference('REV');
            $this->db->prepare(
                'INSERT INTO reversals (source_type, source_id, reference, reason, reversed_by)
                 VALUES (\'expense\', :source_id, :reference, :reason, :user_id)'
            )->execute([
                'source_id' => $id,
                'reference' => $reversalReference,
                'reason' => $reason,
                'user_id' => $actor['id'],
            ]);
            Audit::record(
                $this->db,
                $this->requestId,
                $actor['id'],
                'expenses.reverse',
                'expense',
                $id,
                $expense['reference'],
                $reason
            );
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return [
            'expense' => $this->expenseById($id),
            'reversalReference' => $reversalReference,
        ];
    }

    private function listStockCounts(): array
    {
        Auth::requirePermission($this->db, 'products.read');
        [$limit, $offset] = $this->page();
        $query = $this->db->prepare(
            'SELECT c.id, c.reference, c.status, c.reason, c.created_at, u.full_name AS created_by,
                    COUNT(l.id) AS line_count
             FROM stock_counts c JOIN users u ON u.id = c.created_by
             LEFT JOIN stock_count_lines l ON l.count_id = c.id
             GROUP BY c.id ORDER BY c.created_at DESC, c.id DESC LIMIT :limit OFFSET :offset'
        );
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return ['items' => $query->fetchAll(), 'pagination' => ['limit' => $limit, 'offset' => $offset]];
    }

    private function createStockCount(): array
    {
        $actor = Auth::requirePermission($this->db, 'stock.count');
        Auth::verifyCsrf();
        $body = $this->body();
        $key = $this->idempotencyKey($body);
        $existing = $this->db->prepare('SELECT id FROM stock_counts WHERE idempotency_key = :key');
        $existing->execute(['key' => $key]);
        if ($id = $existing->fetchColumn()) {
            return ['stockCount' => $this->stockCountById((int) $id), 'duplicate' => true];
        }
        $reason = $this->requiredText($body, 'reason', 'Reason', 500);
        $counts = $body['items'] ?? null;
        if (!is_array($counts) || $counts === [] || count($counts) > 250) {
            throw new HttpException(422, 'validation_failed', 'A stock count must contain between 1 and 250 products.');
        }
        $normalized = [];
        foreach ($counts as $line) {
            if (!is_array($line)) {
                throw new HttpException(422, 'validation_failed', 'Each stock-count line needs a product and counted quantity.');
            }
            $productId = $this->positiveInteger($line['productId'] ?? null, 'productId');
            if (isset($normalized[$productId])) {
                throw new HttpException(422, 'validation_failed', 'A product may appear only once in a stock count.');
            }
            $normalized[$productId] = $this->quantityInput($line['countedQuantity'] ?? null, 'countedQuantity', true);
        }
        ksort($normalized);
        $reference = $this->reference('COUNT');
        $this->db->beginTransaction();
        try {
            $this->db->prepare(
                'INSERT INTO stock_counts (reference, idempotency_key, status, reason, created_by)
                 VALUES (:reference, :key, \'pending\', :reason, :created_by)'
            )->execute(['reference' => $reference, 'key' => $key, 'reason' => $reason, 'created_by' => $actor['id']]);
            $id = (int) $this->db->lastInsertId();
            foreach ($normalized as $productId => $countedQuantity) {
                $this->lockProduct((int) $productId);
                $this->assertStockRow((int) $productId);
                $stock = $this->lockStock((int) $productId);
                $systemMilli = $this->quantityMinor((string) $stock['quantity']);
                $countedMilli = $this->quantityMinor($countedQuantity);
                $variance = ($countedMilli - $systemMilli) / 1000;
                $this->db->prepare(
                    'INSERT INTO stock_count_lines
                        (count_id, product_id, system_quantity, counted_quantity, variance)
                     VALUES (:count_id, :product_id, :system_quantity, :counted_quantity, :variance)'
                )->execute([
                    'count_id' => $id,
                    'product_id' => $productId,
                    'system_quantity' => $stock['quantity'],
                    'counted_quantity' => $countedQuantity,
                    'variance' => number_format($variance, 3, '.', ''),
                ]);
            }
            Audit::record($this->db, $this->requestId, $actor['id'], 'stock_count.create', 'stock_count', $id, $reference, $reason);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['stockCount' => $this->stockCountById($id), 'duplicate' => false];
    }

    private function reviewStockCount(int $id): array
    {
        $actor = Auth::requirePermission($this->db, 'stock.approve');
        Auth::verifyCsrf();
        $body = $this->body();
        $decision = $body['decision'] ?? null;
        if (!in_array($decision, ['approve', 'reject'], true)) {
            throw new HttpException(422, 'validation_failed', 'Choose approve or reject.');
        }
        $note = $this->requiredText($body, 'note', 'Review note', 500);
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare('SELECT * FROM stock_counts WHERE id = :id FOR UPDATE');
            $query->execute(['id' => $id]);
            $count = $query->fetch();
            if (!$count || $count['status'] !== 'pending') {
                throw new HttpException(409, 'stock_count_not_reviewable', 'This stock count is not waiting for review.');
            }
            $lines = $this->db->prepare(
                'SELECT * FROM stock_count_lines WHERE count_id = :id ORDER BY product_id FOR UPDATE'
            );
            $lines->execute(['id' => $id]);
            foreach ($lines->fetchAll() as $line) {
                $this->lockProduct((int) $line['product_id']);
                $this->assertStockRow((int) $line['product_id']);
                $currentStock = $this->lockStock((int) $line['product_id']);
                if ($decision === 'approve' && $this->quantityMinor((string) $currentStock['quantity'])
                    !== $this->quantityMinor((string) $line['system_quantity'])) {
                    throw new HttpException(
                        409,
                        'stock_changed_since_count',
                        'Stock changed after this count was recorded. Create a fresh count before approving adjustments.'
                    );
                }
                if ($decision === 'approve' && (float) $line['variance'] !== 0.0) {
                    $this->db->prepare(
                        'UPDATE stock_balances SET quantity = :quantity WHERE product_id = :id'
                    )->execute(['quantity' => $line['counted_quantity'], 'id' => $line['product_id']]);
                    $product = $this->productById((int) $line['product_id']);
                    $this->addStockMovement(
                        (int) $line['product_id'],
                        (float) $line['variance'],
                        'count_adjustment',
                        'stock_count',
                        $id,
                        (int) $actor['id'],
                        $note . ' — ' . $count['reason'],
                        $this->moneyInput($product['average_cost'], 'averageCost')
                    );
                }
            }
            $status = $decision === 'approve' ? 'approved' : 'rejected';
            $this->db->prepare(
                'UPDATE stock_counts SET status = :status, reviewed_by = :reviewed_by,
                    reviewed_at = UTC_TIMESTAMP(), review_note = :note WHERE id = :id'
            )->execute(['status' => $status, 'reviewed_by' => $actor['id'], 'note' => $note, 'id' => $id]);
            Audit::record($this->db, $this->requestId, $actor['id'], 'stock_count.review', 'stock_count', $id, $count['reference'], $note, ['decision' => $decision]);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['stockCount' => $this->stockCountById($id)];
    }

    private function getStockCount(int $id): array
    {
        Auth::requirePermission($this->db, 'products.read');
        return ['stockCount' => $this->stockCountById($id)];
    }

    private function createStockAdjustment(): array
    {
        $actor = Auth::requirePermission($this->db, 'stock.adjust');
        Auth::verifyCsrf();
        $body = $this->body();
        $productId = $this->positiveInteger($body['productId'] ?? null, 'productId');
        $type = $body['type'] ?? null;
        if (!in_array($type, ['adjustment', 'loss'], true)) {
            throw new HttpException(422, 'validation_failed', 'Choose adjustment or loss.');
        }
        $quantity = $this->quantityInput($body['quantity'] ?? null, 'quantity');
        $direction = $body['direction'] ?? null;
        if (!in_array($direction, ['increase', 'decrease'], true)) {
            throw new HttpException(422, 'validation_failed', 'Choose whether stock is being increased or decreased.');
        }
        if ($type === 'loss' && $direction !== 'decrease') {
            throw new HttpException(422, 'validation_failed', 'A stock loss must decrease inventory.');
        }
        $reason = $this->requiredText($body, 'reason', 'Reason', 500);
        $this->db->beginTransaction();
        try {
            $product = $this->lockProduct($productId);
            $this->assertStockRow($productId);
            $stock = $this->lockStock($productId);
            $quantityMilli = $this->quantityMinor($quantity);
            $currentMilli = $this->quantityMinor((string) $stock['quantity']);
            if ($direction === 'decrease' && $quantityMilli > $currentMilli) {
                throw new HttpException(409, 'insufficient_stock', 'The stock adjustment cannot reduce inventory below zero.');
            }
            $delta = $direction === 'increase' ? $quantityMilli : -$quantityMilli;
            $this->db->prepare('UPDATE stock_balances SET quantity = quantity + :quantity WHERE product_id = :id')
                ->execute([
                    'quantity' => number_format($delta / 1000, 3, '.', ''),
                    'id' => $productId,
                ]);
            $reference = $this->reference($type === 'loss' ? 'LOSS' : 'ADJ');
            $this->addStockMovement(
                $productId,
                $delta / 1000,
                $type === 'loss' ? 'loss' : 'manual_adjustment',
                'stock_adjustment',
                null,
                (int) $actor['id'],
                $reason
            );
            Audit::record(
                $this->db,
                $this->requestId,
                $actor['id'],
                'stock.' . $type,
                'product',
                $productId,
                $reference,
                $reason,
                [
                    'before' => $stock['quantity'],
                    'after' => number_format(($currentMilli + $delta) / 1000, 3, '.', ''),
                    'unit' => $product['unit'],
                ]
            );
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return [
            'reference' => $reference,
            'product' => $this->productById($productId),
            'movementType' => $type,
        ];
    }

    private function salesReport(): array
    {
        Auth::requirePermission($this->db, 'reports.sales');
        [$from, $to] = $this->reportRange();
        $summary = $this->db->prepare(
            "SELECT COUNT(*) AS sale_count, COALESCE(SUM(total), 0) AS total_sales,
                    COALESCE(SUM(discount), 0) AS total_discounts,
                    COALESCE(SUM(tax), 0) AS total_tax
             FROM sales WHERE status = 'posted' AND DATE(created_at) BETWEEN :from_date AND :to_date"
        );
        $summary->execute(['from_date' => $from, 'to_date' => $to]);
        $summaryData = $summary->fetch();
        $byProduct = $this->db->prepare(
            "SELECT l.product_id, l.product_code, l.product_name, l.unit,
                    SUM(l.quantity) AS quantity_sold, SUM(l.line_total) AS gross_sales
             FROM sale_lines l JOIN sales s ON s.id = l.sale_id
             WHERE s.status = 'posted' AND DATE(s.created_at) BETWEEN :from_date AND :to_date
             GROUP BY l.product_id, l.product_code, l.product_name, l.unit
             ORDER BY gross_sales DESC LIMIT 100"
        );
        $byProduct->execute(['from_date' => $from, 'to_date' => $to]);
        $byCashier = $this->db->prepare(
            "SELECT u.id, u.full_name, COUNT(s.id) AS sale_count, COALESCE(SUM(s.total), 0) AS total_sales
             FROM sales s JOIN users u ON u.id = s.cashier_id
             WHERE s.status = 'posted' AND DATE(s.created_at) BETWEEN :from_date AND :to_date
             GROUP BY u.id, u.full_name ORDER BY total_sales DESC"
        );
        $byCashier->execute(['from_date' => $from, 'to_date' => $to]);
        $byMethod = $this->db->prepare(
            "SELECT p.method, SUM(p.amount) AS amount
             FROM sale_payments p JOIN sales s ON s.id = p.sale_id
             WHERE s.status = 'posted' AND DATE(s.created_at) BETWEEN :from_date AND :to_date
             GROUP BY p.method ORDER BY p.method"
        );
        $byMethod->execute(['from_date' => $from, 'to_date' => $to]);
        return [
            'currency' => $this->setting('currency_code', 'UGX'),
            'from' => $from,
            'to' => $to,
            'summary' => $summaryData,
            'byProduct' => $byProduct->fetchAll(),
            'byCashier' => $byCashier->fetchAll(),
            'byPaymentMethod' => $byMethod->fetchAll(),
        ];
    }

    private function stockReport(): array
    {
        Auth::requirePermission($this->db, 'reports.stock');
        $items = $this->db->query(
            'SELECT p.id AS product_id, p.code, p.name, p.unit, p.average_cost, p.selling_price,
                    p.reorder_level, COALESCE(b.quantity, 0) AS quantity_on_hand,
                    COALESCE(b.quantity, 0) * p.average_cost AS stock_value,
                    CASE WHEN COALESCE(b.quantity, 0) <= p.reorder_level THEN 1 ELSE 0 END AS is_low_stock
             FROM products p LEFT JOIN stock_balances b ON b.product_id = p.id
             WHERE p.archived_at IS NULL
             ORDER BY is_low_stock DESC, p.name'
        )->fetchAll();
        $valueMinor = 0;
        foreach ($items as $item) {
            $valueMinor += (int) round(
                $this->quantityMinor((string) $item['quantity_on_hand'])
                * $this->moneyInput($item['average_cost'], 'averageCost') / 1000
            );
        }
        return [
            'currency' => $this->setting('currency_code', 'UGX'),
            'items' => $items,
            'summary' => [
                'productCount' => count($items),
                'lowStockCount' => count(array_filter($items, static fn(array $item): bool => (bool) $item['is_low_stock'])),
                'stockValue' => $this->moneyString($valueMinor),
            ],
        ];
    }

    private function stockMovementReport(): array
    {
        Auth::requirePermission($this->db, 'reports.stock_movements');
        [$limit, $offset] = $this->page();
        $conditions = [];
        $parameters = [];
        if (isset($_GET['productId']) && $_GET['productId'] !== '') {
            $conditions[] = 'm.product_id = :product_id';
            $parameters['product_id'] = $this->positiveInteger($_GET['productId'], 'productId');
        }
        if (isset($_GET['type']) && $_GET['type'] !== '') {
            $type = trim((string) $_GET['type']);
            if (!in_array($type, ['receipt', 'receipt_reversal', 'sale', 'sale_reversal', 'count_adjustment', 'loss', 'manual_adjustment'], true)) {
                throw new HttpException(422, 'validation_failed', 'Choose a supported stock movement type.');
            }
            $conditions[] = 'm.movement_type = :movement_type';
            $parameters['movement_type'] = $type;
        }
        [$from, $to] = $this->reportRange();
        $conditions[] = 'DATE(m.created_at) BETWEEN :from_date AND :to_date';
        $parameters['from_date'] = $from;
        $parameters['to_date'] = $to;
        $where = ' WHERE ' . implode(' AND ', $conditions);
        $query = $this->db->prepare(
            'SELECT m.id, m.product_id, p.name AS product, p.code, p.unit, m.quantity_delta,
                    m.unit_cost, m.movement_type, m.reference_type, m.reference_id,
                    m.reason, u.full_name AS actor, m.created_at
             FROM stock_movements m JOIN products p ON p.id = m.product_id
             JOIN users u ON u.id = m.created_by' . $where
            . ' ORDER BY m.created_at DESC, m.id DESC LIMIT :limit OFFSET :offset'
        );
        foreach ($parameters as $key => $value) {
            $query->bindValue(':' . $key, $value);
        }
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return [
            'from' => $from,
            'to' => $to,
            'items' => $query->fetchAll(),
            'pagination' => ['limit' => $limit, 'offset' => $offset],
        ];
    }

    private function creditReport(): array
    {
        Auth::requirePermission($this->db, 'reports.credit');
        [$limit, $offset] = $this->page();
        $query = $this->db->prepare(
            'SELECT c.id, c.name, c.phone, a.credit_limit,
                    COALESCE(SUM(l.amount), 0) AS outstanding_balance,
                    a.credit_limit - COALESCE(SUM(l.amount), 0) AS available_credit,
                    MAX(l.created_at) AS latest_activity
             FROM customers c JOIN credit_accounts a ON a.customer_id = c.id
             LEFT JOIN credit_ledger l ON l.customer_id = c.id
             WHERE c.is_active = 1 AND a.is_active = 1
             GROUP BY c.id ORDER BY outstanding_balance DESC, c.name
             LIMIT :limit OFFSET :offset'
        );
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        return [
            'currency' => $this->setting('currency_code', 'UGX'),
            'items' => $query->fetchAll(),
            'pagination' => ['limit' => $limit, 'offset' => $offset],
        ];
    }

    private function financeReport(): array
    {
        Auth::requirePermission($this->db, 'reports.finance');
        [$from, $to] = $this->reportRange();
        $credit = $this->db->query(
            'SELECT c.id, c.name, a.credit_limit, COALESCE(SUM(l.amount), 0) AS outstanding_balance
             FROM customers c JOIN credit_accounts a ON a.customer_id = c.id
             LEFT JOIN credit_ledger l ON l.customer_id = c.id
             WHERE c.is_active = 1 GROUP BY c.id ORDER BY outstanding_balance DESC'
        )->fetchAll();
        $expenses = $this->db->prepare(
            "SELECT category, COUNT(*) AS expense_count, SUM(amount) AS total
             FROM expenses WHERE status = 'approved' AND expense_date BETWEEN :from_date AND :to_date
             GROUP BY category ORDER BY total DESC"
        );
        $expenses->execute(['from_date' => $from, 'to_date' => $to]);
        $sessions = $this->db->prepare(
            "SELECT COUNT(*) AS session_count,
                    COALESCE(SUM(variance), 0) AS total_variance,
                    SUM(CASE WHEN status = 'pending_review' THEN 1 ELSE 0 END) AS pending_review_count
             FROM cash_sessions WHERE DATE(opened_at) BETWEEN :from_date AND :to_date"
        );
        $sessions->execute(['from_date' => $from, 'to_date' => $to]);
        return [
            'currency' => $this->setting('currency_code', 'UGX'),
            'from' => $from,
            'to' => $to,
            'creditAccounts' => $credit,
            'expensesByCategory' => $expenses->fetchAll(),
            'cashSessions' => $sessions->fetch(),
        ];
    }

    private function auditHistory(): array
    {
        Auth::requirePermission($this->db, 'audit.read');
        [$limit, $offset] = $this->page();
        $conditions = [];
        $parameters = [];
        foreach (['userId' => 'user_id', 'action' => 'action', 'entityType' => 'entity_type', 'reference' => 'reference'] as $queryKey => $column) {
            $value = trim((string) ($_GET[$queryKey] ?? ''));
            if ($value !== '') {
                $conditions[] = 'a.' . $column . ' = :' . $column;
                $parameters[$column] = $value;
            }
        }
        foreach (['from' => 'from_date', 'to' => 'to_date'] as $queryKey => $parameterKey) {
            if (isset($_GET[$queryKey]) && $_GET[$queryKey] !== '') {
                $date = $this->dateInput($_GET[$queryKey]);
                $conditions[] = 'DATE(a.created_at) ' . ($queryKey === 'from' ? '>=' : '<=') . ' :' . $parameterKey;
                $parameters[$parameterKey] = $date;
            }
        }
        $where = $conditions === [] ? '' : ' WHERE ' . implode(' AND ', $conditions);
        $sql = 'SELECT a.id, a.user_id, u.full_name AS user_name, a.action, a.entity_type, a.entity_id,
                       a.reference, a.reason, a.changes_json, a.request_id, a.created_at
                FROM audit_events a LEFT JOIN users u ON u.id = a.user_id' . $where
            . ' ORDER BY a.created_at DESC, a.id DESC LIMIT :limit OFFSET :offset';
        $query = $this->db->prepare($sql);
        foreach ($parameters as $key => $value) {
            $query->bindValue(':' . $key, $value);
        }
        $query->bindValue(':limit', $limit, PDO::PARAM_INT);
        $query->bindValue(':offset', $offset, PDO::PARAM_INT);
        $query->execute();
        $items = $query->fetchAll();
        foreach ($items as &$item) {
            $item['changes'] = $item['changes_json'] === null ? null : json_decode($item['changes_json'], true);
            unset($item['changes_json']);
        }
        unset($item);
        return ['items' => $items, 'pagination' => ['limit' => $limit, 'offset' => $offset]];
    }

    private function traceTransaction(): array
    {
        Auth::requirePermission($this->db, 'trace.read');
        $reference = trim((string) ($_GET['reference'] ?? ''));
        if ($reference === '' || strlen($reference) > 100) {
            throw new HttpException(422, 'validation_failed', 'Enter a transaction ID or business reference.');
        }
        $sources = [
            ['type' => 'sale', 'sql' => 'SELECT id, reference, status, created_at, cash_session_id, customer_id FROM sales WHERE reference = :reference OR id = :id'],
            ['type' => 'goods_receipt', 'sql' => 'SELECT id, reference, status, received_at AS created_at FROM goods_receipts WHERE reference = :reference OR id = :id'],
            ['type' => 'cash_session', 'sql' => 'SELECT id, reference, status, opened_at AS created_at FROM cash_sessions WHERE reference = :reference OR id = :id'],
            ['type' => 'expense', 'sql' => 'SELECT id, reference, status, created_at FROM expenses WHERE reference = :reference OR id = :id'],
            ['type' => 'credit_payment', 'sql' => 'SELECT id, reference, \'posted\' AS status, created_at FROM credit_payments WHERE reference = :reference OR id = :id'],
            ['type' => 'stock_count', 'sql' => 'SELECT id, reference, status, created_at FROM stock_counts WHERE reference = :reference OR id = :id'],
        ];
        $numericId = ctype_digit($reference) ? (int) $reference : 0;
        $matches = [];
        foreach ($sources as $source) {
            $query = $this->db->prepare($source['sql']);
            $query->execute(['reference' => $reference, 'id' => $numericId]);
            foreach ($query->fetchAll() as $row) {
                $matches[] = ['type' => $source['type'], ...$row];
            }
        }
        $reversalQuery = $this->db->prepare(
            'SELECT id, source_type, source_id, reference, reason, reversed_by, created_at
             FROM reversals WHERE reference = :reference OR source_id = :numeric_id'
        );
        $numericId = ctype_digit($reference) ? (int) $reference : 0;
        $reversalQuery->execute(['reference' => $reference, 'numeric_id' => $numericId]);
        $reversals = $reversalQuery->fetchAll();
        foreach ($reversals as $reversal) {
            $matches[] = ['type' => 'reversal', ...$reversal];
            if ($reversal['reference'] !== $reference) {
                $sourceType = $reversal['source_type'];
                if ($sourceType === 'sale' || $sourceType === 'goods_receipt') {
                    $table = $sourceType === 'sale' ? 'sales' : 'goods_receipts';
                    $sourceSelect = $sourceType === 'sale'
                        ? 'SELECT id, reference, status, created_at, cash_session_id, customer_id'
                        : 'SELECT id, reference, status, created_at';
                    $sourceQuery = $this->db->prepare("{$sourceSelect} FROM {$table} WHERE id = :id");
                    $sourceQuery->execute(['id' => $reversal['source_id']]);
                    if ($row = $sourceQuery->fetch()) {
                        $matches[] = ['type' => $sourceType, ...$row];
                    }
                }
            }
        }
        if ($matches === []) {
            throw new HttpException(404, 'trace_not_found', 'No transaction was found for that reference.');
        }
        foreach ($matches as &$match) {
            if ($match['type'] === 'sale') {
                $lines = $this->db->prepare(
                    'SELECT product_id, product_code, product_name, unit, quantity, unit_price, line_total
                     FROM sale_lines WHERE sale_id = :id ORDER BY id'
                );
                $lines->execute(['id' => $match['id']]);
                $match['items'] = $lines->fetchAll();
                $payments = $this->db->prepare('SELECT method, amount, reference FROM sale_payments WHERE sale_id = :id');
                $payments->execute(['id' => $match['id']]);
                $match['payments'] = $payments->fetchAll();
                $movementQuery = $this->db->prepare(
                    'SELECT m.id, m.quantity_delta, p.unit AS unit, m.movement_type,
                            m.reason, m.created_at, u.full_name AS actor
                     FROM stock_movements m JOIN products p ON p.id = m.product_id
                     JOIN users u ON u.id = m.created_by
                     WHERE m.reference_type = \'sale\' AND m.reference_id = :id
                     ORDER BY m.id'
                );
                $movementQuery->execute(['id' => $match['id']]);
                $match['stockMovements'] = $movementQuery->fetchAll();
                $sessionQuery = $this->db->prepare(
                    'SELECT id, reference, status, opening_float, expected_cash, counted_cash, variance
                     FROM cash_sessions WHERE id = :id'
                );
                $sessionQuery->execute(['id' => $match['cash_session_id'] ?? 0]);
                $match['cashSession'] = $sessionQuery->fetch() ?: null;
                if ($match['customer_id'] !== null) {
                    $ledger = $this->db->prepare(
                        'SELECT entry_type, amount, payment_reference, note, created_at
                         FROM credit_ledger WHERE customer_id = :customer_id AND sale_id = :sale_id
                         ORDER BY id'
                    );
                    $ledger->execute(['customer_id' => $match['customer_id'], 'sale_id' => $match['id']]);
                    $match['creditLedger'] = $ledger->fetchAll();
                }
            } elseif ($match['type'] === 'goods_receipt') {
                $lines = $this->db->prepare(
                    'SELECT l.product_id, p.code, p.name, p.unit, l.quantity, l.unit_cost
                     FROM goods_receipt_lines l JOIN products p ON p.id = l.product_id
                     WHERE l.receipt_id = :id ORDER BY l.id'
                );
                $lines->execute(['id' => $match['id']]);
                $match['items'] = $lines->fetchAll();
                $movementQuery = $this->db->prepare(
                    'SELECT m.id, p.name AS product, p.unit, m.quantity_delta, m.unit_cost,
                            m.movement_type, m.reason, m.created_at
                     FROM stock_movements m JOIN products p ON p.id = m.product_id
                     WHERE m.reference_type = \'goods_receipt\' AND m.reference_id = :id
                     ORDER BY m.id'
                );
                $movementQuery->execute(['id' => $match['id']]);
                $match['stockMovements'] = $movementQuery->fetchAll();
            } elseif ($match['type'] === 'cash_session') {
                $movements = $this->db->prepare(
                    'SELECT id, movement_type, amount, source_type, source_id, reason, created_at
                     FROM cash_movements WHERE session_id = :id ORDER BY id'
                );
                $movements->execute(['id' => $match['id']]);
                $match['cashMovements'] = $movements->fetchAll();
                $payments = $this->db->prepare(
                    'SELECT p.sale_id, s.reference AS sale_reference, p.method, p.amount
                     FROM sale_payments p JOIN sales s ON s.id = p.sale_id
                     WHERE s.cash_session_id = :id ORDER BY p.id'
                );
                $payments->execute(['id' => $match['id']]);
                $match['salePayments'] = $payments->fetchAll();
            } elseif ($match['type'] === 'credit_payment') {
                $allocationQuery = $this->db->prepare(
                    'SELECT a.sale_id, s.reference AS sale_reference, a.amount
                     FROM credit_payment_allocations a JOIN sales s ON s.id = a.sale_id
                     WHERE a.payment_id = :id'
                );
                $allocationQuery->execute(['id' => $match['id']]);
                $match['allocations'] = $allocationQuery->fetchAll();
            }
        }
        unset($match);
        $audit = $this->db->prepare(
            'SELECT id, action, entity_type, entity_id, reason, request_id, created_at
             FROM audit_events WHERE reference = :reference ORDER BY id'
        );
        $audit->execute(['reference' => $reference]);
        $auditEvents = $audit->fetchAll();
        return [
            'query' => $reference,
            'complete' => false,
            'completeness' => 'available_links',
            'message' => 'The API returns linked records that are available. Absence of a linked event is not proof that no related external or historical record exists.',
            'events' => $matches,
            'auditEvents' => $auditEvents,
        ];
    }

    private function changePassword(): array
    {
        $user = Auth::user($this->db);
        Auth::verifyCsrf();
        $body = $this->body();
        $current = $body['currentPassword'] ?? null;
        $next = $body['newPassword'] ?? null;
        if (!is_string($current) || !is_string($next) || strlen($next) < 12 || strlen($next) > 200) {
            throw new HttpException(422, 'validation_failed', 'Enter your current password and a new password of at least 12 characters.');
        }
        $query = $this->db->prepare('SELECT password_hash FROM users WHERE id = :id');
        $query->execute(['id' => $user['id']]);
        $hash = $query->fetchColumn();
        if (!is_string($hash) || !password_verify($current, $hash)) {
            throw new HttpException(422, 'current_password_incorrect', 'The current password is incorrect.');
        }
        $this->db->beginTransaction();
        try {
            $this->db->prepare(
                'UPDATE users SET password_hash = :password_hash, password_changed_at = UTC_TIMESTAMP() WHERE id = :id'
            )->execute(['password_hash' => password_hash($next, PASSWORD_DEFAULT), 'id' => $user['id']]);
            if ($user['auth_token_id'] !== null) {
                $this->db->prepare(
                    'UPDATE auth_tokens SET revoked_at = UTC_TIMESTAMP()
                     WHERE user_id = :user_id AND id <> :current_id AND revoked_at IS NULL'
                )->execute(['user_id' => $user['id'], 'current_id' => $user['auth_token_id']]);
            } else {
                $this->db->prepare(
                    'UPDATE auth_tokens SET revoked_at = UTC_TIMESTAMP()
                     WHERE user_id = :user_id AND revoked_at IS NULL'
                )->execute(['user_id' => $user['id']]);
            }
            $token = Auth::rotateMobileToken($this->db, $user);
            Audit::record($this->db, $this->requestId, $user['id'], 'auth.change_password', 'user', $user['id']);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['message' => 'Password changed.', 'token' => $token];
    }

    private function requestPasswordReset(): array
    {
        $this->verifyPublicMutation();
        $body = $this->body();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
            throw new HttpException(422, 'validation_failed', 'Enter a valid email address.');
        }

        $message = 'If an active account uses that email address and email delivery is configured, a password reset link will be sent.';
        $fingerprint = hash_hmac(
            'sha256',
            'password-reset-ip|' . (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'),
            environment('APP_KEY', 'local-development-key')
        );
        if (!$this->allowPasswordResetRequest($fingerprint)) {
            return ['message' => $message];
        }

        $query = $this->db->prepare(
            'SELECT id, full_name, email FROM users WHERE email = :email AND is_active = 1 LIMIT 1'
        );
        $query->execute(['email' => $email]);
        $user = $query->fetch();
        if ($user === false) {
            return ['message' => $message];
        }

        $recent = $this->db->prepare(
            'SELECT COUNT(*) FROM password_reset_tokens
             WHERE user_id = :user_id AND created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)'
        );
        $recent->execute(['user_id' => $user['id']]);
        if ((int) $recent->fetchColumn() >= 3) {
            return ['message' => $message];
        }

        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);
        $this->db->beginTransaction();
        try {
            $this->db->prepare(
                'UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP()
                 WHERE user_id = :user_id AND used_at IS NULL'
            )->execute(['user_id' => $user['id']]);
            $this->db->prepare(
                'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
                 VALUES (:user_id, :token_hash, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))'
            )->execute(['user_id' => $user['id'], 'token_hash' => $tokenHash]);
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }

        try {
            $webUrl = environment('APP_WEB_URL');
            $parts = $webUrl === null ? false : parse_url($webUrl);
            if (!is_array($parts) || !in_array($parts['scheme'] ?? '', ['http', 'https'], true)
                || empty($parts['host']) || isset($parts['user']) || isset($parts['pass'])) {
                throw new RuntimeException('APP_WEB_URL must be an absolute HTTP or HTTPS browser URL.');
            }
            $resetUrl = rtrim($webUrl, '/') . '/reset-password#token=' . rawurlencode($token);
            Mailer::sendPasswordResetLink((string) $user['email'], (string) $user['full_name'], $resetUrl);
        } catch (Throwable $exception) {
            $this->db->prepare(
                'UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE token_hash = :token_hash'
            )->execute(['token_hash' => $tokenHash]);
            error_log(sprintf(
                '[%s] Password reset email delivery failed: %s',
                $this->requestId,
                $exception->getMessage()
            ));
        }

        return ['message' => $message];
    }

    private function allowPasswordResetRequest(string $fingerprint): bool
    {
        $this->db->beginTransaction();
        try {
            $this->db->exec(
                'DELETE FROM password_reset_attempts
                 WHERE window_started_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)'
            );
            $this->db->prepare(
                'INSERT INTO password_reset_attempts (fingerprint, attempt_count, window_started_at)
                 VALUES (:fingerprint, 0, UTC_TIMESTAMP())
                 ON DUPLICATE KEY UPDATE fingerprint = VALUES(fingerprint)'
            )->execute(['fingerprint' => $fingerprint]);
            $query = $this->db->prepare(
                'SELECT attempt_count, window_started_at,
                    CASE WHEN window_started_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)
                         THEN 1 ELSE 0 END AS window_expired
                 FROM password_reset_attempts
                 WHERE fingerprint = :fingerprint FOR UPDATE'
            );
            $query->execute(['fingerprint' => $fingerprint]);
            $attempt = $query->fetch();
            if ($attempt === false) {
                throw new RuntimeException('Password reset rate-limit record could not be loaded.');
            }
            $expired = (bool) $attempt['window_expired'];
            $count = $expired ? 1 : min(11, (int) $attempt['attempt_count'] + 1);
            $this->db->prepare(
                'UPDATE password_reset_attempts SET attempt_count = :count,
                    window_started_at = :window_started_at WHERE fingerprint = :fingerprint'
            )->execute([
                'count' => $count,
                'window_started_at' => $expired ? gmdate('Y-m-d H:i:s') : $attempt['window_started_at'],
                'fingerprint' => $fingerprint,
            ]);
            $this->db->commit();
            return $count <= 10;
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
    }

    private function confirmPasswordReset(): array
    {
        $this->verifyPublicMutation();
        $body = $this->body();
        $token = $body['token'] ?? null;
        $password = $body['newPassword'] ?? null;
        if (!is_string($token) || preg_match('/^[a-f0-9]{64}$/i', $token) !== 1) {
            throw new HttpException(422, 'invalid_reset_token', 'This password reset link is invalid or has expired.');
        }
        if (!is_string($password) || strlen($password) < 12 || strlen($password) > 200) {
            throw new HttpException(422, 'validation_failed', 'Choose a password between 12 and 200 characters.');
        }

        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare(
                'SELECT t.id, t.user_id FROM password_reset_tokens t
                 JOIN users u ON u.id = t.user_id
                 WHERE t.token_hash = :token_hash AND t.used_at IS NULL
                   AND t.expires_at > UTC_TIMESTAMP() AND u.is_active = 1
                 LIMIT 1 FOR UPDATE'
            );
            $query->execute(['token_hash' => hash('sha256', strtolower($token))]);
            $reset = $query->fetch();
            if ($reset === false) {
                throw new HttpException(422, 'invalid_reset_token', 'This password reset link is invalid or has expired.');
            }
            $userId = (int) $reset['user_id'];
            $this->db->prepare(
                'UPDATE users SET password_hash = :password_hash, password_changed_at = UTC_TIMESTAMP()
                 WHERE id = :user_id'
            )->execute([
                'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                'user_id' => $userId,
            ]);
            $this->db->prepare(
                'UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP()
                 WHERE user_id = :user_id AND used_at IS NULL'
            )->execute(['user_id' => $userId]);
            $this->db->prepare(
                'UPDATE auth_tokens SET revoked_at = UTC_TIMESTAMP()
                 WHERE user_id = :user_id AND revoked_at IS NULL'
            )->execute(['user_id' => $userId]);
            Audit::record(
                $this->db,
                $this->requestId,
                $userId,
                'auth.password_recovery',
                'user',
                $userId,
                null,
                'Password reset using a one-time email link'
            );
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }
        return ['message' => 'Your password has been reset. Sign in with your new password.'];
    }

    private function verifyPublicMutation(): void
    {
        if (strtolower((string) ($_SERVER['HTTP_X_CLIENT_TYPE'] ?? '')) !== 'mobile') {
            Auth::verifyCsrf();
        }
    }

    private function userById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT u.id, u.full_name, u.email, u.is_active, r.id AS role_id, r.name AS role
             FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = :id LIMIT 1'
        );
        $query->execute(['id' => $id]);
        $user = $query->fetch();
        if ($user === false) {
            throw new HttpException(404, 'user_not_found', 'The requested user was not found.');
        }
        return $user;
    }

    private function assertRoleExists(int $roleId): void
    {
        $query = $this->db->prepare('SELECT id FROM roles WHERE id = :id');
        $query->execute(['id' => $roleId]);
        if (!$query->fetchColumn()) {
            throw new HttpException(422, 'validation_failed', 'Choose a valid user role.', ['roleId' => 'Unknown role.']);
        }
    }

    private function assertAnotherAdministrator(int $excludedUserId): void
    {
        $query = $this->db->prepare(
            "SELECT id FROM users WHERE role_id = (SELECT id FROM roles WHERE name = 'administrator')
             AND is_active = 1 AND id <> :id FOR UPDATE"
        );
        $query->execute(['id' => $excludedUserId]);
        if (!$query->fetch()) {
            throw new HttpException(409, 'last_administrator', 'The last active administrator cannot be deactivated or demoted.');
        }
    }

    private function productById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT p.id, p.code, p.barcode, p.name, p.category_id, c.name AS category, p.unit,
                    p.average_cost, p.selling_price, p.reorder_level, p.is_active, p.archived_at,
                    COALESCE(b.quantity, 0) AS on_hand
             FROM products p
             LEFT JOIN product_categories c ON c.id = p.category_id
             LEFT JOIN stock_balances b ON b.product_id = p.id
             WHERE p.id = :id LIMIT 1'
        );
        $query->execute(['id' => $id]);
        $product = $query->fetch();
        if ($product === false) {
            throw new HttpException(404, 'product_not_found', 'The requested product was not found.');
        }
        return $product;
    }

    private function lockProduct(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT id, code, name, unit, average_cost, selling_price, is_active, archived_at
             FROM products WHERE id = :id FOR UPDATE'
        );
        $query->execute(['id' => $id]);
        $product = $query->fetch();
        if ($product === false || !(bool) $product['is_active'] || $product['archived_at'] !== null) {
            throw new HttpException(409, 'product_unavailable', 'A selected product is inactive, archived, or no longer exists.');
        }
        return $product;
    }

    private function assertCategoryExists(?int $categoryId): void
    {
        if ($categoryId === null) {
            return;
        }
        $query = $this->db->prepare('SELECT id FROM product_categories WHERE id = :id');
        $query->execute(['id' => $categoryId]);
        if (!$query->fetchColumn()) {
            throw new HttpException(422, 'validation_failed', 'Choose a valid product category.');
        }
    }

    private function supplierById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT id, name, contact_name, phone, email, address, is_active
             FROM suppliers WHERE id = :id LIMIT 1'
        );
        $query->execute(['id' => $id]);
        $supplier = $query->fetch();
        if ($supplier === false) {
            throw new HttpException(404, 'supplier_not_found', 'The requested supplier was not found.');
        }
        return $supplier;
    }

    private function assertSupplierActive(int $id): void
    {
        $supplier = $this->supplierById($id);
        if (!(bool) $supplier['is_active']) {
            throw new HttpException(409, 'supplier_inactive', 'This supplier is inactive.');
        }
    }

    private function assertStockRow(int $productId): void
    {
        $this->db->prepare(
            'INSERT INTO stock_balances (product_id, location_id, quantity)
             SELECT :product_id, id, 0 FROM inventory_locations
             WHERE name = \'Hospital Shop\' AND is_active = 1
             ON DUPLICATE KEY UPDATE product_id = VALUES(product_id)'
        )->execute(['product_id' => $productId]);
    }

    private function lockStock(int $productId): array
    {
        $query = $this->db->prepare(
            'SELECT quantity FROM stock_balances WHERE product_id = :id FOR UPDATE'
        );
        $query->execute(['id' => $productId]);
        $stock = $query->fetch();
        if ($stock === false) {
            throw new RuntimeException('Inventory balance row is missing after initialization.');
        }
        return $stock;
    }

    private function addStockMovement(
        int $productId,
        float $quantityDelta,
        string $movementType,
        string $referenceType,
        ?int $referenceId,
        int $userId,
        string $reason,
        ?int $unitCostMinor = null
    ): void {
        $cost = $unitCostMinor ?? $this->moneyInput($this->productById($productId)['average_cost'], 'averageCost');
        $this->db->prepare(
            'INSERT INTO stock_movements
                (product_id, quantity_delta, unit_cost, movement_type, reference_type, reference_id, reason, created_by)
             VALUES
                (:product_id, :quantity_delta, :unit_cost, :movement_type, :reference_type, :reference_id, :reason, :created_by)'
        )->execute([
            'product_id' => $productId,
            'quantity_delta' => number_format($quantityDelta, 3, '.', ''),
            'unit_cost' => $this->moneyString($cost),
            'movement_type' => $movementType,
            'reference_type' => $referenceType,
            'reference_id' => $referenceId,
            'reason' => $reason,
            'created_by' => $userId,
        ]);
    }

    private function receiptById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT r.id, r.reference, r.supplier_id, s.name AS supplier, r.invoice_reference,
                    r.received_at, r.status, u.full_name AS received_by
             FROM goods_receipts r JOIN suppliers s ON s.id = r.supplier_id
             JOIN users u ON u.id = r.created_by WHERE r.id = :id'
        );
        $query->execute(['id' => $id]);
        $receipt = $query->fetch();
        if ($receipt === false) {
            throw new HttpException(404, 'receipt_not_found', 'The requested goods receipt was not found.');
        }
        $lines = $this->db->prepare(
            'SELECT l.product_id, p.code, p.name, p.unit, l.quantity, l.unit_cost
             FROM goods_receipt_lines l JOIN products p ON p.id = l.product_id
             WHERE l.receipt_id = :id ORDER BY l.id'
        );
        $lines->execute(['id' => $id]);
        $receipt['items'] = $lines->fetchAll();
        return $receipt;
    }

    private function saleById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT s.id, s.reference, s.cashier_id, u.full_name AS cashier, s.customer_id,
                    COALESCE(s.billing_name, c.name) AS customer, s.document_type, s.invoice_reference,
                    s.billing_name, s.billing_organization, s.billing_contact_name, s.billing_address,
                    s.billing_phone, s.billing_email, s.cash_session_id, s.subtotal, s.discount, s.tax, s.total,
                    s.status, s.created_at, s.reversal_reason
             FROM sales s JOIN users u ON u.id = s.cashier_id
             LEFT JOIN customers c ON c.id = s.customer_id WHERE s.id = :id'
        );
        $query->execute(['id' => $id]);
        $sale = $query->fetch();
        if ($sale === false) {
            throw new HttpException(404, 'sale_not_found', 'The requested sale was not found.');
        }
        $lines = $this->db->prepare(
            'SELECT product_id, product_code, product_name, unit, quantity, unit_price, unit_cost, line_total
             FROM sale_lines WHERE sale_id = :id ORDER BY id'
        );
        $lines->execute(['id' => $id]);
        $sale['items'] = $lines->fetchAll();
        $payments = $this->db->prepare(
            'SELECT method, amount, reference FROM sale_payments WHERE sale_id = :id ORDER BY id'
        );
        $payments->execute(['id' => $id]);
        $sale['payments'] = $payments->fetchAll();
        $sale['currency'] = $this->setting('currency_code', 'UGX');
        return $sale;
    }

    private function openSessionForUser(int $userId, bool $lock): array
    {
        $query = $this->db->prepare(
            "SELECT * FROM cash_sessions WHERE user_id = :user_id AND status = 'open' LIMIT 1"
            . ($lock ? ' FOR UPDATE' : '')
        );
        $query->execute(['user_id' => $userId]);
        $session = $query->fetch();
        if ($session === false) {
            throw new HttpException(409, 'cash_session_required', 'Open a cash session before completing this cash operation.');
        }
        return $session;
    }

    private function cashSessionById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT c.id, c.reference, c.user_id, u.full_name AS cashier, c.opened_at, c.closed_at,
                    c.opening_float, c.expected_cash, c.counted_cash, c.variance, c.status,
                    c.reviewed_by, c.reviewed_at, c.review_note
             FROM cash_sessions c JOIN users u ON u.id = c.user_id WHERE c.id = :id'
        );
        $query->execute(['id' => $id]);
        $session = $query->fetch();
        if ($session === false) {
            throw new HttpException(404, 'cash_session_not_found', 'The requested cash session was not found.');
        }
        $session['reminder_after_hours'] = (int) $this->setting('cash_session_reminder_hours', '8');
        $session['reminder_due'] = $this->cashSessionReminderDue($session, $session['reminder_after_hours']);
        return $session;
    }

    private function cashSessionReminderDue(array $session, int $reminderHours): bool
    {
        if ($session['status'] !== 'open') {
            return false;
        }
        $openedAt = strtotime((string) $session['opened_at'] . ' UTC');
        return $openedAt !== false && time() >= $openedAt + ($reminderHours * 3600);
    }

    private function expectedCash(int $sessionId, string $openingFloat): int
    {
        $query = $this->db->prepare(
            "SELECT
                COALESCE((SELECT SUM(p.amount) FROM sale_payments p
                          JOIN sales s ON s.id = p.sale_id
                          WHERE s.cash_session_id = :sale_session AND p.method = 'cash'), 0)
                + COALESCE((SELECT SUM(CASE WHEN movement_type = 'in' THEN amount ELSE -amount END)
                            FROM cash_movements WHERE session_id = :movement_session), 0)
                AS cash_change"
        );
        $query->execute(['sale_session' => $sessionId, 'movement_session' => $sessionId]);
        return $this->moneyInput($openingFloat, 'openingFloat')
            + $this->moneyInput((string) $query->fetchColumn(), 'cashChange');
    }

    private function cashMovementById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT id, session_id, movement_type, amount, source_type, source_id, reason, created_at
             FROM cash_movements WHERE id = :id'
        );
        $query->execute(['id' => $id]);
        $movement = $query->fetch();
        if ($movement === false) {
            throw new HttpException(404, 'cash_movement_not_found', 'The requested cash movement was not found.');
        }
        return $movement;
    }

    private function customerById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT c.id, c.name, c.customer_type, c.organization_name, c.contact_name,
                    c.phone, c.email, c.billing_address, c.is_active,
                    COALESCE(a.credit_limit, 0) AS credit_limit,
                    COALESCE((SELECT SUM(l.amount) FROM credit_ledger l WHERE l.customer_id = c.id), 0) AS outstanding_balance
             FROM customers c LEFT JOIN credit_accounts a ON a.customer_id = c.id WHERE c.id = :id'
        );
        $query->execute(['id' => $id]);
        $customer = $query->fetch();
        if ($customer === false) {
            throw new HttpException(404, 'customer_not_found', 'The requested customer was not found.');
        }
        return $customer;
    }

    private function assertCustomerActive(int $id): void
    {
        $customer = $this->customerById($id);
        if (!(bool) $customer['is_active']) {
            throw new HttpException(409, 'customer_inactive', 'This customer is inactive.');
        }
    }

    private function customerBalanceMinor(int $customerId): int
    {
        $query = $this->db->prepare('SELECT COALESCE(SUM(amount), 0) FROM credit_ledger WHERE customer_id = :id');
        $query->execute(['id' => $customerId]);
        return $this->moneyInput((string) $query->fetchColumn(), 'balance');
    }

    private function assertCreditAvailable(int $customerId, int $creditAmount): void
    {
        $account = $this->db->prepare(
            'SELECT a.credit_limit, a.is_active, c.is_active AS customer_active
             FROM credit_accounts a JOIN customers c ON c.id = a.customer_id
             WHERE a.customer_id = :id FOR UPDATE'
        );
        $account->execute(['id' => $customerId]);
        $row = $account->fetch();
        if ($row === false || !(bool) $row['is_active'] || !(bool) $row['customer_active']) {
            throw new HttpException(409, 'credit_account_inactive', 'This customer does not have an active credit account.');
        }
        $balance = $this->customerBalanceMinor($customerId);
        $limit = $this->moneyInput($row['credit_limit'], 'creditLimit');
        if ($balance + $creditAmount > $limit) {
            throw new HttpException(
                409,
                'credit_limit_exceeded',
                'The sale exceeds the customer’s available credit.',
                ['availableCredit' => $this->moneyString(max(0, $limit - $balance))]
            );
        }
    }

    private function creditPaymentById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT p.id, p.reference, p.customer_id, c.name AS customer, p.amount, p.method,
                    p.payment_reference, p.created_at, u.full_name AS received_by
             FROM credit_payments p JOIN customers c ON c.id = p.customer_id
             JOIN users u ON u.id = p.created_by WHERE p.id = :id'
        );
        $query->execute(['id' => $id]);
        $payment = $query->fetch();
        if ($payment === false) {
            throw new HttpException(404, 'credit_payment_not_found', 'The requested credit payment was not found.');
        }
        $allocations = $this->db->prepare(
            'SELECT a.sale_id, s.reference AS sale_reference, a.amount
             FROM credit_payment_allocations a JOIN sales s ON s.id = a.sale_id
             WHERE a.payment_id = :id'
        );
        $allocations->execute(['id' => $id]);
        $payment['allocations'] = $allocations->fetchAll();
        return $payment;
    }

    private function expenseById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT e.id, e.reference, e.category, e.amount, e.expense_date, e.description,
                    e.payment_method, e.external_reference, e.status, e.created_at,
                    r.full_name AS recorded_by, a.full_name AS approved_by
             FROM expenses e JOIN users r ON r.id = e.recorded_by
             LEFT JOIN users a ON a.id = e.approved_by WHERE e.id = :id'
        );
        $query->execute(['id' => $id]);
        $expense = $query->fetch();
        if ($expense === false) {
            throw new HttpException(404, 'expense_not_found', 'The requested expense was not found.');
        }
        return $expense;
    }

    private function stockCountById(int $id): array
    {
        $query = $this->db->prepare(
            'SELECT c.id, c.reference, c.status, c.reason, c.review_note, c.created_at,
                    u.full_name AS created_by, r.full_name AS reviewed_by
             FROM stock_counts c JOIN users u ON u.id = c.created_by
             LEFT JOIN users r ON r.id = c.reviewed_by WHERE c.id = :id'
        );
        $query->execute(['id' => $id]);
        $count = $query->fetch();
        if ($count === false) {
            throw new HttpException(404, 'stock_count_not_found', 'The requested stock count was not found.');
        }
        $lines = $this->db->prepare(
            'SELECT l.product_id, p.code, p.name, p.unit, l.system_quantity, l.counted_quantity, l.variance
             FROM stock_count_lines l JOIN products p ON p.id = l.product_id
             WHERE l.count_id = :id ORDER BY p.name'
        );
        $lines->execute(['id' => $id]);
        $count['items'] = $lines->fetchAll();
        return $count;
    }

    private function setting(string $key, string $default): string
    {
        $query = $this->db->prepare('SELECT setting_value FROM system_settings WHERE setting_key = :key');
        $query->execute(['key' => $key]);
        $value = $query->fetchColumn();
        return $value === false ? $default : (string) $value;
    }

    private function page(): array
    {
        $limitValue = $_GET['limit'] ?? 50;
        $offsetValue = $_GET['offset'] ?? 0;
        if (!ctype_digit((string) $limitValue) || !ctype_digit((string) $offsetValue)) {
            throw new HttpException(422, 'validation_failed', 'Pagination values must be non-negative integers.');
        }
        return [min(100, max(1, (int) $limitValue)), (int) $offsetValue];
    }

    private function reportRange(): array
    {
        $to = isset($_GET['to']) ? $this->dateInput($_GET['to']) : gmdate('Y-m-d');
        $from = isset($_GET['from']) ? $this->dateInput($_GET['from']) : gmdate('Y-m-d', time() - 29 * 86400);
        if ($from > $to) {
            throw new HttpException(422, 'invalid_date_range', 'The start date must be on or before the end date.');
        }
        if ((strtotime($to) - strtotime($from)) > 366 * 86400) {
            throw new HttpException(422, 'invalid_date_range', 'Report date ranges may not exceed 367 days.');
        }
        return [$from, $to];
    }

    private function body(): array
    {
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || trim($raw) === '') {
            return [];
        }
        try {
            $body = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new HttpException(400, 'invalid_json', 'The request body must be valid JSON.');
        }
        if (!is_array($body)) {
            throw new HttpException(400, 'invalid_json', 'The request body must be a JSON object.');
        }
        return $body;
    }

    private function requiredText(array $body, string $key, string $label, int $maxLength): string
    {
        $value = $body[$key] ?? null;
        if (!is_string($value) && !is_numeric($value)) {
            throw new HttpException(422, 'validation_failed', $label . ' is required.', [$key => 'Required.']);
        }
        $value = trim((string) $value);
        if ($value === '' || strlen($value) > $maxLength) {
            throw new HttpException(422, 'validation_failed', $label . ' must be between 1 and ' . $maxLength . ' characters.', [$key => 'Invalid length.']);
        }
        return $value;
    }

    private function optionalText(array $body, string $key, int $maxLength): ?string
    {
        $value = $body[$key] ?? null;
        if ($value === null || (is_string($value) && trim($value) === '')) {
            return null;
        }
        if (!is_string($value) && !is_numeric($value)) {
            throw new HttpException(422, 'validation_failed', 'A text field has an invalid value.', [$key => 'Text required.']);
        }
        $value = trim((string) $value);
        if (strlen($value) > $maxLength) {
            throw new HttpException(422, 'validation_failed', 'A text field is too long.', [$key => 'Maximum ' . $maxLength . ' characters.']);
        }
        return $value;
    }

    private function positiveInteger(mixed $value, string $field): int
    {
        if (!is_scalar($value) || !ctype_digit((string) $value) || (int) $value < 1) {
            throw new HttpException(422, 'validation_failed', 'A positive integer is required.', [$field => 'Enter a valid ID.']);
        }
        return (int) $value;
    }

    private function moneyInput(mixed $value, string $field): int
    {
        if (!is_scalar($value)) {
            throw new HttpException(422, 'validation_failed', 'Enter a valid monetary amount.', [$field => 'Invalid amount.']);
        }
        $text = trim((string) $value);
        if (preg_match('/^\d{1,12}(?:\.\d{1,2})?$/', $text) !== 1) {
            throw new HttpException(422, 'validation_failed', 'Enter a non-negative amount with up to two decimal places.', [$field => 'Invalid amount.']);
        }
        [$whole, $fraction] = array_pad(explode('.', $text, 2), 2, '');
        $fraction = str_pad($fraction, 2, '0');
        return ((int) $whole * 100) + (int) $fraction;
    }

    private function moneyString(int $minor): string
    {
        $sign = $minor < 0 ? '-' : '';
        $absolute = abs($minor);
        return $sign . intdiv($absolute, 100) . '.' . str_pad((string) ($absolute % 100), 2, '0', STR_PAD_LEFT);
    }

    private function quantityInput(mixed $value, string $field, bool $allowZero = false): string
    {
        if (!is_scalar($value)) {
            throw new HttpException(422, 'validation_failed', 'Enter a valid quantity.', [$field => 'Invalid quantity.']);
        }
        $text = trim((string) $value);
        if (preg_match('/^\d{1,11}(?:\.\d{1,3})?$/', $text) !== 1) {
            throw new HttpException(422, 'validation_failed', 'Enter a non-negative quantity with up to three decimal places.', [$field => 'Invalid quantity.']);
        }
        $minor = $this->quantityMinor($text);
        if (!$allowZero && $minor === 0) {
            throw new HttpException(422, 'validation_failed', 'Quantity must be greater than zero.', [$field => 'Enter a positive quantity.']);
        }
        return number_format($minor / 1000, 3, '.', '');
    }

    private function quantityMinor(string $quantity): int
    {
        [$whole, $fraction] = array_pad(explode('.', $quantity, 2), 2, '');
        return ((int) $whole * 1000) + (int) str_pad($fraction, 3, '0');
    }

    private function normalizeLines(mixed $items, ?string $costField): array
    {
        if (!is_array($items) || $items === [] || count($items) > 100) {
            throw new HttpException(422, 'validation_failed', 'Add between 1 and 100 product lines.');
        }
        $lines = [];
        $seen = [];
        foreach ($items as $item) {
            if (!is_array($item)) {
                throw new HttpException(422, 'validation_failed', 'Each line needs a product and quantity.');
            }
            $productId = $this->positiveInteger($item['productId'] ?? null, 'productId');
            if (isset($seen[$productId])) {
                throw new HttpException(422, 'validation_failed', 'Combine duplicate products into one line.');
            }
            $seen[$productId] = true;
            $line = [
                'productId' => $productId,
                'quantity' => $this->quantityInput($item['quantity'] ?? null, 'quantity'),
            ];
            if ($costField !== null) {
                $line['amountMinor'] = $this->moneyInput($item[$costField] ?? null, $costField);
            }
            $lines[] = $line;
        }
        usort($lines, static fn(array $left, array $right): int => $left['productId'] <=> $right['productId']);
        return $lines;
    }

    private function normalizePayments(mixed $payments): array
    {
        if (!is_array($payments) || $payments === [] || count($payments) > 10) {
            throw new HttpException(422, 'validation_failed', 'Add at least one valid payment method.');
        }
        $normalized = [];
        foreach ($payments as $payment) {
            if (!is_array($payment) || !in_array($payment['method'] ?? null, ['cash', 'mobile_money', 'card', 'bank_transfer', 'credit'], true)) {
                throw new HttpException(422, 'validation_failed', 'Choose a supported sale payment method.');
            }
            $amount = $this->moneyInput($payment['amount'] ?? null, 'payment amount');
            if ($amount < 1) {
                throw new HttpException(422, 'validation_failed', 'Payment amounts must be greater than zero.');
            }
            $reference = isset($payment['reference']) ? trim((string) $payment['reference']) : '';
            if (strlen($reference) > 120) {
                throw new HttpException(422, 'validation_failed', 'Payment references may not exceed 120 characters.');
            }
            $normalized[] = [
                'method' => $payment['method'],
                'amountMinor' => $amount,
                'reference' => $reference === '' ? null : $reference,
            ];
        }
        return $normalized;
    }

    private function idempotencyKey(array $body): string
    {
        $key = trim((string) ($body['idempotencyKey'] ?? $_SERVER['HTTP_IDEMPOTENCY_KEY'] ?? ''));
        if (preg_match('/^[A-Za-z0-9._:-]{16,100}$/', $key) !== 1) {
            throw new HttpException(422, 'idempotency_key_required', 'A unique idempotency key of 16 to 100 safe characters is required.');
        }
        return $key;
    }

    private function dateInput(mixed $value): string
    {
        if (!is_string($value) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
            throw new HttpException(422, 'validation_failed', 'Dates must use YYYY-MM-DD format.');
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('UTC'));
        if (!$date || $date->format('Y-m-d') !== $value) {
            throw new HttpException(422, 'validation_failed', 'Enter a valid calendar date.');
        }
        return $value;
    }

    private function reference(string $prefix): string
    {
        return $prefix . '-' . gmdate('Ymd') . '-' . strtoupper(bin2hex(random_bytes(4)));
    }

    private function publicUser(array $user): array
    {
        return [
            'id' => $user['id'],
            'fullName' => $user['full_name'],
            'email' => $user['email'],
            'role' => $user['role_name'],
            'permissions' => $user['permissions'],
        ];
    }

    private function configureCors(): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        $allowedOrigin = environment('APP_ALLOWED_ORIGIN', 'http://localhost:8081');
        if ($origin !== '' && $origin !== $allowedOrigin) {
            throw new HttpException(403, 'origin_not_allowed', 'This application origin is not allowed.');
        }
        if ($origin !== '') {
            header('Access-Control-Allow-Origin: ' . $allowedOrigin);
            header('Access-Control-Allow-Credentials: true');
            header('Vary: Origin');
        }
        header('Access-Control-Allow-Methods: GET, POST, PATCH, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-CSRF-Token, X-Client-Type, Idempotency-Key');
        header('Cache-Control: no-store');
    }

    private function send(array $payload, int $status = 200): never
    {
        if (!headers_sent()) {
            http_response_code($status);
            header('Content-Type: application/json; charset=utf-8');
            header('X-Request-ID: ' . $this->requestId);
            header('X-Content-Type-Options: nosniff');
            header('Referrer-Policy: no-referrer');
        }
        echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }
}
