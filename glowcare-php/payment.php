<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = require_login($conn);
$uid = (int)$user['id'];


function calculate_user_checkout(mysqli $conn, int $uid): array {
    $total = 0.0;
    $bookings = [];
    $products = [];

    $b_stmt = mysqli_prepare(
        $conn,
        "SELECT a.id, a.service_id, s.service_name, s.price
         FROM appointments a
         JOIN services s ON a.service_id = s.id
         WHERE a.user_id = ? AND a.payment_status = 'Unpaid' AND a.status <> 'Cancelled'"
    );
    if ($b_stmt) {
        mysqli_stmt_bind_param($b_stmt, 'i', $uid);
        mysqli_stmt_execute($b_stmt);
        $b_res = mysqli_stmt_get_result($b_stmt);
        while ($row = mysqli_fetch_assoc($b_res)) {
            $price = (float)$row['price'];
            $total += $price;
            $bookings[] = [
                'appointment_id' => (int)$row['id'],
                'service_id' => (int)$row['service_id'],
                'name' => $row['service_name'],
                'price' => $price,
            ];
        }
        mysqli_stmt_close($b_stmt);
    }

    foreach (fetch_user_cart($conn, $uid) as $item) {
        $price = (float)$item['price'];
        $total += (float)$item['subtotal'];
        $products[] = [
            'product_id' => (int)$item['id'],
            'name' => $item['name'],
            'qty' => (int)$item['qty'],
            'price' => $price,
            'stock' => (int)$item['stock'],
        ];
    }

    return [
        'total' => round($total, 2),
        'bookings' => $bookings,
        'products' => $products,
    ];
}

$checkout = calculate_user_checkout($conn, $uid);
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['execute_payment'])) {
    verify_csrf();

    $card_name = trim((string)($_POST['card_name'] ?? ''));
    $card_number = preg_replace('/\D/', '', (string)($_POST['card_number'] ?? ''));
    $card_expiry = trim((string)($_POST['card_expiry'] ?? ''));
    $card_cvv = trim((string)($_POST['card_cvv'] ?? ''));

    
    $checkout = calculate_user_checkout($conn, $uid);
    $grand_total = $checkout['total'];

    if ($grand_total <= 0) {
        $error = 'There are no payable items in your checkout.';
    } elseif ($card_name === '' || strlen($card_name) < 2) {
        $error = 'Please enter the cardholder name.';
    } elseif (strlen($card_number) < 13 || strlen($card_number) > 19) {
        $error = 'Please enter a valid card number.';
    } elseif (!preg_match('/^(0[1-9]|1[0-2])\/\d{2}$/', $card_expiry)) {
        $error = 'Please enter a valid expiration date (MM/YY).';
    } elseif (!preg_match('/^\d{3,4}$/', $card_cvv)) {
        $error = 'Please enter a valid 3 or 4 digit security code.';
    } else {
        
        $stock_ok = true;
        foreach ($checkout['products'] as $p) {
            if ($p['stock'] < $p['qty']) {
                $stock_ok = false;
                $error = 'Insufficient stock for ' . $p['name'] . '.';
                break;
            }
        }

        if ($stock_ok) {
            mysqli_begin_transaction($conn);
            try {
                $ord_stmt = mysqli_prepare($conn, "INSERT INTO orders (user_id, total_amount, status) VALUES (?, ?, 'Paid')");
                mysqli_stmt_bind_param($ord_stmt, 'id', $uid, $grand_total);
                if (!mysqli_stmt_execute($ord_stmt)) {
                    throw new Exception('Order insert failed');
                }
                $order_id = (int)mysqli_insert_id($conn);
                mysqli_stmt_close($ord_stmt);

                
                $item_stmt = mysqli_prepare($conn, 'INSERT INTO order_items (order_id, item_type, item_id, item_name, quantity, unit_price) VALUES (?, ?, ?, ?, ?, ?)');
                foreach ($checkout['bookings'] as $bk) {
                    $type = 'service';
                    $qty_one = 1;
                    mysqli_stmt_bind_param($item_stmt, 'isisid', $order_id, $type, $bk['service_id'], $bk['name'], $qty_one, $bk['price']);
                    mysqli_stmt_execute($item_stmt);
                }
                foreach ($checkout['products'] as $pr) {
                    $type = 'product';
                    mysqli_stmt_bind_param($item_stmt, 'isisid', $order_id, $type, $pr['product_id'], $pr['name'], $pr['qty'], $pr['price']);
                    mysqli_stmt_execute($item_stmt);

                    $stk_stmt = mysqli_prepare($conn, 'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?');
                    mysqli_stmt_bind_param($stk_stmt, 'iii', $pr['qty'], $pr['product_id'], $pr['qty']);
                    mysqli_stmt_execute($stk_stmt);
                    if (mysqli_stmt_affected_rows($stk_stmt) === 0) {
                        throw new Exception('Stock update conflict');
                    }
                    mysqli_stmt_close($stk_stmt);
                }
                mysqli_stmt_close($item_stmt);

                
                if (!empty($checkout['bookings'])) {
                    $up_bk = mysqli_prepare($conn, "UPDATE appointments SET payment_status = 'Paid', status = 'Confirmed' WHERE id = ? AND user_id = ? AND payment_status = 'Unpaid'");
                    foreach ($checkout['bookings'] as $bk) {
                        mysqli_stmt_bind_param($up_bk, 'ii', $bk['appointment_id'], $uid);
                        mysqli_stmt_execute($up_bk);
                    }
                    mysqli_stmt_close($up_bk);
                }

                mysqli_commit($conn);
                clear_user_cart($conn, $uid);
                header('Location: account.php?payment=success');
                exit();
            } catch (Throwable $ex) {
                mysqli_rollback($conn);
                error_log('Payment transaction failed: ' . $ex->getMessage());
                $error = 'Payment authorization could not be completed. Please try again.';
            }
        }
    }
}

