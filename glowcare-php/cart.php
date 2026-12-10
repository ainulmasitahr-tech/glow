<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = require_login($conn);
$uid = (int)$user['id'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();

    if (isset($_POST['clear_cart'])) {
        clear_user_cart($conn, $uid);
        header('Location: cart.php');
        exit();
    }

    $p_id = (int)($_POST['product_id'] ?? 0);
    if ($p_id > 0) {
        if (isset($_POST['remove_item'])) {
            $del = mysqli_prepare($conn, 'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?');
            mysqli_stmt_bind_param($del, 'ii', $uid, $p_id);
            mysqli_stmt_execute($del);
            mysqli_stmt_close($del);
        } elseif (isset($_POST['update_qty'])) {
            $delta = (int)($_POST['delta'] ?? 0);
            $currentStmt = mysqli_prepare($conn, 'SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ? LIMIT 1');
            mysqli_stmt_bind_param($currentStmt, 'ii', $uid, $p_id);
            mysqli_stmt_execute($currentStmt);
            $currentRes = mysqli_stmt_get_result($currentStmt);
            $currentRow = $currentRes ? mysqli_fetch_assoc($currentRes) : null;
            mysqli_stmt_close($currentStmt);
            $new_qty = (int)($currentRow['quantity'] ?? 0) + $delta;
            if ($new_qty <= 0) {
                $del = mysqli_prepare($conn, 'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?');
                mysqli_stmt_bind_param($del, 'ii', $uid, $p_id);
                mysqli_stmt_execute($del);
                mysqli_stmt_close($del);
            } else {
                
                $st = mysqli_prepare($conn, 'SELECT stock FROM products WHERE id = ? LIMIT 1');
                mysqli_stmt_bind_param($st, 'i', $p_id);
                mysqli_stmt_execute($st);
                $r = mysqli_stmt_get_result($st);
                $row = $r ? mysqli_fetch_assoc($r) : null;
                mysqli_stmt_close($st);
                $max_stock = $row ? (int)$row['stock'] : 0;
                $capped = min($new_qty, max(1, $max_stock));
                $up = mysqli_prepare($conn, 'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?');
                mysqli_stmt_bind_param($up, 'iii', $capped, $uid, $p_id);
                mysqli_stmt_execute($up);
                mysqli_stmt_close($up);
            }
        }
        header('Location: cart.php');
        exit();
    }
}

$cart_items = fetch_user_cart($conn, $uid);
$total_price = 0.0;
foreach ($cart_items as $item) {
    $total_price += (float)$item['subtotal'];
}

$page_title = 'Shopping Bag';
include 'header.php';
?>

<div class="page-container-narrow">
    <div class="page-intro">
        <div class="page-kicker">Your Selection</div>
        <h1>Shopping Bag</h1>
        <p>Review your curated products before proceeding to checkout.</p>
    </div>

    <div class="panel-card">
        <?php if (empty($cart_items)): ?>
            <div style="text-align: center; padding: 36px 16px;">
                <p style="color: var(--text-secondary); margin-bottom: 20px;">Your shopping bag is currently empty.</p>
                <a href="shop.php" class="btn btn-primary">Browse Formulations</a>
            </div>
        <?php else: ?>
            <div class="data-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Product</th>
                            <th>Unit Price</th>
                            <th>Quantity</th>
                            <th>Subtotal</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php foreach ($cart_items as $item): ?>
                            <tr>
                                <td><strong><?php echo e($item['name']); ?></strong></td>
                                <td class="tabular-nums">RM <?php echo number_format($item['price'], 2); ?></td>
                                <td>
                                    <div class="qty-controls">
                                        <form method="POST" action="cart.php" style="display:inline;">
                                            <?php echo csrf_field(); ?>
                                            <input type="hidden" name="product_id" value="<?php echo (int)$item['id']; ?>">
                                            <input type="hidden" name="delta" value="-1">
                                            <button type="submit" name="update_qty" value="1" class="btn btn-outline btn-sm" aria-label="Decrease quantity">&minus;</button>
                                        </form>
                                        <span class="tabular-nums" style="min-width: 24px; text-align: center;"><?php echo (int)$item['qty']; ?></span>
                                        <form method="POST" action="cart.php" style="display:inline;">
                                            <?php echo csrf_field(); ?>
                                            <input type="hidden" name="product_id" value="<?php echo (int)$item['id']; ?>">
                                            <input type="hidden" name="delta" value="1">
                                            <button type="submit" name="update_qty" value="1" class="btn btn-outline btn-sm" aria-label="Increase quantity">+</button>
                                        </form>
                                    </div>
                                </td>
                                <td class="tabular-nums"><strong>RM <?php echo number_format($item['subtotal'], 2); ?></strong></td>
                                <td>
                                    <form method="POST" action="cart.php" style="display:inline;">
                                        <?php echo csrf_field(); ?>
                                        <input type="hidden" name="product_id" value="<?php echo (int)$item['id']; ?>">
                                        <button type="submit" name="remove_item" value="1" class="btn btn-danger-outline btn-sm">Remove</button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>

            <div class="summary-row summary-total">
                <span>Grand Total</span>
                <span class="tabular-nums">RM <?php echo number_format($total_price, 2); ?></span>
            </div>

            <div style="margin-top: 26px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
                <form method="POST" action="cart.php">
                    <?php echo csrf_field(); ?>
                    <button type="submit" name="clear_cart" value="1" class="btn btn-outline btn-sm">Clear Bag</button>
                </form>
                <a href="checkout.php" class="btn btn-primary">Proceed to Checkout</a>
            </div>
        <?php endif; ?>
    </div>
</div>

<?php include 'footer.php'; ?>
