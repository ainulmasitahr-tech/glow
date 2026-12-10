<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = require_login($conn);
$notice = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['submit_review'])) {
    verify_csrf();

    $service_id = (int)($_POST['service_id'] ?? 0);
    $rating = (int)($_POST['rating'] ?? 5);
    $feedback_text = (string)($_POST['feedback_text'] ?? '');
    $check = validate_review_submission($rating, $feedback_text);

    if ($service_id <= 0 || !$check['valid']) {
        $error = $check['error'] ?: 'Please share at least 8 characters for your treatment evaluation.';
    } else {
        $reviewer_name = safe_reviewer_label($user['name'] ?: $user['email']);
        $uid = (int)$user['id'];

        $chk = mysqli_prepare($conn, 'SELECT id, service_name FROM services WHERE id = ? LIMIT 1');
        mysqli_stmt_bind_param($chk, 'i', $service_id);
        mysqli_stmt_execute($chk);
        $cres = mysqli_stmt_get_result($chk);
        $srvRow = $cres ? mysqli_fetch_assoc($cres) : null;
        mysqli_stmt_close($chk);

        if ($srvRow) {
            $hasExtended = db_column_exists($conn, 'service_feedback', 'is_sample');
            if ($hasExtended) {
                $today = date('Y-m-d');
                $zero = 0;
                $one = 1;
                $ins = mysqli_prepare($conn, 'INSERT INTO service_feedback (service_id, item_title, user_id, username, rating, feedback_text, is_verified, is_sample, review_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
                mysqli_stmt_bind_param($ins, 'isisiisis', $service_id, $srvRow['service_name'], $uid, $reviewer_name, $check['rating'], $check['text'], $one, $zero, $today);
            } else {
                $ins = mysqli_prepare($conn, 'INSERT INTO service_feedback (service_id, user_id, username, rating, feedback_text) VALUES (?, ?, ?, ?, ?)');
                mysqli_stmt_bind_param($ins, 'iisis', $service_id, $uid, $reviewer_name, $check['rating'], $check['text']);
            }
            if ($ins && mysqli_stmt_execute($ins)) {
                $notice = 'Thank you for sharing your treatment evaluation.';
            } else {
                $error = 'Unable to save review right now.';
            }
            if ($ins) mysqli_stmt_close($ins);
        } else {
            $error = 'Selected treatment was not found.';
        }
    }
}

$hasExtSrv = db_column_exists($conn, 'services', 'category');
$srvSql = $hasExtSrv
    ? 'SELECT id, service_name, category, description, benefits, duration_min, price, image_url, is_available FROM services ORDER BY id ASC'
    : 'SELECT id, service_name, description, duration_min, price, image_url FROM services ORDER BY id ASC';

$services = [];
$categories = [];
$res = mysqli_query($conn, $srvSql);
if ($res) {
    while ($row = mysqli_fetch_assoc($res)) {
        $cat = trim((string)($row['category'] ?? 'Facial Therapeutics'));
        $row['_cat'] = $cat;
        $categories[$cat] = true;
        $services[] = $row;
    }
}

$page_title = 'Treatments';
include 'header.php';
?>

<div class="page-container">
    <div class="page-intro">
        <div class="page-kicker">Clinical &amp; Salon Menu</div>
        <h1>Curated Treatment Rituals</h1>
        <p>Filter by modality, explore key skin benefits, and reserve your preferred treatment window.</p>
    </div>

    <?php if ($notice !== ''): ?>
        <div class="alert alert-success"><?php echo e($notice); ?></div>
    <?php endif; ?>
    <?php if ($error !== ''): ?>
        <div class="alert alert-error"><?php echo e($error); ?></div>
    <?php endif; ?>

    <div class="catalog-toolbar" data-catalog-filter>
        <div class="filter-pills">
            <button type="button" class="filter-chip is-active" data-filter-cat="all">All Rituals</button>
            <?php foreach (array_keys($categories) as $cat): ?>
                <button type="button" class="filter-chip" data-filter-cat="<?php echo e($cat); ?>"><?php echo e($cat); ?></button>
            <?php endforeach; ?>
        </div>
        <div class="catalog-search">
            <input type="search" class="form-control" data-filter-search placeholder="Search treatments..." aria-label="Search treatments">
        </div>
    </div>

    <div id="catalog-empty-filter" class="panel-card" style="text-align:center; padding:36px;" hidden>
        <p style="color:var(--text-secondary);">No treatments matched that filter. Choose &ldquo;All Rituals&rdquo; to restore the full menu.</p>
    </div>

    <div class="catalog-grid">
        <?php foreach ($services as $service):
            $sid = (int)$service['id'];
            $cat = $service['_cat'];
            $isAvail = !isset($service['is_available']) || ((int)$service['is_available'] === 1);
            $image_file = safe_asset_name($service['image_url'] ?? 'glow-facial.jpg', [], 'glow-facial.jpg');
            $benefits = array_filter(array_map('trim', explode('|', (string)($service['benefits'] ?? ''))));

            $avg_row = null;
            $rev_stats = mysqli_prepare($conn, 'SELECT COUNT(*) AS cnt, AVG(rating) AS avg_r FROM service_feedback WHERE service_id = ?');
            if ($rev_stats) {
                mysqli_stmt_bind_param($rev_stats, 'i', $sid);
                mysqli_stmt_execute($rev_stats);
                $rs_res = mysqli_stmt_get_result($rev_stats);
                $avg_row = $rs_res ? mysqli_fetch_assoc($rs_res) : null;
                mysqli_stmt_close($rev_stats);
            }

            $latest_review = null;
            $rev_stmt = mysqli_prepare($conn, 'SELECT username, rating, feedback_text FROM service_feedback WHERE service_id = ? ORDER BY id DESC LIMIT 1');
            if ($rev_stmt) {
                mysqli_stmt_bind_param($rev_stmt, 'i', $sid);
                mysqli_stmt_execute($rev_stmt);
                $rev_res = mysqli_stmt_get_result($rev_stmt);
                $latest_review = $rev_res ? mysqli_fetch_assoc($rev_res) : null;
                mysqli_stmt_close($rev_stmt);
            }
        ?>
            <article
                class="catalog-card"
                data-catalog-item
                data-category="<?php echo e($cat); ?>"
                data-search-text="<?php echo e(strtolower($service['service_name'] . ' ' . $cat . ' ' . ($service['description'] ?? ''))); ?>"
            >
                <div class="catalog-media">
                    <img src="img/<?php echo e($image_file); ?>" alt="<?php echo e($service['service_name']); ?>">
                </div>
                <div class="catalog-body">
                    <div class="catalog-meta">
                        <?php echo e($cat); ?> &middot; <?php echo (int)$service['duration_min']; ?> min
                        <?php if ($avg_row && (int)$avg_row['cnt'] > 0): ?>
                            &middot; ★ <?php echo number_format((float)$avg_row['avg_r'], 1); ?> (<?php echo (int)$avg_row['cnt']; ?>)
                        <?php endif; ?>
                    </div>
                    <h2 class="catalog-title"><?php echo e($service['service_name']); ?></h2>
                    <p class="catalog-desc">
                        <?php echo e($service['description'] ?: 'Performed by our certified specialists using clinical-grade protocols for calm, visible results.'); ?>
                    </p>

                    <?php if (!empty($benefits)): ?>
                        <ul class="benefits-list">
                            <?php foreach ($benefits as $ben): ?>
                                <li><?php echo e($ben); ?></li>
                            <?php endforeach; ?>
                        </ul>
                    <?php endif; ?>

                    <div class="review-snippet">
                        <?php if ($latest_review): ?>
                            <strong>★ <?php echo (int)$latest_review['rating']; ?></strong> &middot; &ldquo;<?php echo e($latest_review['feedback_text']); ?>&rdquo;
                            <div style="margin-top: 4px; font-size: 12px; color: var(--text-muted);">&mdash; <?php echo e(safe_reviewer_label($latest_review['username'])); ?></div>
                        <?php else: ?>
                            No client evaluations recorded for this treatment yet.
                        <?php endif; ?>
                    </div>

                    <form method="POST" action="services.php" class="inline-review-form">
                        <?php echo csrf_field(); ?>
                        <input type="hidden" name="service_id" value="<?php echo $sid; ?>">
                        <select name="rating" class="form-control" aria-label="Rating">
                            <option value="5">5 ★</option>
                            <option value="4">4 ★</option>
                            <option value="3">3 ★</option>
                            <option value="2">2 ★</option>
                            <option value="1">1 ★</option>
                        </select>
                        <input type="text" name="feedback_text" class="form-control" minlength="8" maxlength="500" placeholder="Share a review..." required>
                        <button type="submit" name="submit_review" value="1" class="btn btn-outline btn-sm">Post</button>
                    </form>

                    <div class="catalog-footer">
                        <span class="price-figure">RM <?php echo number_format((float)$service['price'], 2); ?></span>
                        <?php if ($isAvail): ?>
                            <a href="booking.php?service_id=<?php echo $sid; ?>" class="btn btn-primary btn-sm">Book Session</a>
                        <?php else: ?>
                            <span style="font-size:13px; color:var(--text-muted);">Currently Unavailable</span>
                        <?php endif; ?>
                    </div>
                </div>
            </article>
        <?php endforeach; ?>
    </div>
</div>

<?php include 'footer.php'; ?>
