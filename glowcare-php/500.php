<?php
http_response_code(500);
$msg = $error_context_message ?? 'Our digital studio encountered an unexpected pause while completing your request.';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>500 Temporary Pause — glow</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="auth-page">
    <div class="auth-card" style="text-align: center; max-width: 500px;">
        <div class="page-kicker" style="margin-bottom: 10px;">500 &middot; Temporary Service Pause</div>
        <h1 style="font-size: 34px; margin-bottom: 12px;">Please Pause &amp; Refresh</h1>
        <p style="color: var(--text-secondary); margin-bottom: 26px; font-size: 14.5px; line-height: 1.7;">
            <?php echo htmlspecialchars((string)$msg, ENT_QUOTES, 'UTF-8'); ?>
        </p>
        <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <a href="index.php" class="btn btn-primary">Return to Entrance</a>
            <a href="home.php" class="btn btn-outline">Studio Home</a>
        </div>
    </div>
</div>
</body>
</html>
