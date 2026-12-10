<?php
require_once 'connectdb.php';
require_once 'auth.php';

$user = require_login($conn);


$featured_products = [];
$fp_res = mysqli_query($conn, 'SELECT id, product_name, category, price, stock, image_url FROM products ORDER BY id ASC LIMIT 4');
if ($fp_res) {
    while ($r = mysqli_fetch_assoc($fp_res)) {
        $featured_products[] = $r;
    }
}

$all_services = [];
$srv_res = mysqli_query($conn, 'SELECT id, service_name FROM services ORDER BY id ASC');
if ($srv_res) {
    while ($r = mysqli_fetch_assoc($srv_res)) {
        $all_services[] = $r;
    }
}

$all_products = [];
$prd_res = mysqli_query($conn, 'SELECT id, product_name FROM products ORDER BY id ASC');
if ($prd_res) {
    while ($r = mysqli_fetch_assoc($prd_res)) {
        $all_products[] = $r;
    }
}


$has_extended = db_column_exists($conn, 'service_feedback', 'is_sample');
$rev_sql = $has_extended
    ? 'SELECT f.id, f.service_id, f.product_id, f.item_title, f.username, f.rating, f.feedback_text, f.is_verified, f.is_sample, COALESCE(f.review_date, DATE(f.created_at)) AS display_date, s.service_name, p.product_name
       FROM service_feedback f
       LEFT JOIN services s ON f.service_id = s.id
       LEFT JOIN products p ON f.product_id = p.id
       ORDER BY f.id DESC'
    : 'SELECT f.id, f.service_id, f.username, f.rating, f.feedback_text, DATE(f.created_at) AS display_date, s.service_name
       FROM service_feedback f
       LEFT JOIN services s ON f.service_id = s.id
       ORDER BY f.id DESC';

$reviews = [];
$dist = [5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0];
$rating_sum = 0;
$sample_count = 0;

$rev_res = mysqli_query($conn, $rev_sql);
if ($rev_res) {
    while ($row = mysqli_fetch_assoc($rev_res)) {
        $star = max(1, min(5, (int)$row['rating']));
        $dist[$star]++;
        $rating_sum += $star;
        $isSample = isset($row['is_sample']) && ((int)$row['is_sample'] === 1);
        if ($isSample) {
            $sample_count++;
        }
        $reviews[] = [
            'id' => (int)$row['id'],
            'reviewer' => safe_reviewer_label($row['username']),
            'rating' => $star,
            'text' => $row['feedback_text'],
            'item_title' => $row['item_title'] ?? $row['service_name'] ?? $row['product_name'] ?? 'GlowCare Studio',
            'is_verified' => isset($row['is_verified']) ? ((int)$row['is_verified'] === 1) : true,
            'is_sample' => $isSample,
            'review_date' => $row['display_date'] ?: date('Y-m-d'),
        ];
    }
}

$total_reviews = count($reviews);
$avg_rating = $total_reviews > 0 ? round($rating_sum / $total_reviews, 1) : 0.0;

$page_title = 'Home';
include 'header.php';
?>


