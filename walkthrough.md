# Security Summary

**Reviewed Files**: 17 PHP, CSS, and SQL files (`glowcare-php/`)
**Issues Resolved**: 11

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| SQL Query Injection | `login.php`, `register.php`, `account.php`, `booking.php`, `cart.php`, `checkout.php`, `payment.php`, `progress.php`, `services.php`, `shop.php` | Multiple | User inputs and session values were interpolated directly into `mysqli_query` strings. | High | Fixed | Replaced all dynamic queries with parameterized `mysqli_prepare` / `mysqli_stmt_bind_param` statements. |
| Client-Side Price Tampering | `checkout.php`, `payment.php` | 91 / 12 | `checkout.php` sent `payment_amount` in a hidden form field and `payment.php` trusted `$_POST['payment_amount']`. | High | Fixed | Removed the client price field and recomputed all totals strictly server-side from database prices inside an atomic transaction. |
| Cross-User Booking Exposure | `checkout.php`, `payment.php` | 19 / 21 | `SELECT ... FROM appointments ORDER BY id DESC LIMIT 1` lacked a `user_id` filter and `booking.php` never saved `user_id`. | High | Fixed | Added `user_id` and `payment_status` to `appointments`, saved `user_id` on booking, and scoped checkout/payment strictly to the signed-in user. |
| Missing Admin Access Control | `dashboard.php` | 1 | `dashboard.php` contained a duplicate registration form with no admin role enforcement. | High | Fixed | Added `role` (`user`/`admin`) to `users`, built a dedicated Admin Console in `dashboard.php`, and enforced `require_admin()` on every request. |
| Weak Password Storage | `login.php`, `register.php` | 6 / 8 | Passwords used unsalted `md5()` (or plaintext in the duplicate file) and lacked duplicate email or length checks. | High | Fixed | Switched to `password_hash(..., PASSWORD_DEFAULT)` and `password_verify()`, with seamless hash upgrades for existing MD5 records. |
| Missing CSRF Protection | All POST forms | Multiple | State-changing forms (`booking`, `cart`, `checkout`, `payment`, `account`, `services`, `shop`, `dashboard`) lacked request tokens. | Medium | Fixed | Added per-session cryptographic `csrf_token()` and `verify_csrf()` checks on all POST handlers, plus POST-only cart clearing. |
| Double-Booking & Past Dates | `booking.php` | 15 | Users could book past dates or reserve an already-taken service/date/time slot, and the page lacked a login guard. | Medium | Fixed | Enforced `require_login()`, validated future dates and allowed slots, and blocked taken slots both in the UI and server-side before insert. |
| Unescaped Output (XSS) | `account.php`, `progress.php`, `home.php`, `services.php` | Multiple | Database fields such as `service_name`, `appointment_date`, and `user_name` were echoed unescaped. | Medium | Fixed | Escaped all dynamic HTML output with `e()` (`htmlspecialchars(..., ENT_QUOTES, 'UTF-8')`). |
| Broken Sign-Out Link | `account.php`, `header.php` | 40 | `account.php` linked to `login.php?action=logout`, which never destroyed the session. | Medium | Fixed | Added `logout.php` to clear `$_SESSION`, expire the session cookie, and destroy the session before redirecting. |
| Missing File Upload Validation | `dashboard.php` | 132 | Skin progress photo uploads needed strict type, size, and path confinement checks. | Medium | Fixed | Validated MIME type via `finfo`, enforced 3 MB limit, and saved randomized filenames inside `uploads/`. |
| Database Error Leakage | `connectdb.php` | 4 | Raw `mysqli_connect_error()` was printed directly to the page. | Low | Fixed | Logged connection errors via `error_log()` and displayed a generic non-sensitive error notice. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Authentication & Sessions | `connectdb.php`, `auth.php`, `login.php` | Sets `httponly` and `SameSite=Lax` cookies, regenerates session IDs on sign-in, and re-validates the user record on protected routes. |
| Database Queries | All `glowcare-php/*.php` | Uses prepared statements (`mysqli_prepare`) with explicit parameter types across all reads and writes. |
| Payment Integrity | `payment.php` | Computes payable appointment and cart totals strictly on the server inside `mysqli_begin_transaction` with atomic stock checks. |
| Role Separation | `auth.php`, `dashboard.php` | Enforces `require_admin()` for admin actions and restricts public registration strictly to the `user` role once an admin exists. |

## PoC Verification

### Tampered Payment Amount Rejection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Side Price Manipulation |
| Impact | High |
| Affected File | `glowcare-php/payment.php:58` |
| Test Scenario | A signed-in client with an RM 180.00 facial booking and RM 68.00 cleanser in cart submits a forged POST body containing `payment_amount=0.01`. |

#### How It Was Fixed
Removed the hidden `payment_amount` field from `checkout.php` and refactored `payment.php` to compute `$checkout['total']` strictly from database records (`appointments` + `products`) for the authenticated `$_SESSION['user_id']`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Forged `POST` arrives at `payment.php` with `payment_amount=0.01` | Request enters `execute_payment` handler |
| 2 | `verify_csrf()` validates token, then `calculate_user_checkout($conn, $uid)` queries DB prices (`payment.php:10, 67`) | Ignores `$_POST['payment_amount']`; computes RM 248.00 |
| 3 | `INSERT INTO orders` records `$grand_total = 248.00` inside transaction (`payment.php:86`) | **Handled Safely** |

#### Conclusion
**Fix Verified** — Clients cannot alter order totals because `payment.php` ignores submitted amounts and derives totals solely from server-side database prices.

### Unauthorized Admin Console Access
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Role Authorization |
| Impact | High |
| Affected File | `glowcare-php/dashboard.php:5` |
| Test Scenario | A standard client (`role = 'user'`) navigates directly to `/dashboard.php` or posts `update_appointment_status=1`. |

#### How It Was Fixed
Added `require_admin($conn)` at the top of `dashboard.php` (`auth.php:76`), which fetches the active user's role freshly from MySQL and redirects non-admin users to `home.php`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Standard client sends GET or POST request to `dashboard.php` | Hits `require_admin($conn)` at `dashboard.php:6` |
| 2 | `current_user($conn)` confirms `role === 'user'` (`auth.php:78`) | Role check fails `'admin'` equality |
| 3 | Server emits `Location: home.php` and calls `exit()` (`auth.php:79`) | **Handled Safely** |

#### Conclusion
**Fix Verified** — All administrative views and mutations are inaccessible to standard client accounts and unauthenticated visitors.
