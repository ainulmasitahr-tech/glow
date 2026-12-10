<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = require_login($conn);
$uid = (int)$user['id'];

$hasExtLogs = db_column_exists($conn, 'skin_logs', 'treatment_name');
$sql = $hasExtLogs
    ? 'SELECT id, log_date, treatment_name, notes, recommendations, image_path, before_image_path, followup_date FROM skin_logs WHERE user_id = ? ORDER BY log_date DESC, id DESC'
    : 'SELECT id, log_date, notes, image_path FROM skin_logs WHERE user_id = ? ORDER BY log_date DESC, id DESC';

$logs = [];
$stmt = mysqli_prepare($conn, $sql);
if ($stmt) {
    mysqli_stmt_bind_param($stmt, 'i', $uid);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    while ($row = mysqli_fetch_assoc($res)) {
        $logs[] = $row;
    }
    mysqli_stmt_close($stmt);
}

$page_title = 'Skin Progress Journal';
include 'header.php';
?>

<div class="page-container-narrow">
    <div class="page-intro">
        <div class="page-kicker">Specialist Clinical Notes</div>
        <h1>Your Skin Progress Journal</h1>
        <p>Welcome back, <strong><?php echo e($user['name']); ?></strong>. Track specialist observations, recommended homecare, and visual comparisons over time.</p>
    </div>

    <?php if (!empty($logs)): ?>
        <?php foreach ($logs as $log):
            $photo = !empty($log['image_path']) ? basename((string)$log['image_path']) : '';
            $beforePhoto = !empty($log['before_image_path']) ? basename((string)$log['before_image_path']) : '';
            $treatmentLabel = $log['treatment_name'] ?? 'Clinical Skin Check-In';
            $recs = trim((string)($log['recommendations'] ?? ''));
            $followup = !empty($log['followup_date']) ? date('d M Y', strtotime((string)$log['followup_date'])) : '';
        ?>
            <article class="timeline-item" style="flex-direction: column; gap: 18px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; width:100%;">
                    <div>
                        <div class="catalog-meta tabular-nums" style="margin-bottom:4px;">
                            <?php echo e(date('d M Y', strtotime($log['log_date']))); ?>
                            <?php if ($followup !== ''): ?>
                                &middot; Next review: <?php echo e($followup); ?>
                            <?php endif; ?>
                        </div>
                        <h2 style="font-size: 24px;"><?php echo e($treatmentLabel); ?></h2>
                    </div>
                </div>

                <?php if ($beforePhoto !== '' && $photo !== ''): ?>
                    <div class="ba-slider" data-ba-slider>
                        <img src="uploads/<?php echo e($photo); ?>" alt="After treatment assessment">
                        <div class="ba-before-layer" data-ba-before style="clip-path: inset(0 50% 0 0);">
                            <img src="uploads/<?php echo e($beforePhoto); ?>" alt="Before treatment baseline">
                        </div>
                        <div class="ba-handle" data-ba-handle style="left: 50%;"></div>
                        <input type="range" class="ba-range" min="0" max="100" value="50" aria-label="Before and after skin progress comparison slider">
                        <span class="ba-label ba-label-left">Before</span>
                        <span class="ba-label ba-label-right">After</span>
                    </div>
                <?php elseif ($photo !== ''): ?>
                    <img src="uploads/<?php echo e($photo); ?>" alt="Skin Progress Record" style="width:100%; max-height:360px; object-fit:cover; border-radius:var(--radius-sm); border:1px solid var(--border-hairline);" onerror="this.style.display='none';">
                <?php endif; ?>

                <div style="width:100%;">
                    <p style="color: var(--text-primary); line-height: 1.7;">
                        <?php echo nl2br(e($log['notes'])); ?>
                    </p>

                    <?php if ($recs !== ''): ?>
                        <div style="margin-top:14px; padding:14px 16px; border-radius:var(--radius-sm); background-color:var(--bg-turquoise-soft); border:1px solid var(--success-border); font-size:13.5px; color:var(--accent-teal);">
                            <strong>Specialist Aftercare Guidance:</strong> <?php echo e($recs); ?>
                        </div>
                    <?php endif; ?>
                </div>
            </article>
        <?php endforeach; ?>
    <?php else: ?>
        <div class="panel-card" style="text-align: center; padding: 48px 24px;">
            <img src="icon/skinjourney.svg" alt="" style="width: 36px; height: 36px; margin: 0 auto 14px; opacity: 0.7;" onerror="this.style.display='none'">
            <h2 style="font-size: 24px; margin-bottom: 8px;">Your Skin Timeline Is Ready</h2>
            <p style="color: var(--text-secondary); max-width: 46ch; margin: 0 auto 22px;">
                Your treatment specialist has not recorded a skin assessment entry yet. Progress photographs, clinical notes, and homecare plans appear here automatically after your visit.
            </p>
            <a href="booking.php" class="btn btn-primary btn-sm">Schedule a Consultation &rarr;</a>
        </div>
    <?php endif; ?>
</div>

<?php include 'footer.php'; ?>