<section class="glow-hero-slider" id="about" aria-label="Featured Treatments Banner">
    <div class="glow-hero-track" id="heroSliderTrack">
        <div class="glow-hero-slide" style="background-image: url('img/glow-hero.png');">
            <div class="glow-hero-scrim">
                <div class="glow-hero-inner">
                    <div class="glow-hero-kicker">
                        <span class="glow-kicker-line" aria-hidden="true"></span>
                        <span>NEW SEASON, NEW LIGHT</span>
                    </div>
                    <h1>Meet your best skin.</h1>
                    <p>Personalised plans and intelligent treatments for radiance that lasts beyond the appointment.</p>
                    <a href="booking.php" class="btn-mint-pill">
                        <span>Book a consultation</span>
                        <span aria-hidden="true">&rarr;</span>
                    </a>
                </div>
            </div>
        </div>

        <div class="glow-hero-slide" style="background-image: url('img/glow-facial.jpg');">
            <div class="glow-hero-scrim">
                <div class="glow-hero-inner">
                    <div class="glow-hero-kicker">
                        <span class="glow-kicker-line" aria-hidden="true"></span>
                        <span>THE GLOW FACIAL</span>
                    </div>
                    <h1>Clinical Glass-Skin Hydration.</h1>
                    <p>Ultrasonic enzyme renewal paired with cryo botanical moisture veils and LED light therapy.</p>
                    <a href="services.php" class="btn-mint-pill">
                        <span>Explore facials</span>
                        <span aria-hidden="true">&rarr;</span>
                    </a>
                </div>
            </div>
        </div>

        <div class="glow-hero-slide" style="background-image: url('img/lift-define.jpg');">
            <div class="glow-hero-scrim">
                <div class="glow-hero-inner">
                    <div class="glow-hero-kicker">
                        <span class="glow-kicker-line" aria-hidden="true"></span>
                        <span>SCULPT &amp; CONTOUR</span>
                    </div>
                    <h1>Natural Lift &amp; Define.</h1>
                    <p>Myofascial and rose-quartz lymphatic drainage crafted to awaken facial poise without downtime.</p>
                    <a href="booking.php?service_id=2" class="btn-mint-pill">
                        <span>Reserve Lift &amp; Define</span>
                        <span aria-hidden="true">&rarr;</span>
                    </a>
                </div>
            </div>
        </div>

        <div class="glow-hero-slide" style="background-image: url('img/reset-ritual.jpg');">
            <div class="glow-hero-scrim">
                <div class="glow-hero-inner">
                    <div class="glow-hero-kicker">
                        <span class="glow-kicker-line" aria-hidden="true"></span>
                        <span>HOLISTIC WELLNESS</span>
                    </div>
                    <h1>The Reset Ritual.</h1>
                    <p>Warm rosewater aromatic compress and barrier-restoring botanical balms in calm silence.</p>
                    <a href="services.php" class="btn-mint-pill">
                        <span>Browse full menu</span>
                        <span aria-hidden="true">&rarr;</span>
                    </a>
                </div>
            </div>
        </div>
    </div>

    <button type="button" id="heroPrevBtn" class="hero-nav-btn hero-nav-prev" aria-label="Previous slide">&lsaquo;</button>
    <button type="button" id="heroNextBtn" class="hero-nav-btn hero-nav-next" aria-label="Next slide">&rsaquo;</button>
    <div class="hero-dots" aria-label="Slide pagination">
        <button type="button" class="hero-dot is-active" data-hero-dot="0" aria-label="Slide 1"></button>
        <button type="button" class="hero-dot" data-hero-dot="1" aria-label="Slide 2"></button>
        <button type="button" class="hero-dot" data-hero-dot="2" aria-label="Slide 3"></button>
        <button type="button" class="hero-dot" data-hero-dot="3" aria-label="Slide 4"></button>
    </div>
</section>


<section class="philosophy-band" id="philosophy">
    <div class="philosophy-inner">
        <div class="philosophy-label">01 / OUR PHILOSOPHY</div>
        <div class="philosophy-content">
            <h2>Beauty shouldn&rsquo;t feel<br>like a formula.</h2>
            <div class="philosophy-sub">
                <p>
                    We combine skin intelligence, high-touch care, and a modern point of view. No noise. No one-size-fits-all routines. Just considered treatments that work with you.
                </p>
                <a href="progress.php" class="philosophy-link">
                    <span>Explore Skin Journal</span>
                    <span aria-hidden="true">&rarr;</span>
                </a>
            </div>
        </div>
    </div>
</section>


<section class="trio-band" aria-label="Signature Treatments">
    <a href="booking.php?service_id=1" class="trio-card trio-card-photo" style="background-image: url('img/glow-facial.jpg');">
        <div class="trio-photo-scrim trio-scrim-emerald">
            <div class="trio-tag">Facial Therapeutics</div>
            <div class="trio-footer">
                <div>
                    <h3>The Glow Facial</h3>
                    <p>75 min &middot; from RM 180</p>
                </div>
                <span class="trio-arrow" aria-hidden="true">&rarr;</span>
            </div>
        </div>
    </a>

    <a href="booking.php?service_id=2" class="trio-card trio-card-photo" style="background-image: url('img/lift-define.jpg');">
        <div class="trio-photo-scrim trio-scrim-charcoal">
            <div class="trio-tag">Sculpting &amp; Contour</div>
            <div class="trio-footer">
                <div>
                    <h3>Lift <em>&amp;</em> Define</h3>
                    <p>60 min &middot; from RM 165</p>
                </div>
                <span class="trio-arrow" aria-hidden="true">&rarr;</span>
            </div>
        </div>
    </a>

    <a href="booking.php?service_id=3" class="trio-card trio-card-photo" style="background-image: url('img/reset-ritual.jpg');">
        <div class="trio-photo-scrim trio-scrim-rose">
            <div class="trio-tag">Holistic Sanctuary</div>
            <div class="trio-footer">
                <div>
                    <h3>Reset Ritual</h3>
                    <p>90 min &middot; from RM 220</p>
                </div>
                <span class="trio-arrow" aria-hidden="true">&rarr;</span>
            </div>
        </div>
    </a>
</section>

