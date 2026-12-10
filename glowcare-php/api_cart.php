<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = current_user($conn);
if (!$user) {
    json_response(['ok' => false, 'error' => 'Please sign in to manage your shopping bag.'], 401);
}
$uid = (int)$user['id'];


function build_cart_payload(mysqli $conn, int $uid): array {
    $items = fetch_user_cart($conn, $uid);
    $total = 0.0;
    $count = 0;
    foreach ($items as $item) {
        $total += (float)$item['subtotal'];
        $count += (int)$item['qty'];
    }

    return [
        'ok' => true,
        'count' => $count,
        'total' => round($total, 2),
        'items' => $items,
    ];
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    json_response(build_cart_payload($conn, $uid));
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf(true);

    $raw = file_get_contents('php://input');
    $input = json_decode($raw ?: '{}', true);
    if (!is_array($input) || empty($input)) {
        $input = $_POST;
    }

    $action = (string)($input['action'] ?? '');
    $pid = (int)($input['product_id'] ?? 0);

    if ($action === 'clear') {
        clear_user_cart($conn, $uid);
        $payload = build_cart_payload($conn, $uid);
        $payload['message'] = 'Shopping bag cleared.';
        json_response($payload);
    }

    if ($pid <= 0) {
        json_response(['ok' => false, 'error' => 'Invalid product selection.'], 400);
    }

    $st = mysqli_prepare($conn, 'SELECT id, product_name, stock FROM products WHERE id = ? LIMIT 1');
    mysqli_stmt_bind_param($st, 'i', $pid);
    mysqli_stmt_execute($st);
    $res = mysqli_stmt_get_result($st);
    $prod = $res ? mysqli_fetch_assoc($res) : null;
    mysqli_stmt_close($st);

    if (!$prod) {
        json_response(['ok' => false, 'error' => 'Product could not be found.'], 404);
    }

    $stock = (int)$prod['stock'];
    $current = 0;
    $currentStmt = mysqli_prepare($conn, 'SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ? LIMIT 1');
    mysqli_stmt_bind_param($currentStmt, 'ii', $uid, $pid);
    mysqli_stmt_execute($currentStmt);
    $currentRes = mysqli_stmt_get_result($currentStmt);
    $currentRow = $currentRes ? mysqli_fetch_assoc($currentRes) : null;
    mysqli_stmt_close($currentStmt);
    $current = (int)($currentRow['quantity'] ?? 0);
    $message = '';

    if ($action === 'add' || $action === 'increment') {
        if ($stock <= 0) {
            json_response(['ok' => false, 'error' => $prod['product_name'] . ' is currently out of stock.'], 409);
        }
        if ($current >= $stock) {
            json_response(['ok' => false, 'error' => 'Maximum stock reached for ' . $prod['product_name'] . '.'], 409);
        }
        $upsert = mysqli_prepare(
            $conn,
            'INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE quantity = quantity + 1'
        );
        mysqli_stmt_bind_param($upsert, 'ii', $uid, $pid);
        mysqli_stmt_execute($upsert);
        mysqli_stmt_close($upsert);
        $message = $prod['product_name'] . ' added to bag.';
    } elseif ($action === 'decrement') {
        $next = $current - 1;
        if ($next <= 0) {
            $del = mysqli_prepare($conn, 'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?');
            mysqli_stmt_bind_param($del, 'ii', $uid, $pid);
            mysqli_stmt_execute($del);
            mysqli_stmt_close($del);
            $message = $prod['product_name'] . ' removed from bag.';
        } else {
            $up = mysqli_prepare($conn, 'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?');
            $capped = min($next, $stock);
            mysqli_stmt_bind_param($up, 'iii', $capped, $uid, $pid);
            mysqli_stmt_execute($up);
            mysqli_stmt_close($up);
            $message = 'Quantity updated.';
        }
    } elseif ($action === 'remove') {
        $del = mysqli_prepare($conn, 'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?');
        mysqli_stmt_bind_param($del, 'ii', $uid, $pid);
        mysqli_stmt_execute($del);
        mysqli_stmt_close($del);
        $message = $prod['product_name'] . ' removed from bag.';
    } else {
        json_response(['ok' => false, 'error' => 'Unsupported cart action.'], 400);
    }

    $payload = build_cart_payload($conn, $uid);
    $payload['message'] = $message;
    json_response($payload);
}

json_response(['ok' => false, 'error' => 'Method not allowed.'], 405);
