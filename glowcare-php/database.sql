
CREATE DATABASE IF NOT EXISTS `beauty`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `beauty`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `username` VARCHAR(80) DEFAULT NULL,
  `email` VARCHAR(160) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `services` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `service_name` VARCHAR(150) NOT NULL,
  `category` VARCHAR(60) NOT NULL DEFAULT 'Facial Therapeutics',
  `description` TEXT DEFAULT NULL,
  `benefits` TEXT DEFAULT NULL,
  `duration_min` INT UNSIGNED NOT NULL DEFAULT 60,
  `price` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `image_url` VARCHAR(255) DEFAULT 'glow-facial.jpg',
  `is_available` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `products` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_name` VARCHAR(150) NOT NULL,
  `category` VARCHAR(60) NOT NULL DEFAULT 'Serums & Elixirs',
  `description` TEXT DEFAULT NULL,
  `benefits` TEXT DEFAULT NULL,
  `price` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `stock` INT UNSIGNED NOT NULL DEFAULT 50,
  `image_url` VARCHAR(255) DEFAULT 'cleanser.png',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cart_items` (
  `user_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `product_id`),
  KEY `idx_cart_items_product` (`product_id`),
  CONSTRAINT `fk_cart_items_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cart_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `appointments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `service_id` INT UNSIGNED NOT NULL,
  `appointment_date` DATE NOT NULL,
  `appointment_time` VARCHAR(10) NOT NULL,
  `notes` VARCHAR(255) DEFAULT NULL,
  `status` ENUM('Pending', 'Confirmed', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Pending',
  `payment_status` ENUM('Unpaid', 'Paid') NOT NULL DEFAULT 'Unpaid',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_appointments_user` (`user_id`),
  UNIQUE KEY `uniq_appointments_slot` (`service_id`, `appointment_date`, `appointment_time`),
  CONSTRAINT `fk_appointments_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_appointments_service` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `total_amount` DECIMAL(10,2) NOT NULL,
  `status` ENUM('Paid', 'Processing', 'Completed', 'Refunded') NOT NULL DEFAULT 'Paid',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_orders_user` (`user_id`),
  CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NOT NULL,
  `item_type` ENUM('product', 'service') NOT NULL,
  `item_id` INT UNSIGNED NOT NULL,
  `item_name` VARCHAR(150) NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `unit_price` DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_order_items_order` (`order_id`),
  CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `skin_logs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `log_date` DATE NOT NULL,
  `treatment_name` VARCHAR(150) DEFAULT 'Barrier & Radiance Check-In',
  `notes` TEXT NOT NULL,
  `recommendations` TEXT DEFAULT NULL,
  `image_path` VARCHAR(255) DEFAULT NULL,
  `before_image_path` VARCHAR(255) DEFAULT NULL,
  `followup_date` DATE DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_skin_logs_user` (`user_id`),
  CONSTRAINT `fk_skin_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `service_feedback` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `service_id` INT UNSIGNED DEFAULT NULL,
  `product_id` INT UNSIGNED DEFAULT NULL,
  `item_title` VARCHAR(150) DEFAULT NULL,
  `user_id` INT UNSIGNED DEFAULT NULL,
  `username` VARCHAR(120) NOT NULL,
  `rating` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `feedback_text` TEXT NOT NULL,
  `is_verified` TINYINT(1) NOT NULL DEFAULT 1,
  `is_sample` TINYINT(1) NOT NULL DEFAULT 0,
  `review_date` DATE DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_feedback_service` (`service_id`),
  KEY `idx_feedback_product` (`product_id`),
  CONSTRAINT `fk_feedback_service` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ip_address` VARCHAR(45) NOT NULL,
  `email_hash` CHAR(64) NOT NULL,
  `attempts` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `last_attempt_at` DATETIME NOT NULL,
  `locked_until` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_attempt_ip_email` (`ip_address`, `email_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `session_id` VARCHAR(128) NOT NULL,
  `expires` DATETIME NOT NULL,
  `data` TEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`session_id`),
  KEY `idx_sessions_expires` (`expires`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `services` (`service_name`, `category`, `description`, `benefits`, `duration_min`, `price`, `image_url`, `is_available`)
SELECT * FROM (
  SELECT
    'The Glow Facial' AS service_name,
    'Facial Therapeutics' AS category,
    'Ultrasonic enzyme purification paired with cryo-cooled hyaluronic glass-skin infusion and red LED restorative light.' AS description,
    'Deep pore clarity|Immediate barrier plumpness|Zero redness downtime' AS benefits,
    75 AS duration_min,
    180.00 AS price,
    'glow-facial.jpg' AS image_url,
    1 AS is_available
  UNION ALL
  SELECT 'Lift & Define', 'Sculpting & Contour', 'Buccal and myofascial sculpting massage with rose-quartz drainage and firming peptide conductive serum.', 'Refined jawline definition|Depuffed orbital contour|Boosted micro-circulation', 60, 165.00, 'lift-define.jpg', 1
  UNION ALL
  SELECT 'Reset Ritual', 'Holistic Spa', 'Warm rosewater aromatherapy steam, lymphatic shoulder release, and ceramide silk veil compress for nervous-system calm.', 'Restores depleted skin barrier|Deep tension release|Luminous rested finish', 90, 220.00, 'reset-ritual.jpg', 1
  UNION ALL
  SELECT 'Signature Clinical Facial', 'Facial Therapeutics', 'Custom dermatologist-calibrated extraction and gentle lactic micro-resurfacing tailored to weekly barrier metrics.', 'Balanced sebum output|Even luminous texture|Clinician homecare plan', 60, 190.00, 'facial.png', 1
  UNION ALL
  SELECT 'Clinical Anti-Aging Laser Therapy', 'Advanced Aesthetics', 'Non-ablative collagen stimulation laser smoothing fine creases and restoring dermal bounce.', 'Visible firmness progression|Softens expression lines|Even pigmentation tone', 75, 320.00, 'antiaging.png', 1
  UNION ALL
  SELECT 'Deep Keratin Hair Spa Restoration', 'Scalp & Hair', 'Steam-infused amino keratin infusion and microscopic scalp oxygenation for weightless silk strands.', 'Seals split cuticles|Soothes dry scalp|72-hour frizz protection', 60, 195.00, 'hairspa.png', 1
  UNION ALL
  SELECT 'Bridal & Editorial Makeup Artistry', 'Artistry & Events', 'Air-light long-wear complexion sculpting paired with bespoke skincare prep for flash photography.', '14-hour breathable hold|True-skin silk radiance|Personalized touch-up kit', 90, 380.00, 'bridalmakeup.png', 1
  UNION ALL
  SELECT 'Hydra-Barrier Oxygen Infusion', 'Facial Therapeutics', 'Hyperbaric oxygen dome misting niacinamide and chamomile hydrosol for sensitised, travel-weary skin.', 'Calms reactive redness|Replenishes transepidermal water|Safe pre-event glow', 50, 210.00, 'skin-ritual.jpg', 1
) AS seed_services
WHERE NOT EXISTS (SELECT 1 FROM `services` LIMIT 1);

INSERT INTO `products` (`product_name`, `category`, `description`, `benefits`, `price`, `stock`, `image_url`)
SELECT * FROM (
  SELECT
    'Glow Amino Gentle Cleanser' AS product_name,
    'Cleansers' AS category,
    'pH 5.5 oat-amino gel cleanser that lifts sunscreen and city pollution without stripping delicate lipids.' AS description,
    'Soap-free amino surfactants|Centella calm extract|Refillable frosted glass' AS benefits,
    68.00 AS price,
    40 AS stock,
    'cleanser.png' AS image_url
  UNION ALL
  SELECT 'Luminous Vitamin C Serum', 'Serums & Elixirs', 'Stabilized 15% ethylated ascorbic acid with ferulic botanicals for morning antioxidant luminosity.', 'Fades post-blemish marks|Non-sticky silk absorption|Dark UV-shielded dropper', 115.00, 35, 'vitcserum.png'
  UNION ALL
  SELECT 'Ceramide Barrier Recovery Cream', 'Moisturizers', 'Rich cashmere-textured cream blending 5 bio-identical ceramides, squalane, and madecassoside.', 'Locks hydration 48 hours|Calms post-laser sensitivity|Fragrance-free formula', 128.00, 28, 'barrier-cream.jpg'
  UNION ALL
  SELECT 'Rose & Mint Hydro-Essence Mist', 'Mists & Toners', 'Micro-fine Damask rose and wild spearmint distillate infused with panthenol to refresh makeup or bare skin.', 'Instant cooling hydration|Refines visible pores|Airline-friendly glass atomizer', 84.00, 45, 'botanical-mist.jpg'
  UNION ALL
  SELECT 'Peptide Eye & Lip Renewal Elixir', 'Serums & Elixirs', 'Copper tripeptide and cold-pressed camellia oil concentrate that cushions delicate eye and lip contours.', 'Softens crow’s feet|Smooths vertical lip lines|Silky zero-pull glide', 135.00, 22, 'eye-elixir.jpg'
  UNION ALL
  SELECT 'Silk Calm Botanical Cleansing Oil', 'Cleansers', 'Emulsifying rice bran and rosehip seed oil that melts waterproof pigment cleanly with lukewarm water.', 'Zero hazy residue|Nourishes moisture mantle|Rich in omega fatty acids', 92.00, 30, 'pastel-collection.jpg'
  UNION ALL
  SELECT 'Luminous Night Repair Balm', 'Moisturizers', 'Overnight sleeping seal with bakuchiol and evening primrose to renew elasticity while you sleep.', 'Retinol-gentle firming|Plumps dehydration lines|Soft satin finish', 148.00, 18, 'clinic-portrait.jpg'
) AS seed_products
WHERE NOT EXISTS (SELECT 1 FROM `products` LIMIT 1);

INSERT INTO `service_feedback` (`service_id`, `product_id`, `item_title`, `user_id`, `username`, `rating`, `feedback_text`, `is_verified`, `is_sample`, `review_date`)
SELECT * FROM (
  SELECT
    1 AS service_id,
    NULL AS product_id,
    'The Glow Facial' AS item_title,
    NULL AS user_id,
    'Aisha Maisarah' AS username,
    5 AS rating,
    'Walked out with true glass skin and zero redness. The cryo serum step cooled my cheeks immediately.' AS feedback_text,
    1 AS is_verified,
    1 AS is_sample,
    '2026-04-12' AS review_date
  UNION ALL
  SELECT 2, NULL, 'Lift & Define', NULL, 'Nadia Lim', 5, 'My cheekbones looked visibly lifted right after the buccal drainage without any invasive downtime.', 1, 1, '2026-04-18'
  UNION ALL
  SELECT 3, NULL, 'Reset Ritual', NULL, 'Hannah Wong', 5, 'Two hours felt like a week away. The rosewater steam and shoulder release melted months of work stress.', 1, 1, '2026-04-21'
  UNION ALL
  SELECT 6, NULL, 'Deep Keratin Hair Spa Restoration', NULL, 'Chloe Tan', 5, 'My color-damaged ends went from brittle straw to weightless silk after just one keratin steam ritual.', 1, 1, '2026-04-25'
  UNION ALL
  SELECT NULL, 3, 'Ceramide Barrier Recovery Cream', NULL, 'Farah Nabilah', 5, 'Saved my peeling skin barrier in four nights. Rich like cashmere yet absorbs matte before SPF.', 1, 1, '2026-05-01'
  UNION ALL
  SELECT NULL, 2, 'Luminous Vitamin C Serum', NULL, 'Mei Lin', 4, 'Zero sting on sensitive cheeks and faded old acne marks noticeably by week three.', 1, 1, '2026-05-03'
  UNION ALL
  SELECT 5, NULL, 'Clinical Anti-Aging Laser Therapy', NULL, 'Dr. Kavitha Nair', 5, 'Clinical, unhurried, and documented cleanly in my skin journal so I could actually see tone progress.', 1, 1, '2026-05-06'
  UNION ALL
  SELECT NULL, 4, 'Rose & Mint Hydro-Essence Mist', NULL, 'Siti Zulaikha', 5, 'The mist spray is whisper-fine and cools afternoon office tightness right over mineral sunscreen.', 1, 1, '2026-05-08'
  UNION ALL
  SELECT 7, NULL, 'Bridal & Editorial Makeup Artistry', NULL, 'Amira Yusuf', 5, 'Held up through ten hours of outdoor garden portraits in humidity without creasing around smile lines.', 1, 1, '2026-05-10'
  UNION ALL
  SELECT NULL, 1, 'Glow Amino Gentle Cleanser', NULL, 'Faizal Ramli', 5, 'Cleanse feels cushioning rather than squeaky. Calmed jawline congestion within ten days.', 1, 1, '2026-05-12'
  UNION ALL
  SELECT 2, NULL, 'Lift & Define', NULL, 'Jasmine Kaur', 4, 'Subtle natural lift around the jaw and so relaxing I fell asleep halfway through the jade stone pass.', 1, 1, '2026-05-14'
  UNION ALL
  SELECT NULL, 5, 'Peptide Eye & Lip Renewal Elixir', NULL, 'Rachel Chong', 5, 'Softens morning under-eye fine lines before concealer and keeps lips supple overnight.', 1, 1, '2026-05-17'
  UNION ALL
  SELECT 4, NULL, 'Signature Clinical Facial', NULL, 'Daniel Ooi', 4, 'Thoughtful consultation first instead of rushing into extractions. Worth noting evening slots fill fast.', 1, 1, '2026-05-19'
  UNION ALL
  SELECT 8, NULL, 'Hydra-Barrier Oxygen Infusion', NULL, 'Nurul Huda', 3, 'Very soothing post-flight rescue and generous room comfort; I would love an extra 15-minute scalp option.', 1, 1, '2026-05-22'
) AS seed_reviews
WHERE NOT EXISTS (SELECT 1 FROM `service_feedback` LIMIT 1);