<div class="page-container">
    
    <?php if (!empty($featured_products)): ?>
        <section class="section-block" id="boutique-preview">
            <div class="section-heading">
                <div class="page-kicker">02 / CURATED APOTHECARY</div>
                <h2>Homecare Formulations</h2>
                <p>Botanical essentials formulated to extend in-clinic barrier radiance between visits.</p>
            </div>

            <div class="catalog-grid">
                <?php foreach ($featured_products as $prod):
                    $pid = (int)$prod['id'];
                    $stock = (int)$prod['stock'];
                    $pimg = safe_asset_name($prod['image_url'] ?? 'cleanser.png', [], 'cleanser.png');
                ?>
                    <article class="catalog-card">
                        <div class="catalog-media">
                            <img src="img/<?php echo e($pimg); ?>" alt="<?php echo e($prod['product_name']); ?>">
                        </div>
                        <div class="catalog-body">
                            <div class="catalog-meta"><?php echo e($prod['category'] ?? 'Apothecary'); ?></div>
                            <h3 class="catalog-title"><?php echo e($prod['product_name']); ?></h3>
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
        </section>
    <?php endif; ?>

    
    <section class="section-block" id="gallery">
        <div class="section-heading">
            <div class="page-kicker">03 / PROVEN OUTCOMES</div>
            <h2>Transformation Journeys</h2>
            <p>Visual milestone outcomes recorded across our therapeutic skin and hair restoration tracks.</p>
        </div>

        <div class="gallery-grid">
            <article class="gallery-card">
                <div class="gallery-media">
                    <img src="img/before&after.png" alt="Clinical Anti-Aging Laser Therapy Before and After">
                </div>
                <div class="gallery-body">
                    <h3>Clinical Anti-Aging Laser Therapy</h3>
                    <p>Visible softening of expression lines and balanced tone across four guided sessions.</p>
                </div>
            </article>

            <article class="gallery-card">
                <div class="gallery-media">
                    <img src="img/before&afterhair.png" alt="Deep Keratin Hair Spa Restoration Before and After">
                </div>
                <div class="gallery-body">
                    <h3>Deep Keratin Hair Spa Restoration</h3>
                    <p>Reversing thermal cuticle stress for restored elasticity, smoothness, and natural shine.</p>
                </div>
            </article>
        </div>
    </section>

    
    <section class="section-block" id="feedback">
        <div class="section-heading">
            <div class="page-kicker">04 / CLIENT REFLECTIONS</div>
            <h2>Words From Our Studio</h2>
            <p>
                Transparent client reflections across treatments and apothecary care
                <?php if ($sample_count > 0): ?>
                    (<?php echo (int)$sample_count; ?> marked sample demonstration testimonials alongside live member reviews).
                <?php endif; ?>
            </p>
        </div>

        <?php if ($total_reviews > 0): ?>
            <div class="reviews-overview">
                <div>
                    <div class="reviews-score-big" id="reviews-avg-score"><?php echo number_format($avg_rating, 1); ?></div>
                    <div class="star-rating" style="font-size: 18px; margin: 4px 0;">
                        <?php echo str_repeat('★', (int)round($avg_rating)) . str_repeat('☆', 5 - (int)round($avg_rating)); ?>
                    </div>
                    <div style="font-size: 13px; color: var(--text-secondary);">
                        Based on <strong id="reviews-total-count" class="tabular-nums"><?php echo (int)$total_reviews; ?></strong> studio reflection<?php echo $total_reviews === 1 ? '' : 's'; ?>
                    </div>
                </div>

                <div>
                    <?php for ($s = 5; $s >= 1; $s--):
                        $cnt = $dist[$s];
                        $pct = $total_reviews > 0 ? round(($cnt / $total_reviews) * 100) : 0;
                    ?>
                        <div class="rating-bar-row">
                            <span class="tabular-nums"><?php echo $s; ?> ★</span>
                            <div class="rating-bar-track">
                                <div class="rating-bar-fill" style="width: <?php echo (int)$pct; ?>%;"></div>
                            </div>
                            <span class="tabular-nums" style="text-align:right;"><?php echo (int)$cnt; ?></span>
                        </div>
                    <?php endfor; ?>
                </div>
            </div>

            <div class="marquee-controls">
                <span style="font-size: 13px; color: var(--text-secondary);">
                    Hover or drag horizontally to read comfortably
                </span>
                <button type="button" id="marquee-pause-btn" class="btn btn-outline btn-sm" aria-pressed="false">
                    Pause stream
                </button>
            </div>

            <div class="marquee-viewport" id="reviews-marquee" role="region" aria-label="Customer reviews carousel">
                <div class="marquee-track" id="reviews-marquee-track">
                    <div class="marquee-group">
                        <?php foreach ($reviews as $rev):
                            $initials = strtoupper(substr($rev['reviewer'], 0, 2));
                            $starsStr = str_repeat('★', $rev['rating']) . str_repeat('☆', 5 - $rev['rating']);
                        ?>
                            <article class="marquee-card">
                                <div>
                                    <div class="marquee-card-top">
                                        <span class="star-rating"><?php echo $starsStr; ?></span>
                                        <span class="review-source-note">
                                            <?php
                                            if ($rev['is_sample']) {
                                                echo 'Sample Demo';
                                            } elseif ($rev['is_verified']) {
                                                echo 'Verified Visit';
                                            } else {
                                                echo 'Member Review';
                                            }
                                            ?>
                                        </span>
                                    </div>
                                    <p class="feedback-quote">&ldquo;<?php echo e($rev['text']); ?>&rdquo;</p>
                                </div>
                                <div class="feedback-author">
                                    <div class="avatar-circle"><?php echo e($initials); ?></div>
                                    <div class="feedback-meta">
                                        <h4><?php echo e($rev['reviewer']); ?></h4>
                                        <span><?php echo e($rev['item_title']); ?> &middot; <?php echo e($rev['review_date']); ?></span>
                                    </div>
                                </div>
                            </article>
                        <?php endforeach; ?>
                    </div>
                </div>
            </div>
        <?php else: ?>
            <div class="panel-card" style="text-align:center; padding:42px 24px;">
                <p style="color:var(--text-secondary);">No studio reflections have been posted yet. Be the first member to share your experience below.</p>
            </div>
        <?php endif; ?>

        
        <div class="review-composer">
            <div style="margin-bottom: 18px;">
                <div class="page-kicker" style="margin-bottom:4px;">Your Voice</div>
                <h3 style="font-size: 28px;">Share Your Experience</h3>
                <p style="font-size: 14px; color: var(--text-secondary);">Select the treatment or formulation you tried and tell future guests how your skin felt.</p>
            </div>

            <div id="review-form-msg" hidden></div>

            <form id="home-review-form" method="POST" action="services.php" novalidate>
                <?php echo csrf_field(); ?>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:16px; margin-bottom:16px;">
                    <div class="form-group" style="margin-bottom:0;">
                        <label class="form-label" for="review-target">Treatment or Product</label>
                        <select id="review-target" name="target_item" class="form-control">
                            <optgroup label="Treatments">
                                <?php foreach ($all_services as $s): ?>
                                    <option value="service:<?php echo (int)$s['id']; ?>"><?php echo e($s['service_name']); ?></option>
                                <?php endforeach; ?>
                            </optgroup>
                            <optgroup label="Skincare Formulations">
                                <?php foreach ($all_products as $p): ?>
                                    <option value="product:<?php echo (int)$p['id']; ?>"><?php echo e($p['product_name']); ?></option>
                                <?php endforeach; ?>
                            </optgroup>
                        </select>
                    </div>

                    <div class="form-group" style="margin-bottom:0;">
                        <label class="form-label">Star Rating</label>
                        <input type="hidden" name="rating" value="5">
                        <div class="star-picker" role="group" aria-label="Select star rating">
                            <?php for ($i = 1; $i <= 5; $i++): ?>
                                <button type="button" class="star-btn is-active" data-star-value="<?php echo $i; ?>" aria-label="<?php echo $i; ?> stars">★</button>
                            <?php endfor; ?>
                        </div>
                    </div>
                </div>

                <div class="form-group">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <label class="form-label" for="review-text">Your Reflection (8–500 characters)</label>
                        <span id="review-char-count" class="tabular-nums" style="font-size:12px; color:var(--text-muted);">0 / 500</span>
                    </div>
                    <textarea id="review-text" name="feedback_text" class="form-control" maxlength="500" placeholder="How did your treatment or daily skincare ritual feel?" required></textarea>
                </div>

                <button type="submit" class="btn btn-primary">Publish Reflection</button>
            </form>
        </div>
    </section>

    <section class="home-closing-cta">
        <div class="page-kicker">Signed in as <?php echo e($user['name']); ?></div>
        <h2>Ready To Reveal Your Radiance?</h2>
        <p>Reserve your upcoming facial, hair restoration, or shop dermatologist-balanced formulas.</p>
        <div class="closing-cta-actions">
            <a href="booking.php" class="btn btn-primary">Book a treatment &rarr;</a>
            <a href="shop.php" class="btn btn-outline">Explore skincare shop</a>
        </div>
    </section>
</div>

<?php include 'footer.php'; ?>