$page_title = 'Payment Gateway';
include 'header.php';
?>

<div class="page-container-narrow">
    <div class="page-intro">
        <div class="page-kicker">GlowCare Pay</div>
        <h1>Payment Authorization</h1>
        <p>Complete your transaction securely. Card details are validated without storing raw card numbers.</p>
    </div>

    <div class="panel-card" style="max-width: 540px; margin: 0 auto;">
        <?php if ($error !== ''): ?>
            <div class="alert alert-error"><?php echo e($error); ?></div>
        <?php endif; ?>

        <?php if ($checkout['total'] <= 0): ?>
            <div style="text-align: center; padding: 24px 0;">
                <p style="color: var(--text-secondary); margin-bottom: 18px;">No payable items found for your account.</p>
                <a href="services.php" class="btn btn-primary">Explore Treatments</a>
            </div>
        <?php else: ?>
            <div style="background: var(--bg-blush); border: 1px solid var(--border-hairline); border-radius: var(--radius-md); padding: 18px; text-align: center; margin-bottom: 24px;">
                <div style="font-size: 12.5px; color: var(--text-secondary); margin-bottom: 4px;">Authorized Total</div>
                <div class="tabular-nums" style="font-family: 'Playfair Display', serif; font-size: 30px; color: var(--text-primary);">
                    RM <?php echo number_format($checkout['total'], 2); ?>
                </div>
            </div>

            <form method="POST" action="payment.php" novalidate>
                <?php echo csrf_field(); ?>

                <div class="form-group">
                    <label class="form-label" for="card_name">Cardholder Name</label>
                    <input id="card_name" type="text" name="card_name" class="form-control" placeholder="e.g. Ainul Masitah" value="<?php echo e($_POST['card_name'] ?? ''); ?>" required>
                </div>

                <div class="form-group">
                    <label class="form-label" for="card_number">Card Number</label>
                    <input id="card_number" type="text" name="card_number" class="form-control" placeholder="4111 2222 3333 4444" maxlength="19" inputmode="numeric" required>
                </div>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                    <div class="form-group">
                        <label class="form-label" for="card_expiry">Expiration (MM/YY)</label>
                        <input id="card_expiry" type="text" name="card_expiry" class="form-control" placeholder="09/28" maxlength="5" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="card_cvv">CVV</label>
                        <input id="card_cvv" type="password" name="card_cvv" class="form-control" placeholder="123" maxlength="4" inputmode="numeric" required>
                    </div>
                </div>

                <button type="submit" name="execute_payment" value="1" class="btn btn-primary btn-full">Authorize &amp; Pay RM <?php echo number_format($checkout['total'], 2); ?></button>
            </form>
        <?php endif; ?>
    </div>
</div>

<?php include 'footer.php'; ?>
