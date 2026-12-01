<?php
/**
 * Safari Traveller enquiry endpoint.
 * Lives on the cPanel server at /api/enquiry.php. The website (Cloudflare) posts JSON here.
 * Saves the enquiry in the `enquiries` table, emails the team, replies to the traveller, returns a reference.
 */
declare(strict_types=1);
require_once __DIR__ . '/../config.php';

const ST_NOTIFY = 'mike@safariweb.online';
const ST_FROM   = 'enquiries@safari-traveller.com';
$allowed = '~^https://((www\.)?safari-traveller\.com|([a-z0-9-]+\.)?safari-traveller\.pages\.dev)$|^http://localhost(:\d+)?$~';

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin && preg_match($allowed, $origin)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
}
header('Content-Type: application/json; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
function out(int $code, array $body): void { http_response_code($code); echo json_encode($body); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['ok' => false, 'error' => 'Use POST']);

$in = json_decode(file_get_contents('php://input') ?: '', true);
if (!is_array($in)) out(400, ['ok' => false, 'error' => 'Invalid request']);
$clean = fn($v, int $max) => mb_substr(trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', (string)($v ?? ''))), 0, $max);
if ($clean($in['company'] ?? '', 50) !== '') out(200, ['ok' => true, 'ref' => 'ST-0']); // honeypot: bots fill this

$name = $clean($in['name'] ?? '', 120);
$email = $clean($in['email'] ?? '', 190);
$phone = $clean($in['phone'] ?? '', 60);
$subject = $clean($in['subject'] ?? 'Plan my safari', 150);
$message = $clean($in['message'] ?? '', 4000);
$page = $clean($in['page'] ?? '', 300);
$guests = max(1, min(40, (int)($in['guests'] ?? 2)));
$date = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)$v) ? $v : null;
$from = $date($in['arrive'] ?? ''); $to = $date($in['depart'] ?? '');
$pid = (int)($in['property_id'] ?? 0);
if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) out(422, ['ok' => false, 'error' => 'Name and a valid email are required']);
if (preg_match('/[\r\n]/', $name . $email . $subject)) out(422, ['ok' => false, 'error' => 'Invalid characters']);
if (!preg_match('~^https?://~', $page)) $page = 'https://safari-traveller.com/';

$stored = "[$subject] " . ($message !== '' ? $message : '(no message)') . "\nSent from: $page";
$ref = null;
try {
    $db = getDB();
    $recent = $db->prepare('SELECT COUNT(*) FROM enquiries WHERE visitor_email = ? AND created_at > (NOW() - INTERVAL 2 MINUTE)');
    $recent->execute([$email]);
    if ((int)$recent->fetchColumn() >= 3) out(429, ['ok' => false, 'error' => 'Too many enquiries, please wait a minute']);
    $st = $db->prepare('INSERT INTO enquiries (property_id, visitor_name, visitor_email, visitor_phone, travel_date_from, travel_date_to, guest_count, message, status) VALUES (?,?,?,?,?,?,?,?,?)');
    $st->execute([$pid, $name, $email, $phone ?: null, $from, $to, $guests, $stored, 'new']);
    $ref = 'ST-' . $db->lastInsertId();
} catch (Throwable $e) {
    // Never lose an enquiry: keep a copy on disk outside the web root if the database refuses it.
    $ref = 'ST-F' . date('ymdHis');
    @file_put_contents(dirname(__DIR__, 2) . '/st-enquiries-fallback.log', json_encode(['ref' => $ref, 'at' => date('c'), 'name' => $name, 'email' => $email, 'phone' => $phone, 'from' => $from, 'to' => $to, 'guests' => $guests, 'message' => $stored, 'error' => $e->getMessage()]) . "\n", FILE_APPEND | LOCK_EX);
}

$headers = "From: Safari Traveller <" . ST_FROM . ">\r\nReply-To: $name <$email>\r\nContent-Type: text/plain; charset=utf-8";
$body = "New enquiry $ref\n\nAbout: $subject\nName: $name\nEmail: $email\nPhone: " . ($phone ?: '-') . "\nDates: " . ($from ?: 'open') . " to " . ($to ?: 'open') . "\nGuests: $guests\n\n$message\n\nSent from this page: $page\nAll enquiries: https://safari-traveller.com/admin/";
@mail(ST_NOTIFY, "Safari Traveller enquiry $ref: $subject", $body, $headers, '-f' . ST_FROM);
$reply = "Hello $name,\n\nThank you for your enquiry about \"$subject\". Your reference is $ref.\n\nWe are checking availability and prices and will reply within one working day. To add anything, just reply to this email.\n\nSafari Traveller\nHoedspruit, South Africa\n+27 67 566 0266\n$page";
@mail($email, "We have your safari enquiry ($ref)", $reply, "From: Safari Traveller <" . ST_FROM . ">\r\nReply-To: " . ST_NOTIFY . "\r\nContent-Type: text/plain; charset=utf-8", '-f' . ST_FROM);
out(200, ['ok' => true, 'ref' => $ref]);
