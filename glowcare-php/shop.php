<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = require_login($conn);
$uid = (int)$user['id'];

$notice = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['add_to_cart'])) {
    verify_csrf();

    $p_id = (int)($_POST['product_id'] ?? 0);
    if ($p_id > 0) {
        $stmt = mysqli_prepare($conn, 'SELECT id, product_name, stock FROM products WHERE id = ? LIMIT 1');
        mysqli_stmt_bind_param($stmt, 'i', $p_id);
        mysqli_stmt_execute($stmt);
        $res = mysqli_stmt_get_result($stmt);
        $prod = $res ? mysqli_fetch_assoc($res) : null;
        mysqli_stmt_close($stmt);

        if (!$prod) {
            $error = 'Selected product is no longer available.';
        } elseif ((int)$prod['stock'] <= 0) {
            $error = e($prod['product_name']) . ' is currently out of stock.';
        } else {
            $currentStmt = mysqli_prepare($conn, 'SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ? LIMIT 1');
            mysqli_stmt_bind_param($currentStmt, 'ii', $uid, $p_id);
            mysqli_stmt_execute($currentStmt);
            $currentRes = mysqli_stmt_get_result($currentStmt);
            $currentRow = $currentRes ? mysqli_fetch_assoc($currentRes) : null;
            mysqli_stmt_close($currentStmt);
            $current_qty = (int)($currentRow['quantity'] ?? 0);
            if ($current_qty >= (int)$prod['stock']) {
                $error = 'Maximum available stock reached for ' . $prod['product_name'] . '.';
            } else {
                $upsert = mysqli_prepare(
                    $conn,
                    'INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, 1)
                     ON DUPLICATE KEY UPDATE quantity = quantity + 1'
                );
                mysqli_stmt_bind_param($upsert, 'ii', $uid, $p_id);
                mysqli_stmt_execute($upsert);
                mysqli_stmt_close($upsert);
                $notice = $prod['product_name'] . ' added to your bag.';
            }
        }
    }
}

$hasExtProd = db_column_exists($conn, 'products', 'category');
$prodSql = $hasExtProd
    ? 'SELECT id, product_name, category, description, benefits, price, stock, image_url FROM products ORDER BY id ASC'
    : 'SELECT id, product_name, description, price, stock, image_url FROM products ORDER BY id ASC';

$products = [];
$categories = [];
$p_res = mysqli_query($conn, $prodSql);
if ($p_res) {
    while ($row = mysqli_fetch_assoc($p_res)) {
        $cat = trim((string)($row['category'] ?? 'Serums & Elixirs'));
        $row['_cat'] = $cat;
        $categories[$cat] = true;
        $products[] = $row;
    }
}

$page_title = 'Skincare Boutique';
include 'header.php';
?>

