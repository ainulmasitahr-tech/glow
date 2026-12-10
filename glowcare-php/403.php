<?php
http_response_code(403);
$page_title = 'Access Restricted';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>403 Access Restricted — glow</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="auth-page">
    <div class="auth-card" style="text-align: center; max-width: 480px;">
        <div class="page-kicker" style="margin-bottom: 10px;">403 &middot; Restricted Sanctuary</div>
        <h1 style="font-size: 36px; margin-bottom: 12px;">Private Access Only</h1>
        <p style="color: var(--text-secondary); margin-bottom: 26px; font-size: 14.5px; line-height: 1.7;">
            This studio section requires specialist or administrator privileges, or your security token expired.
        </p>
        <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <a href="home.php" class="btn btn-primary">Return to Studio Home</a>
            <a href="login.php" class="btn btn-outline">Sign In Again</a>
        </div>
    </div>
</div>
</body>
</html>
