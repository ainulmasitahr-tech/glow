<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = require_login($conn);
$uid = (int)$user['id'];

$notice = '';


if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['cancel_booking_id'])) {
    verify_csrf();
    $cancel_id = (int)$_POST['cancel_booking_id'];
    if ($cancel_id > 0) {
        $stmt = mysqli_prepare($conn, "UPDATE appointments SET status = 'Cancelled' WHERE id = ? AND user_id = ? AND payment_status = 'Unpaid'");
        if ($stmt) {
            mysqli_stmt_bind_param($stmt, 'ii', $cancel_id, $uid);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
            $notice = 'Unpaid appointment removed from checkout.';
        }
    }
}

$grand_total = 0.0;


$unpaid_bookings = [];
$b_stmt = mysqli_prepare(
    $conn,
    "SELECT a.id, a.appointment_date, a.appointment_time, s.service_name, s.price
     FROM appointments a
     JOIN services s ON a.service_id = s.id
     WHERE a.user_id = ? AND a.payment_status = 'Unpaid' AND a.status <> 'Cancelled'
     ORDER BY a.id DESC"
);
if ($b_stmt) {
    mysqli_stmt_bind_param($b_stmt, 'i', $uid);
    mysqli_stmt_execute($b_stmt);
    $b_res = mysqli_stmt_get_result($b_stmt);
    while ($row = mysqli_fetch_assoc($b_res)) {
        $unpaid_bookings[] = $row;
        $grand_total += (float)$row['price'];
    }
    mysqli_stmt_close($b_stmt);
}


$cart_items = [];
foreach (fetch_user_cart($conn, $uid) as $item) {
    $grand_total += (float)$item['subtotal'];
    $cart_items[] = [
        'name' => $item['name'],
        'qty' => (int)$item['qty'],
        'subtotal' => (float)$item['subtotal'],
    ];
}

$page_title = 'Checkout';
include 'header.php';
?>

<div class="page-container-narrow">
    <div class="page-intro">
        <div class="page-kicker">Order Review</div>
        <h1>Secure Checkout</h1>
        <p>Totals are calculated directly from verified clinic prices for your account.</p>
    </div>

    <div class="panel-card">
        <?php if ($notice !== ''): ?>
            <div class="alert alert-success"><?php echo e($notice); ?></div>
        <?php endif; ?>

        <?php if (empty($unpaid_bookings) && empty($cart_items)): ?>
            <div style="text-align: center; padding: 32px 16px;">
                <p style="color: var(--text-secondary); margin-bottom: 20px;">You have no unpaid bookings or products in your bag.</p>
                <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
                    <a href="services.php" class="btn btn-primary">Book a Treatment</a>
                    <a href="shop.php" class="btn btn-outline">Browse Shop</a>
                </div>
            </div>
        <?php else: ?>
            <?php if (!empty($unpaid_bookings)): ?>
                <div style="margin-bottom: 26px;">
                    <h2 style="font-size: 18px; margin-bottom: 12px;">Pending Treatment Reservations</h2>
                    <?php foreach ($unpaid_bookings as $bk): ?>
                        <div class="summary-row" style="border-bottom: 1px solid var(--border-hairline); padding: 12px 0;">
                            <div>
                                <strong style="color: var(--text-primary);"><?php echo e($bk['service_name']); ?></strong>
                                <div style="font-size: 12.5px; color: var(--text-muted);">
                                    <?php echo e(date('d M Y', strtotime($bk['appointment_date']))); ?> &middot; <?php echo e(date('h:i A', strtotime($bk['appointment_time']))); ?>
                                </div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 12px;">
                                <strong class="tabular-nums" style="color: var(--text-primary);">RM <?php echo number_format((float)$bk['price'], 2); ?></strong>
                                <form method="POST" action="checkout.php" style="display:inline;">
                                    <?php echo csrf_field(); ?>
                                    <input type="hidden" name="cancel_booking_id" value="<?php echo (int)$bk['id']; ?>">
                                    <button type="submit" class="btn btn-danger-outline btn-sm">Remove</button>
                                </form>
                            </div>
                        </div>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>

            <?php if (!empty($cart_items)): ?>
                <div style="margin-bottom: 26px;">
                    <h2 style="font-size: 18px; margin-bottom: 12px;">Skincare Bag Items</h2>
                    <?php foreach ($cart_items as $ci): ?>
                        <div class="summary-row" style="border-bottom: 1px solid var(--border-hairline); padding: 10px 0;">
                            <span><?php echo e($ci['name']); ?> (x<?php echo (int)$ci['qty']; ?>)</span>
                            <strong class="tabular-nums" style="color: var(--text-primary);">RM <?php echo number_format((float)$ci['subtotal'], 2); ?></strong>
                        </div>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>

            <div class="summary-row summary-total">
                <span>Total Payment Due</span>
                <span class="tabular-nums" style="color: var(--accent-rose-hover);">RM <?php echo number_format($grand_total, 2); ?></span>
            </div>

            <div style="margin-top: 24px;">
                <a href="payment.php" class="btn btn-primary btn-full">Proceed to Payment Gateway</a>
            </div>
        <?php endif; ?>
    </div>
</div>

<?php include 'footer.php'; ?>