<div class="page-container">
    <div class="page-intro">
        <div class="page-kicker">Curated Apothecary</div>
        <h1>Skincare Formulations</h1>
        <p>Clinically balanced daily formulas selected by our aestheticians to sustain radiant barrier health.</p>
    </div>

    <?php if ($notice !== ''): ?>
        <div class="alert alert-success">
            <?php echo e($notice); ?>
            <a href="cart.php" style="margin-left: 12px; font-weight: 600; text-decoration: underline;">View Bag &rarr;</a>
        </div>
    <?php endif; ?>

    <?php if ($error !== ''): ?>
        <div class="alert alert-error"><?php echo e($error); ?></div>
    <?php endif; ?>

    <div class="catalog-toolbar" data-catalog-filter>
        <div class="filter-pills">
            <button type="button" class="filter-chip is-active" data-filter-cat="all">All Formulations</button>
            <?php foreach (array_keys($categories) as $cat): ?>
                <button type="button" class="filter-chip" data-filter-cat="<?php echo e($cat); ?>"><?php echo e($cat); ?></button>
            <?php endforeach; ?>
        </div>
        <div class="catalog-search">
            <input type="search" class="form-control" data-filter-search placeholder="Search cleansers, serums..." aria-label="Search skincare products">
        </div>
    </div>

    <div id="catalog-empty-filter" class="panel-card" style="text-align:center; padding:36px;" hidden>
        <p style="color:var(--text-secondary);">No formulations matched that filter.</p>
    </div>

    <div class="catalog-grid">
        <?php foreach ($products as $prod):
            $pid = (int)$prod['id'];
            $stock = (int)$prod['stock'];
            $cat = $prod['_cat'];
            $prod_image = safe_asset_name($prod['image_url'] ?? 'cleanser.png', [], 'cleanser.png');
            $benefits = array_filter(array_map('trim', explode('|', (string)($prod['benefits'] ?? ''))));

            $latest_quote = null;
            if (db_column_exists($conn, 'service_feedback', 'product_id')) {
                $qs = mysqli_prepare($conn, 'SELECT username, rating, feedback_text FROM service_feedback WHERE product_id = ? ORDER BY id DESC LIMIT 1');
                if ($qs) {
                    mysqli_stmt_bind_param($qs, 'i', $pid);
                    mysqli_stmt_execute($qs);
                    $qr = mysqli_stmt_get_result($qs);
                    $latest_quote = $qr ? mysqli_fetch_assoc($qr) : null;
                    mysqli_stmt_close($qs);
                }
            }
        ?>
            <article
                class="catalog-card"
                data-catalog-item
                data-category="<?php echo e($cat); ?>"
                data-search-text="<?php echo e(strtolower($prod['product_name'] . ' ' . $cat . ' ' . ($prod['description'] ?? ''))); ?>"
            >
                <div class="catalog-media">
                    <img src="img/<?php echo e($prod_image); ?>" alt="<?php echo e($prod['product_name']); ?>">
                </div>
                <div class="catalog-body">
                    <div class="catalog-meta">
                        <?php echo e($cat); ?> &middot;
                        <?php
                        if ($stock <= 0) {
                            echo 'Out of stock';
                        } elseif ($stock <= 8) {
                            echo 'Low stock (' . $stock . ' left)';
                        } else {
                            echo $stock . ' in stock';
                        }
                        ?>
                    </div>
                    <h2 class="catalog-title"><?php echo e($prod['product_name']); ?></h2>
                    <p class="catalog-desc"><?php echo e($prod['description']); ?></p>

                    <?php if (!empty($benefits)): ?>
                        <ul class="benefits-list">
                            <?php foreach ($benefits as $ben): ?>
                                <li><?php echo e($ben); ?></li>
                            <?php endforeach; ?>
                        </ul>
                    <?php endif; ?>

                    <div class="review-snippet">
                        <?php if ($latest_quote): ?>
                            <strong>★ <?php echo (int)$latest_quote['rating']; ?></strong> &middot; &ldquo;<?php echo e($latest_quote['feedback_text']); ?>&rdquo;
                            <div style="margin-top:4px; font-size:12px; color:var(--text-muted);">&mdash; <?php echo e(safe_reviewer_label($latest_quote['username'])); ?></div>
                        <?php else: ?>
                            &ldquo;Dermatologist-curated homecare formulation suited for daily barrier repair.&rdquo;
                        <?php endif; ?>
                    </div>

                    <div class="catalog-footer">
                        <span class="price-figure">RM <?php echo number_format((float)$prod['price'], 2); ?></span>
                        <form method="POST" action="shop.php" data-ajax-cart="1">
                            <?php echo csrf_field(); ?>
                            <input type="hidden" name="product_id" value="<?php echo $pid; ?>">
                            <button type="submit" name="add_to_cart" value="1" class="btn btn-primary btn-sm" <?php echo $stock <= 0 ? 'disabled' : ''; ?>>
                                <?php echo $stock > 0 ? 'Add to Bag' : 'Sold Out'; ?>
                            </button>
                        </form>
                    </div>
                </div>
            </article>
        <?php endforeach; ?>
    </div>
</div>

<?php include 'footer.php'; ?>
