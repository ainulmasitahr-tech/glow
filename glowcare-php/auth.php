<?php
declare(strict_types=1);

require_once __DIR__ . '/validation.php';


function e(?string $value): string {
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}


function db_column_exists(mysqli $conn, string $table, string $column): bool {
    static $cache = [];
    $key = $table . '.' . $column;
    if (isset($cache[$key])) {
        return $cache[$key];
    }
    $t = preg_replace('/[^a-zA-Z0-9_]/', '', $table);
    $c = preg_replace('/[^a-zA-Z0-9_]/', '', $column);
    if ($t === '' || $c === '') {
        return $cache[$key] = false;
    }
    $stmt = mysqli_prepare($conn, 'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1');
    if (!$stmt) {
        return $cache[$key] = false;
    }
    mysqli_stmt_bind_param($stmt, 'ss', $t, $c);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_store_result($stmt);
    $exists = mysqli_stmt_num_rows($stmt) > 0;
    mysqli_stmt_close($stmt);
    return $cache[$key] = $exists;
}


function db_table_exists(mysqli $conn, string $table): bool {
    static $cache = [];
    if (isset($cache[$table])) {
        return $cache[$table];
    }
    $t = preg_replace('/[^a-zA-Z0-9_]/', '', $table);
    if ($t === '') {
        return $cache[$table] = false;
    }
    $stmt = mysqli_prepare($conn, 'SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? LIMIT 1');
    if (!$stmt) {
        return $cache[$table] = false;
    }
    mysqli_stmt_bind_param($stmt, 's', $t);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_store_result($stmt);
    $exists = mysqli_stmt_num_rows($stmt) > 0;
    mysqli_stmt_close($stmt);
    return $cache[$table] = $exists;
}


function csrf_token(): string {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}


function csrf_field(): string {
    return '<input type="hidden" name="csrf_token" value="' . e(csrf_token()) . '">';
}


function verify_csrf(bool $json = false): void {
    $submitted = $_POST['csrf_token'] ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    $expected = $_SESSION['csrf_token'] ?? '';
    if (!is_string($submitted) || $expected === '' || !hash_equals($expected, $submitted)) {
        if ($json) {
            json_response(['ok' => false, 'error' => 'Your security session expired. Please refresh and try again.'], 403);
        }
        http_response_code(403);
        if (file_exists(__DIR__ . '/403.php')) {
            include __DIR__ . '/403.php';
            exit();
        }
        die('Invalid or expired security token. Please refresh the page and try again.');
    }
}


function set_flash(string $type, string $message): void {
    $_SESSION['flash'] = ['type' => $type, 'message' => $message];
}

function consume_flash(): ?array {
    if (empty($_SESSION['flash']) || !is_array($_SESSION['flash'])) {
        return null;
    }
    $flash = $_SESSION['flash'];
    unset($_SESSION['flash']);
    return $flash;
}


function check_login_rate_limit(mysqli $conn, string $email): array {
    $ip = substr((string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
    $emailHash = hash('sha256', strtolower(trim($email)));

    if (db_table_exists($conn, 'login_attempts')) {
        $stmt = mysqli_prepare($conn, 'SELECT attempts, locked_until FROM login_attempts WHERE ip_address = ? AND email_hash = ? LIMIT 1');
        if ($stmt) {
            mysqli_stmt_bind_param($stmt, 'ss', $ip, $emailHash);
            mysqli_stmt_execute($stmt);
            $res = mysqli_stmt_get_result($stmt);
            $row = $res ? mysqli_fetch_assoc($res) : null;
            mysqli_stmt_close($stmt);

            if ($row && !empty($row['locked_until'])) {
                $lockedTs = strtotime((string)$row['locked_until']);
                if ($lockedTs !== false && $lockedTs > time()) {
                    $mins = max(1, (int)ceil(($lockedTs - time()) / 60));
                    return [
                        'allowed' => false,
                        'message' => "Too many unsuccessful sign-in attempts. Please wait {$mins} minute(s) before trying again.",
                    ];
                }
            }
        }
        return ['allowed' => true, 'message' => ''];
    }

    return [
        'allowed' => false,
        'message' => 'Login protection is unavailable because the database rate-limit table is missing.',
    ];
}

function record_failed_login(mysqli $conn, string $email): void {
    $ip = substr((string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
    $emailHash = hash('sha256', strtolower(trim($email)));
    $nowStr = date('Y-m-d H:i:s');

    if (db_table_exists($conn, 'login_attempts')) {
        $stmt = mysqli_prepare($conn, 'SELECT id, attempts, last_attempt_at FROM login_attempts WHERE ip_address = ? AND email_hash = ? LIMIT 1');
        if ($stmt) {
            mysqli_stmt_bind_param($stmt, 'ss', $ip, $emailHash);
            mysqli_stmt_execute($stmt);
            $res = mysqli_stmt_get_result($stmt);
            $row = $res ? mysqli_fetch_assoc($res) : null;
            mysqli_stmt_close($stmt);

            if ($row) {
                $lastTs = strtotime((string)$row['last_attempt_at']);
                $reset = ($lastTs === false || (time() - $lastTs) > 900);
                $attempts = $reset ? 1 : min(20, ((int)$row['attempts']) + 1);
                $lockedUntil = ($attempts >= 5) ? date('Y-m-d H:i:s', time() + 900) : null;
                $up = mysqli_prepare($conn, 'UPDATE login_attempts SET attempts = ?, last_attempt_at = ?, locked_until = ? WHERE id = ?');
                if ($up) {
                    $rid = (int)$row['id'];
                    mysqli_stmt_bind_param($up, 'issi', $attempts, $nowStr, $lockedUntil, $rid);
                    mysqli_stmt_execute($up);
                    mysqli_stmt_close($up);
                }
            } else {
                $ins = mysqli_prepare($conn, 'INSERT INTO login_attempts (ip_address, email_hash, attempts, last_attempt_at, locked_until) VALUES (?, ?, 1, ?, NULL)');
                if ($ins) {
                    mysqli_stmt_bind_param($ins, 'sss', $ip, $emailHash, $nowStr);
                    mysqli_stmt_execute($ins);
                    mysqli_stmt_close($ins);
                }
            }
        }
        return;
    }

    throw new RuntimeException('Login protection table is missing.');
}

function clear_login_attempts(mysqli $conn, string $email): void {
    $ip = substr((string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
    $emailHash = hash('sha256', strtolower(trim($email)));

    if (db_table_exists($conn, 'login_attempts')) {
        $del = mysqli_prepare($conn, 'DELETE FROM login_attempts WHERE ip_address = ? AND email_hash = ?');
        if ($del) {
            mysqli_stmt_bind_param($del, 'ss', $ip, $emailHash);
            mysqli_stmt_execute($del);
            mysqli_stmt_close($del);
        }
    }
}


function current_user(mysqli $conn): ?array {
    if (empty($_SESSION['user_id'])) {
        return null;
    }
    $uid = (int)$_SESSION['user_id'];
    $stmt = mysqli_prepare($conn, 'SELECT id, name, username, email, role FROM users WHERE id = ? LIMIT 1');
    if (!$stmt) {
        return null;
    }
    mysqli_stmt_bind_param($stmt, 'i', $uid);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $user = $res ? mysqli_fetch_assoc($res) : null;
    mysqli_stmt_close($stmt);

    if (!$user) {
        $_SESSION = [];
        session_destroy();
        return null;
    }

    $_SESSION['user'] = $user['email'];
    $_SESSION['user_name'] = $user['name'];
    $_SESSION['role'] = $user['role'];
    return $user;
}


function fetch_user_cart(mysqli $conn, int $uid): array {
    $items = [];
    $stmt = mysqli_prepare(
        $conn,
        'SELECT ci.product_id, ci.quantity, p.product_name, p.price, p.stock, p.image_url
         FROM cart_items ci
         JOIN products p ON p.id = ci.product_id
         WHERE ci.user_id = ?
         ORDER BY ci.updated_at ASC, ci.product_id ASC'
    );
    if (!$stmt) {
        throw new RuntimeException('Unable to read the persistent shopping bag.');
    }
    mysqli_stmt_bind_param($stmt, 'i', $uid);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    while ($row = mysqli_fetch_assoc($res)) {
        $pid = (int)$row['product_id'];
        $qty = (int)$row['quantity'];
        $stock = (int)$row['stock'];
        if ($qty <= 0 || $stock <= 0) {
            $del = mysqli_prepare($conn, 'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?');
            mysqli_stmt_bind_param($del, 'ii', $uid, $pid);
            mysqli_stmt_execute($del);
            mysqli_stmt_close($del);
            continue;
        }
        $capped = min($qty, $stock);
        if ($capped !== $qty) {
            $up = mysqli_prepare($conn, 'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?');
            mysqli_stmt_bind_param($up, 'iii', $capped, $uid, $pid);
            mysqli_stmt_execute($up);
            mysqli_stmt_close($up);
        }
        $price = (float)$row['price'];
        $items[] = [
            'id' => $pid,
            'name' => $row['product_name'],
            'price' => $price,
            'qty' => $capped,
            'stock' => $stock,
            'subtotal' => round($price * $capped, 2),
            'image' => safe_asset_name($row['image_url'] ?? 'cleanser.png', [], 'cleanser.png'),
        ];
    }
    mysqli_stmt_close($stmt);
    return $items;
}

function cart_count(mysqli $conn, int $uid): int {
    $count = 0;
    foreach (fetch_user_cart($conn, $uid) as $item) {
        $count += (int)$item['qty'];
    }
    return $count;
}

function clear_user_cart(mysqli $conn, int $uid): void {
    $stmt = mysqli_prepare($conn, 'DELETE FROM cart_items WHERE user_id = ?');
    if (!$stmt) {
        throw new RuntimeException('Unable to clear the persistent shopping bag.');
    }
    mysqli_stmt_bind_param($stmt, 'i', $uid);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);
}


function require_login(mysqli $conn): array {
    $user = current_user($conn);
    if (!$user) {
        $reqUri = $_SERVER['REQUEST_URI'] ?? '';
        $next = ($reqUri !== '' && str_starts_with($reqUri, '/') && !str_contains($reqUri, '//')) ? '?next=' . urlencode(basename($reqUri)) : '';
        header('Location: login.php' . $next);
        exit();
    }
    return $user;
}


function require_admin(mysqli $conn): array {
    $user = require_login($conn);
    if (($user['role'] ?? 'user') !== 'admin') {
        http_response_code(403);
        if (file_exists(__DIR__ . '/403.php')) {
            include __DIR__ . '/403.php';
            exit();
        }
        header('Location: home.php');
        exit();
    }
    return $user;
}


function admin_exists(mysqli $conn): bool {
    $res = mysqli_query($conn, "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'");
    if (!$res) {
        return true;
    }
    $row = mysqli_fetch_assoc($res);
    return ((int)($row['cnt'] ?? 0)) > 0;
}


function safe_asset_name(?string $filename, array $allowed_defaults, string $fallback): string {
    $base = basename((string)$filename);
    if ($base === '' || !preg_match('/^[a-zA-Z0-9._&-]+$/', $base)) {
        return $fallback;
    }
    if (!empty($allowed_defaults) && !in_array($base, $allowed_defaults, true)) {
        return $fallback;
    }
    return $base;
}


function safe_reviewer_label(?string $rawName): string {
    $clean = trim((string)$rawName);
    if ($clean === '') {
        return 'Studio Member';
    }
    if (str_contains($clean, '@')) {
        $local = explode('@', $clean)[0];
        $clean = ucwords(str_replace(['.', '_', '-'], ' ', $local));
    }
    return $clean;
}
