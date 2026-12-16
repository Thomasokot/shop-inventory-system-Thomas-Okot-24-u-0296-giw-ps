-- Sanitized development/demo database dump.
-- Identity data and authentication/reset records have been removed or replaced.
-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 16, 2026 at 02:43 PM
-- Server version: 10.11.16-MariaDB
-- PHP Version: 8.4.27

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `hospital_shop`
--

-- --------------------------------------------------------

--
-- Table structure for table `audit_events`
--

CREATE TABLE `audit_events` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `entity_type` varchar(80) NOT NULL,
  `entity_id` bigint(20) UNSIGNED DEFAULT NULL,
  `reference` varchar(80) DEFAULT NULL,
  `reason` varchar(500) DEFAULT NULL,
  `changes_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`changes_json`)),
  `request_id` char(32) NOT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `audit_events`
--

INSERT INTO `audit_events` (`id`, `user_id`, `action`, `entity_type`, `entity_id`, `reference`, `reason`, `changes_json`, `request_id`, `ip_address`, `created_at`) VALUES
(1, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '838549dde7e4ce2ab47036439a09498b', NULL, '2026-10-31 16:23:40'),
(2, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, 'b40f3a863bc95edb732f492284aab23c', NULL, '2026-10-31 16:47:41'),
(3, 1, 'suppliers.create', 'supplier', 1, NULL, NULL, NULL, 'd10f5f6d98f545aed91096f2e1ca4409', NULL, '2026-10-31 17:00:35'),
(4, 1, 'categories.create', 'category', 1, NULL, NULL, NULL, '16fb6760d47f8dd57b61fe0a4c93c8c9', NULL, '2026-10-31 17:07:36'),
(5, 1, 'products.create', 'product', 1, 'PRD-67E483BEF45E59E2', NULL, NULL, '19cea8273c2198ff3aa6653df908094e', NULL, '2026-10-31 17:17:26'),
(6, 1, 'receipts.create', 'goods_receipt', 1, 'GR-20261031-98E9484F', NULL, NULL, 'dfeb5c91c978c080bc321451d796fc00', NULL, '2026-10-31 17:18:13'),
(7, 1, 'cash.open', 'cash_session', 1, 'CASH-20261031-0FE45D5F', NULL, NULL, '4d44d9ce46c2ac18eb7aa7f565fbd7cf', NULL, '2026-10-31 17:18:31'),
(8, 1, 'sales.create', 'sale', 1, 'SALE-20261031-BD2928EF', NULL, NULL, '34a07dfc2ccdbd946e80f573dac2f7a3', NULL, '2026-10-31 17:23:48'),
(9, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, 'a25e2f5bae206a66f5f373eb48429e20', NULL, '2026-11-01 18:37:47'),
(10, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '36c905b23773112b4ac15a09fe26db50', NULL, '2026-11-07 14:35:14'),
(11, 1, 'auth.change_password', 'user', 1, NULL, NULL, NULL, '0ee2155c1e2b65d4676dbcf15442f63c', NULL, '2026-11-07 14:39:24'),
(13, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '8344c7ea1ddae99fcea68d01807b973c', NULL, '2026-11-07 14:40:43'),
(14, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, 'e465ab6ecf90986efa425e87b2a2626e', NULL, '2026-11-07 14:41:56'),
(15, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '28b3ee13eacc98ccef682976e610459c', NULL, '2026-11-07 14:46:58'),
(16, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '99fbce4007cb86e1b6614523291ddc5b', NULL, '2026-11-07 14:48:09'),
(17, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '2f401b70bef343ba02f09785f7b9679c', NULL, '2026-11-07 15:02:42'),
(18, 1, 'auth.logout', 'user', 1, NULL, NULL, NULL, '9f5ecb59cb0dd610b2c07bd3e86712fb', NULL, '2026-11-07 15:02:54'),
(19, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, 'e5ca09a7bd0ab6ef8d9ff28c7d7211db', NULL, '2026-11-07 15:02:57'),
(20, 1, 'settings.update', 'system_settings', NULL, NULL, NULL, '{\"currency_code\":\"UGX\",\"tax_rate_percent\":\"18.0000\"}', '9d2372d28528946f64f220ffe6b14025', NULL, '2026-11-07 15:04:18'),
(21, 1, 'customers.create', 'customer', 1, NULL, NULL, NULL, '6b2e9e43c37a5b057abd1d4f9d771465', NULL, '2026-11-07 15:06:48'),
(22, 1, 'sales.create', 'sale', 2, 'SALE-20261107-67B92000', NULL, NULL, '34d6968d413494d35b46a2099c5d188c', NULL, '2026-11-07 15:07:39'),
(23, 1, 'credit.payment', 'credit_payment', 1, 'CP-20261107-9AC524DF', NULL, NULL, 'db7842e7cb60837cf948287202c1a629', NULL, '2026-11-07 15:08:30'),
(24, 1, 'cash.close_mismatch', 'cash_session', 1, 'CASH-20261031-0FE45D5F', 'Session remains open; counted cash did not match expected cash.', '{\"expected\":\"5000.00\",\"counted\":\"1000.00\",\"variance\":\"-4000.00\"}', '8c74954f22a5045b00059b8220eece4c', NULL, '2026-11-07 16:03:18'),
(25, 1, 'cash.close', 'cash_session', 1, 'CASH-20261031-0FE45D5F', NULL, '{\"expected\":\"5000.00\",\"counted\":\"5000.00\",\"variance\":\"0.00\"}', '479a83a0b26e0063aa7a47a4118b3349', NULL, '2026-11-07 16:03:40'),
(26, 1, 'auth.logout', 'user', 1, NULL, NULL, NULL, 'e29d9e3f6d7fe54c7a014bccc8b12b29', NULL, '2026-11-07 16:22:23'),
(27, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, 'ebd14af001dd53b277176038abc54c8e', NULL, '2026-11-07 16:22:28'),
(28, 1, 'auth.logout', 'user', 1, NULL, NULL, NULL, '87517e7bde870d140db6b4840239fef4', NULL, '2026-11-07 16:23:56'),
(29, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, 'd6e28d1736dbe7434d517e1aabf95c4e', NULL, '2026-11-07 16:23:58'),
(30, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '535be1c622cf55be1d17de764555b7a4', NULL, '2026-11-08 14:07:35'),
(31, 1, 'auth.logout', 'user', 1, NULL, NULL, NULL, 'c49290fb9da0641bee2d37e6d1849975', NULL, '2026-11-08 14:25:16'),
(32, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '4548b2abd99a77b9929d60da08fea7f8', NULL, '2026-11-08 14:25:44'),
(33, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '64bcabbe330046b80d9f01c37243bf9a', NULL, '2026-11-08 14:29:14'),
(34, 1, 'auth.logout', 'user', 1, NULL, NULL, NULL, '9957012a3d483662be622d492f06b9b0', NULL, '2026-11-08 14:32:49'),
(35, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '53731993f8ba1a1744d2ef47f900b07c', NULL, '2026-11-08 14:38:56'),
(36, 1, 'stock_count.create', 'stock_count', 1, 'COUNT-20261108-F7815726', 'great', NULL, 'f2feb6a06b4e6f26b52f83beef370868', NULL, '2026-11-08 14:45:47'),
(37, 1, 'auth.logout', 'user', 1, NULL, NULL, NULL, 'a2eeb6e9f90128b62126b8cbe711bee9', NULL, '2026-11-08 14:52:08'),
(38, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '0e54a068ea919f1a0e3bb1d5a4669366', NULL, '2026-11-08 14:57:11'),
(39, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '347bd33b29448c37a173b018310f16ff', NULL, '2026-11-08 14:57:37'),
(40, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '74e98b3eb2d249b70fd74e2cb75561e0', NULL, '2026-11-08 15:00:18'),
(41, 1, 'auth.logout', 'user', 1, NULL, NULL, NULL, '968bf4f500aa7287029da9b10ed23e55', NULL, '2026-11-08 15:27:30'),
(42, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '1a51e3393b2ee6c19cd451e44d36d955', NULL, '2026-11-22 20:19:08'),
(43, 1, 'auth.logout', 'user', 1, NULL, NULL, NULL, 'c0012a7fdb8da52db85263cb827303e6', NULL, '2026-11-22 20:21:03'),
(44, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '40733d6d0343c258948574641164e7f3', NULL, '2026-11-22 20:22:02'),
(45, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, 'f89f9851f3325989486481fc5206c1c9', NULL, '2026-11-22 20:22:18'),
(47, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '7ec71696951f9c01484346a90baf47b8', NULL, '2026-12-14 19:00:51'),
(48, 1, 'auth.login', 'user', 1, NULL, NULL, NULL, '4f2aa1900e1e6ba4cfa2bd4104ada778', NULL, '2026-12-14 19:06:32'),
(49, 1, 'cash.open', 'cash_session', 2, 'CASH-20261214-21C42246', NULL, NULL, 'd33a6e9e2ccb789892d2766dde935bb7', NULL, '2026-12-14 19:08:02'),
(50, 1, 'sales.create', 'sale', 3, 'SALE-20261214-98ABA8FB', NULL, NULL, 'ecd5b3672a912d9048d9f5dd58f91476', NULL, '2026-12-14 21:05:35'),
(51, 1, 'quotes.create', 'sales_quote', 1, 'QUO-20261214-9A91BA3D', NULL, NULL, 'fbd217fc0fbb52ee8f46f46d4b5c2d89', NULL, '2026-12-14 21:06:41'),
(52, 1, 'sales.create', 'sale', 4, 'SALE-20261214-CFC5DC56', NULL, NULL, '33f867f48767a28c875215e992a8a743', NULL, '2026-12-14 21:27:07'),
(53, 1, 'sales.reverse', 'sale', 4, 'SALE-20261214-CFC5DC56', 'ggg', NULL, '65edfc3e8716e6321a9594d7a1260605', NULL, '2026-12-14 21:27:48'),
(54, 1, 'customers.create', 'customer', 2, NULL, NULL, NULL, '106833f4dbac72cf2b34da238d00b7b5', NULL, '2026-12-14 21:29:15'),
(55, 1, 'quotes.create', 'sales_quote', 2, 'QUO-20261214-E472607F', NULL, NULL, '106833f4dbac72cf2b34da238d00b7b5', NULL, '2026-12-14 21:29:15'),
(56, 1, 'credit.payment', 'credit_payment', 2, 'CP-20261214-86388587', NULL, NULL, 'd4ae8194900f3f8c6ea274c8d713fe69', NULL, '2026-12-14 21:36:50'),
(57, 1, 'credit.payment', 'credit_payment', 3, 'CP-20261214-7549DEFB', NULL, NULL, '5265bf68b51f8b1474ac7a0287729cce', NULL, '2026-12-14 21:37:01'),
(58, 1, 'sales.create', 'sale', 5, 'SALE-20261214-F4AE5300', NULL, NULL, 'e5fac53f687337723b50c9d6e19dc5bf', NULL, '2026-12-14 21:37:47');

-- --------------------------------------------------------

--
-- Table structure for table `auth_tokens`
--

CREATE TABLE `auth_tokens` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `token_hash` char(64) NOT NULL,
  `device_name` varchar(120) NOT NULL,
  `expires_at` datetime NOT NULL,
  `revoked_at` datetime DEFAULT NULL,
  `last_used_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `auth_tokens`
--

-- Omitted sensitive auth_tokens records from this demo dump.

-- --------------------------------------------------------

--
-- Table structure for table `cash_movements`
--

CREATE TABLE `cash_movements` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `idempotency_key` varchar(100) NOT NULL,
  `session_id` bigint(20) UNSIGNED NOT NULL,
  `movement_type` enum('in','out') NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `source_type` varchar(40) NOT NULL,
  `source_id` bigint(20) UNSIGNED DEFAULT NULL,
  `reason` varchar(500) NOT NULL,
  `created_by` bigint(20) UNSIGNED NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `cash_movements`
--

INSERT INTO `cash_movements` (`id`, `idempotency_key`, `session_id`, `movement_type`, `amount`, `source_type`, `source_id`, `reason`, `created_by`, `created_at`) VALUES
(1, 'credit-payment-1', 1, 'in', 500.00, 'credit_payment', 1, 'Credit account payment CP-20261107-9AC524DF', 1, '2026-11-07 15:08:30'),
(2, 'sale-reversal-4', 2, 'out', 2360.00, 'sale_reversal', 4, 'Cash refund: ggg', 1, '2026-12-14 21:27:48'),
(3, 'credit-payment-2', 2, 'in', 1000.00, 'credit_payment', 2, 'Credit account payment CP-20261214-86388587', 1, '2026-12-14 21:36:50'),
(4, 'credit-payment-3', 2, 'in', 860.00, 'credit_payment', 3, 'Credit account payment CP-20261214-7549DEFB', 1, '2026-12-14 21:37:01');

-- --------------------------------------------------------

--
-- Table structure for table `cash_sessions`
--

CREATE TABLE `cash_sessions` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `reference` varchar(40) NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `opened_at` datetime NOT NULL,
  `opening_float` decimal(14,2) NOT NULL,
  `expected_cash` decimal(14,2) DEFAULT NULL,
  `counted_cash` decimal(14,2) DEFAULT NULL,
  `variance` decimal(14,2) DEFAULT NULL,
  `status` enum('open','pending_review','closed') NOT NULL DEFAULT 'open',
  `closed_at` datetime DEFAULT NULL,
  `reviewed_by` bigint(20) UNSIGNED DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `review_note` varchar(500) DEFAULT NULL,
  `open_user_id` bigint(20) UNSIGNED GENERATED ALWAYS AS (case when `status` in ('open','pending_review') then `user_id` else NULL end) STORED
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `cash_sessions`
--

INSERT INTO `cash_sessions` (`id`, `reference`, `user_id`, `opened_at`, `opening_float`, `expected_cash`, `counted_cash`, `variance`, `status`, `closed_at`, `reviewed_by`, `reviewed_at`, `review_note`) VALUES
(1, 'CASH-20261031-0FE45D5F', 1, '2026-10-31 14:18:31', 500.00, 5000.00, 5000.00, 0.00, 'closed', '2026-11-07 13:03:40', NULL, NULL, NULL),
(2, 'CASH-20261214-21C42246', 1, '2026-12-14 16:08:02', 0.00, NULL, NULL, NULL, 'open', NULL, NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Table structure for table `credit_accounts`
--

CREATE TABLE `credit_accounts` (
  `customer_id` bigint(20) UNSIGNED NOT NULL,
  `credit_limit` decimal(14,2) NOT NULL DEFAULT 0.00,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `credit_accounts`
--

INSERT INTO `credit_accounts` (`customer_id`, `credit_limit`, `is_active`, `created_at`) VALUES
(1, 3000.00, 1, '2026-11-07 15:06:48'),
(2, 0.00, 1, '2026-12-14 21:29:15');

-- --------------------------------------------------------

--
-- Table structure for table `credit_ledger`
--

CREATE TABLE `credit_ledger` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `customer_id` bigint(20) UNSIGNED NOT NULL,
  `sale_id` bigint(20) UNSIGNED DEFAULT NULL,
  `payment_reference` varchar(40) DEFAULT NULL,
  `entry_type` enum('sale','payment','reversal') NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `note` varchar(500) DEFAULT NULL,
  `created_by` bigint(20) UNSIGNED NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `credit_ledger`
--

INSERT INTO `credit_ledger` (`id`, `customer_id`, `sale_id`, `payment_reference`, `entry_type`, `amount`, `note`, `created_by`, `created_at`) VALUES
(1, 1, 2, NULL, 'sale', 2360.00, 'Credit portion of sale SALE-20261107-67B92000', 1, '2026-11-07 15:07:39'),
(2, 1, 2, 'CP-20261107-9AC524DF', 'payment', -500.00, 'Payment allocation CP-20261107-9AC524DF', 1, '2026-11-07 15:08:30'),
(3, 1, 2, 'CP-20261214-86388587', 'payment', -1000.00, 'Payment allocation CP-20261214-86388587', 1, '2026-12-14 21:36:50'),
(4, 1, 2, 'CP-20261214-7549DEFB', 'payment', -860.00, 'Payment allocation CP-20261214-7549DEFB', 1, '2026-12-14 21:37:01'),
(5, 1, 5, NULL, 'sale', 2360.00, 'Credit portion of sale SALE-20261214-F4AE5300', 1, '2026-12-14 21:37:47');

-- --------------------------------------------------------

--
-- Table structure for table `credit_payments`
--

CREATE TABLE `credit_payments` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `reference` varchar(40) NOT NULL,
  `idempotency_key` varchar(100) NOT NULL,
  `customer_id` bigint(20) UNSIGNED NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `method` enum('cash','mobile_money','card','bank_transfer') NOT NULL,
  `payment_reference` varchar(120) DEFAULT NULL,
  `cash_session_id` bigint(20) UNSIGNED DEFAULT NULL,
  `created_by` bigint(20) UNSIGNED NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `credit_payments`
--

INSERT INTO `credit_payments` (`id`, `reference`, `idempotency_key`, `customer_id`, `amount`, `method`, `payment_reference`, `cash_session_id`, `created_by`, `created_at`) VALUES
(1, 'CP-20261107-9AC524DF', 'credit-payment-1794053310326-3ip2le6guv', 1, 500.00, 'cash', 'paid', 1, 1, '2026-11-07 15:08:30'),
(2, 'CP-20261214-86388587', 'credit-payment-1797273410165-f7e72cvnn2', 1, 1000.00, 'cash', NULL, 2, 1, '2026-12-14 21:36:50'),
(3, 'CP-20261214-7549DEFB', 'credit-payment-1797273421419-endvbhtkxv', 1, 860.00, 'cash', NULL, 2, 1, '2026-12-14 21:37:01');

-- --------------------------------------------------------

--
-- Table structure for table `credit_payment_allocations`
--

CREATE TABLE `credit_payment_allocations` (
  `payment_id` bigint(20) UNSIGNED NOT NULL,
  `sale_id` bigint(20) UNSIGNED NOT NULL,
  `amount` decimal(14,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `credit_payment_allocations`
--

INSERT INTO `credit_payment_allocations` (`payment_id`, `sale_id`, `amount`) VALUES
(1, 2, 500.00),
(2, 2, 1000.00),
(3, 2, 860.00);

-- --------------------------------------------------------

--
-- Table structure for table `customers`
--

CREATE TABLE `customers` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(180) NOT NULL,
  `customer_type` enum('individual','organization') NOT NULL DEFAULT 'individual',
  `organization_name` varchar(180) DEFAULT NULL,
  `contact_name` varchar(160) DEFAULT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `email` varchar(190) DEFAULT NULL,
  `billing_address` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `customers`
--

INSERT INTO `customers` (`id`, `name`, `customer_type`, `organization_name`, `contact_name`, `phone`, `email`, `billing_address`, `is_active`, `created_at`) VALUES
(1, 'Demo Customer One', 'individual', NULL, NULL, NULL, 'demo@example.invalid', NULL, 1, '2026-11-07 15:06:48'),
(2, 'Demo Customer Two', 'organization', 'Demo Organization', NULL, NULL, NULL, NULL, 1, '2026-12-14 21:29:15');

-- --------------------------------------------------------

--
-- Table structure for table `expenses`
--

CREATE TABLE `expenses` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `reference` varchar(40) NOT NULL,
  `idempotency_key` varchar(100) NOT NULL,
  `category` varchar(100) NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `expense_date` date NOT NULL,
  `description` varchar(500) NOT NULL,
  `payment_method` enum('cash','mobile_money','card','bank_transfer') NOT NULL,
  `external_reference` varchar(120) DEFAULT NULL,
  `status` enum('pending','approved','rejected','reversed') NOT NULL DEFAULT 'pending',
  `recorded_by` bigint(20) UNSIGNED NOT NULL,
  `approved_by` bigint(20) UNSIGNED DEFAULT NULL,
  `approved_at` datetime DEFAULT NULL,
  `reversed_at` datetime DEFAULT NULL,
  `reversed_by` bigint(20) UNSIGNED DEFAULT NULL,
  `reversal_reason` varchar(500) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `goods_receipts`
--

CREATE TABLE `goods_receipts` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `reference` varchar(40) NOT NULL,
  `idempotency_key` varchar(100) NOT NULL,
  `supplier_id` bigint(20) UNSIGNED NOT NULL,
  `invoice_reference` varchar(100) DEFAULT NULL,
  `received_at` datetime NOT NULL,
  `status` enum('posted','reversed') NOT NULL DEFAULT 'posted',
  `created_by` bigint(20) UNSIGNED NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `goods_receipts`
--

INSERT INTO `goods_receipts` (`id`, `reference`, `idempotency_key`, `supplier_id`, `invoice_reference`, `received_at`, `status`, `created_by`, `created_at`) VALUES
(1, 'GR-20261031-98E9484F', 'receipt-1793456268238-8lzcq2zeci', 1, NULL, '2026-10-31 14:18:13', 'posted', 1, '2026-10-31 17:18:13');

-- --------------------------------------------------------

--
-- Table structure for table `goods_receipt_lines`
--

CREATE TABLE `goods_receipt_lines` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `receipt_id` bigint(20) UNSIGNED NOT NULL,
  `product_id` bigint(20) UNSIGNED NOT NULL,
  `quantity` decimal(14,3) NOT NULL,
  `unit_cost` decimal(14,2) NOT NULL,
  `previous_average_cost` decimal(14,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `goods_receipt_lines`
--

INSERT INTO `goods_receipt_lines` (`id`, `receipt_id`, `product_id`, `quantity`, `unit_cost`, `previous_average_cost`) VALUES
(1, 1, 1, 10.000, 1000.00, 1000.00);

-- --------------------------------------------------------

--
-- Table structure for table `inventory_locations`
--

CREATE TABLE `inventory_locations` (
  `id` smallint(5) UNSIGNED NOT NULL,
  `name` varchar(80) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `inventory_locations`
--

INSERT INTO `inventory_locations` (`id`, `name`, `is_active`) VALUES
(1, 'Hospital Shop', 1);

-- --------------------------------------------------------

--
-- Table structure for table `login_attempts`
--

CREATE TABLE `login_attempts` (
  `fingerprint` char(64) NOT NULL,
  `attempt_count` smallint(5) UNSIGNED NOT NULL,
  `window_started_at` datetime NOT NULL,
  `locked_until` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `login_attempts`
--

-- Omitted sensitive login_attempts records from this demo dump.

-- --------------------------------------------------------

--
-- Table structure for table `password_reset_attempts`
--

CREATE TABLE `password_reset_attempts` (
  `fingerprint` char(64) NOT NULL,
  `attempt_count` smallint(5) UNSIGNED NOT NULL,
  `window_started_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `password_reset_attempts`
--

-- Omitted sensitive password_reset_attempts records from this demo dump.

-- --------------------------------------------------------

--
-- Table structure for table `password_reset_tokens`
--

CREATE TABLE `password_reset_tokens` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `token_hash` char(64) NOT NULL,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `password_reset_tokens`
--

-- Omitted sensitive password_reset_tokens records from this demo dump.

-- --------------------------------------------------------

--
-- Table structure for table `permissions`
--

CREATE TABLE `permissions` (
  `permission_key` varchar(80) NOT NULL,
  `description` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `permissions`
--

INSERT INTO `permissions` (`permission_key`, `description`) VALUES
('audit.read', 'View audit history'),
('cash.approve', 'Review cash variance'),
('cash.close', 'Close a cash session'),
('cash.move', 'Record cash movements'),
('cash.open', 'Open a cash session'),
('cash.read', 'View cash sessions'),
('credit.payment', 'Record customer credit payments'),
('credit.read', 'View customer credit'),
('customers.create', 'Create customers'),
('customers.read', 'View customers and credit accounts'),
('customers.update', 'Update customer credit settings'),
('expenses.approve', 'Approve or reject expenses'),
('expenses.create', 'Record expenses'),
('expenses.read', 'View expenses'),
('expenses.reverse', 'Reverse an approved expense with a reason'),
('products.archive', 'Archive products'),
('products.create', 'Create products'),
('products.read', 'View products and inventory'),
('products.update', 'Update products'),
('receipts.create', 'Receive goods'),
('receipts.read', 'View goods receipts'),
('receipts.reverse', 'Reverse a goods receipt'),
('reports.credit', 'View customer credit statements'),
('reports.export', 'Export authorized reports'),
('reports.finance', 'View financial reports'),
('reports.sales', 'View sales reports'),
('reports.stock', 'View stock reports'),
('reports.stock_movements', 'View stock movement history'),
('roles.manage', 'Manage role permissions'),
('sales.create', 'Create sales'),
('sales.discount', 'Apply discounts to sales'),
('sales.read', 'View sales'),
('sales.reverse', 'Reverse a sale'),
('stock.adjust', 'Record a reasoned stock adjustment or loss'),
('stock.approve', 'Approve stock counts and adjustments'),
('stock.count', 'Create stock counts'),
('suppliers.create', 'Create suppliers'),
('suppliers.read', 'View suppliers'),
('suppliers.update', 'Update suppliers'),
('trace.read', 'Trace transactions'),
('users.create', 'Create users'),
('users.read', 'View users'),
('users.update', 'Update users, status, and roles');

-- --------------------------------------------------------

--
-- Table structure for table `products`
--

CREATE TABLE `products` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `code` varchar(80) NOT NULL,
  `barcode` varchar(100) DEFAULT NULL,
  `name` varchar(180) NOT NULL,
  `category_id` bigint(20) UNSIGNED DEFAULT NULL,
  `unit` varchar(40) NOT NULL,
  `average_cost` decimal(14,2) NOT NULL DEFAULT 0.00,
  `selling_price` decimal(14,2) NOT NULL,
  `reorder_level` decimal(14,3) NOT NULL DEFAULT 0.000,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `archived_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `products`
--

INSERT INTO `products` (`id`, `code`, `barcode`, `name`, `category_id`, `unit`, `average_cost`, `selling_price`, `reorder_level`, `is_active`, `archived_at`, `created_at`, `updated_at`) VALUES
(1, 'PRD-67E483BEF45E59E2', NULL, 'Face mask', NULL, 'piece', 1000.00, 2000.00, 5.000, 1, NULL, '2026-10-31 17:17:24', '2026-10-31 17:17:24');

-- --------------------------------------------------------

--
-- Table structure for table `product_categories`
--

CREATE TABLE `product_categories` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `product_categories`
--

INSERT INTO `product_categories` (`id`, `name`, `created_at`) VALUES
(1, 'Health', '2026-10-31 17:07:36');

-- --------------------------------------------------------

--
-- Table structure for table `reversals`
--

CREATE TABLE `reversals` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `source_type` varchar(40) NOT NULL,
  `source_id` bigint(20) UNSIGNED NOT NULL,
  `reference` varchar(40) NOT NULL,
  `reason` varchar(500) NOT NULL,
  `reversed_by` bigint(20) UNSIGNED NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `reversals`
--

INSERT INTO `reversals` (`id`, `source_type`, `source_id`, `reference`, `reason`, `reversed_by`, `created_at`) VALUES
(1, 'sale', 4, 'REV-20261214-AD1A112B', 'ggg', 1, '2026-12-14 21:27:48');

-- --------------------------------------------------------

--
-- Table structure for table `roles`
--

CREATE TABLE `roles` (
  `id` smallint(5) UNSIGNED NOT NULL,
  `name` varchar(40) NOT NULL,
  `description` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `roles`
--

INSERT INTO `roles` (`id`, `name`, `description`) VALUES
(1, 'administrator', 'Full access, including user and permission administration'),
(2, 'supervisor', 'Approvals, oversight, reconciliation, and reports'),
(3, 'cashier', 'Sales and assigned cash-session operations'),
(4, 'storekeeper', 'Goods receiving and inventory tasks'),
(5, 'accountant', 'Financial review, expenses, credit, and reports'),
(6, 'read_only', 'Explicitly permitted read-only access');

-- --------------------------------------------------------

--
-- Table structure for table `role_permissions`
--

CREATE TABLE `role_permissions` (
  `role_id` smallint(5) UNSIGNED NOT NULL,
  `permission_key` varchar(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `role_permissions`
--

INSERT INTO `role_permissions` (`role_id`, `permission_key`) VALUES
(1, 'audit.read'),
(1, 'cash.approve'),
(1, 'cash.close'),
(1, 'cash.move'),
(1, 'cash.open'),
(1, 'cash.read'),
(1, 'credit.payment'),
(1, 'credit.read'),
(1, 'customers.create'),
(1, 'customers.read'),
(1, 'customers.update'),
(1, 'expenses.approve'),
(1, 'expenses.create'),
(1, 'expenses.read'),
(1, 'expenses.reverse'),
(1, 'products.archive'),
(1, 'products.create'),
(1, 'products.read'),
(1, 'products.update'),
(1, 'receipts.create'),
(1, 'receipts.read'),
(1, 'receipts.reverse'),
(1, 'reports.credit'),
(1, 'reports.export'),
(1, 'reports.finance'),
(1, 'reports.sales'),
(1, 'reports.stock'),
(1, 'reports.stock_movements'),
(1, 'roles.manage'),
(1, 'sales.create'),
(1, 'sales.discount'),
(1, 'sales.read'),
(1, 'sales.reverse'),
(1, 'stock.adjust'),
(1, 'stock.approve'),
(1, 'stock.count'),
(1, 'suppliers.create'),
(1, 'suppliers.read'),
(1, 'suppliers.update'),
(1, 'trace.read'),
(1, 'users.create'),
(1, 'users.read'),
(1, 'users.update'),
(2, 'audit.read'),
(2, 'cash.approve'),
(2, 'cash.close'),
(2, 'cash.move'),
(2, 'cash.open'),
(2, 'cash.read'),
(2, 'credit.payment'),
(2, 'credit.read'),
(2, 'customers.create'),
(2, 'customers.read'),
(2, 'customers.update'),
(2, 'expenses.approve'),
(2, 'expenses.create'),
(2, 'expenses.read'),
(2, 'expenses.reverse'),
(2, 'products.archive'),
(2, 'products.create'),
(2, 'products.read'),
(2, 'products.update'),
(2, 'receipts.create'),
(2, 'receipts.read'),
(2, 'receipts.reverse'),
(2, 'reports.credit'),
(2, 'reports.export'),
(2, 'reports.finance'),
(2, 'reports.sales'),
(2, 'reports.stock'),
(2, 'reports.stock_movements'),
(2, 'sales.create'),
(2, 'sales.read'),
(2, 'sales.reverse'),
(2, 'stock.adjust'),
(2, 'stock.approve'),
(2, 'stock.count'),
(2, 'suppliers.create'),
(2, 'suppliers.read'),
(2, 'suppliers.update'),
(2, 'trace.read'),
(2, 'users.read'),
(2, 'users.update'),
(3, 'cash.close'),
(3, 'cash.move'),
(3, 'cash.open'),
(3, 'cash.read'),
(3, 'credit.read'),
(3, 'customers.read'),
(3, 'products.read'),
(3, 'sales.create'),
(3, 'sales.read'),
(4, 'products.create'),
(4, 'products.read'),
(4, 'products.update'),
(4, 'receipts.create'),
(4, 'receipts.read'),
(4, 'reports.stock_movements'),
(4, 'stock.count'),
(4, 'suppliers.create'),
(4, 'suppliers.read'),
(4, 'suppliers.update'),
(5, 'audit.read'),
(5, 'cash.read'),
(5, 'credit.payment'),
(5, 'credit.read'),
(5, 'customers.create'),
(5, 'customers.read'),
(5, 'customers.update'),
(5, 'expenses.approve'),
(5, 'expenses.create'),
(5, 'expenses.read'),
(5, 'expenses.reverse'),
(5, 'products.read'),
(5, 'receipts.read'),
(5, 'reports.credit'),
(5, 'reports.export'),
(5, 'reports.finance'),
(5, 'reports.sales'),
(5, 'reports.stock'),
(5, 'reports.stock_movements'),
(5, 'sales.read'),
(5, 'stock.adjust'),
(5, 'suppliers.read'),
(5, 'trace.read'),
(6, 'audit.read'),
(6, 'cash.read'),
(6, 'credit.read'),
(6, 'customers.read'),
(6, 'expenses.read'),
(6, 'products.read'),
(6, 'receipts.read'),
(6, 'reports.credit'),
(6, 'reports.finance'),
(6, 'reports.sales'),
(6, 'reports.stock'),
(6, 'reports.stock_movements'),
(6, 'sales.read'),
(6, 'suppliers.read'),
(6, 'trace.read');

-- --------------------------------------------------------

--
-- Table structure for table `sales`
--

CREATE TABLE `sales` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `reference` varchar(40) NOT NULL,
  `idempotency_key` varchar(100) NOT NULL,
  `cashier_id` bigint(20) UNSIGNED NOT NULL,
  `cash_session_id` bigint(20) UNSIGNED NOT NULL,
  `customer_id` bigint(20) UNSIGNED DEFAULT NULL,
  `document_type` enum('receipt','invoice') NOT NULL DEFAULT 'receipt',
  `invoice_reference` varchar(40) DEFAULT NULL,
  `billing_name` varchar(180) DEFAULT NULL,
  `billing_organization` varchar(180) DEFAULT NULL,
  `billing_contact_name` varchar(160) DEFAULT NULL,
  `billing_address` varchar(255) DEFAULT NULL,
  `billing_phone` varchar(50) DEFAULT NULL,
  `billing_email` varchar(190) DEFAULT NULL,
  `subtotal` decimal(14,2) NOT NULL,
  `discount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `tax` decimal(14,2) NOT NULL DEFAULT 0.00,
  `total` decimal(14,2) NOT NULL,
  `status` enum('posted','reversed') NOT NULL DEFAULT 'posted',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `reversed_at` datetime DEFAULT NULL,
  `reversed_by` bigint(20) UNSIGNED DEFAULT NULL,
  `reversal_reason` varchar(500) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `sales`
--

INSERT INTO `sales` (`id`, `reference`, `idempotency_key`, `cashier_id`, `cash_session_id`, `customer_id`, `document_type`, `invoice_reference`, `billing_name`, `billing_organization`, `billing_contact_name`, `billing_address`, `billing_phone`, `billing_email`, `subtotal`, `discount`, `tax`, `total`, `status`, `created_at`, `reversed_at`, `reversed_by`, `reversal_reason`) VALUES
(1, 'SALE-20261031-BD2928EF', 'sale-1793456316922-vlii5j7xhb9', 1, 1, NULL, 'receipt', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 4000.00, 0.00, 0.00, 4000.00, 'posted', '2026-10-31 17:23:46', NULL, NULL, NULL),
(2, 'SALE-20261107-67B92000', 'sale-1794053259652-brq943n8a8', 1, 1, 1, 'receipt', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2000.00, 0.00, 360.00, 2360.00, 'posted', '2026-11-07 15:07:39', NULL, NULL, NULL),
(3, 'SALE-20261214-98ABA8FB', 'sale-1797271519828-zvbabh001q', 1, 2, NULL, 'receipt', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 2000.00, 0.00, 360.00, 2360.00, 'posted', '2026-12-14 21:05:35', NULL, NULL, NULL),
(4, 'SALE-20261214-CFC5DC56', 'sale-1797272768273-tp6tjncydg', 1, 2, 1, 'invoice', 'INV-20261214-56005B73', 'Demo Customer One', NULL, NULL, NULL, NULL, 'demo@example.invalid', 2000.00, 0.00, 360.00, 2360.00, 'reversed', '2026-12-14 21:27:06', '2026-12-14 18:27:48', 1, 'ggg'),
(5, 'SALE-20261214-F4AE5300', 'sale-1797273431832-b1lk04mnrx', 1, 2, 1, 'receipt', NULL, 'Demo Customer One', NULL, NULL, NULL, NULL, 'demo@example.invalid', 2000.00, 0.00, 360.00, 2360.00, 'posted', '2026-12-14 21:37:47', NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Table structure for table `sales_quotes`
--

CREATE TABLE `sales_quotes` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `reference` varchar(40) NOT NULL,
  `idempotency_key` varchar(100) NOT NULL,
  `customer_id` bigint(20) UNSIGNED DEFAULT NULL,
  `customer_name` varchar(180) NOT NULL,
  `customer_type` enum('individual','organization') NOT NULL,
  `organization_name` varchar(180) DEFAULT NULL,
  `contact_name` varchar(160) DEFAULT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `email` varchar(190) DEFAULT NULL,
  `billing_address` varchar(255) DEFAULT NULL,
  `subtotal` decimal(14,2) NOT NULL,
  `discount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `tax_rate_percent` decimal(7,4) NOT NULL DEFAULT 0.0000,
  `tax` decimal(14,2) NOT NULL DEFAULT 0.00,
  `total` decimal(14,2) NOT NULL,
  `valid_until` date NOT NULL,
  `status` enum('open','converted','cancelled') NOT NULL DEFAULT 'open',
  `converted_sale_id` bigint(20) UNSIGNED DEFAULT NULL,
  `created_by` bigint(20) UNSIGNED NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `sales_quotes`
--

INSERT INTO `sales_quotes` (`id`, `reference`, `idempotency_key`, `customer_id`, `customer_name`, `customer_type`, `organization_name`, `contact_name`, `phone`, `email`, `billing_address`, `subtotal`, `discount`, `tax_rate_percent`, `tax`, `total`, `valid_until`, `status`, `converted_sale_id`, `created_by`, `created_at`) VALUES
(1, 'QUO-20261214-9A91BA3D', 'sale-1797271535560-q74ve13c7g', 1, 'Demo Customer One', 'individual', NULL, NULL, NULL, 'demo@example.invalid', NULL, 2000.00, 0.00, 18.0000, 360.00, 2360.00, '2027-01-13', 'converted', 4, 1, '2026-12-14 21:06:41'),
(2, 'QUO-20261214-E472607F', 'sale-1797272828580-g2u3unylwy', 2, 'Demo Customer Two', 'organization', 'Demo Organization', NULL, NULL, NULL, NULL, 4000.00, 0.00, 18.0000, 720.00, 4720.00, '2027-01-13', 'open', NULL, 1, '2026-12-14 21:29:15');

-- --------------------------------------------------------

--
-- Table structure for table `sales_quote_lines`
--

CREATE TABLE `sales_quote_lines` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `quote_id` bigint(20) UNSIGNED NOT NULL,
  `product_id` bigint(20) UNSIGNED NOT NULL,
  `product_name` varchar(180) NOT NULL,
  `product_code` varchar(80) NOT NULL,
  `unit` varchar(40) NOT NULL,
  `quantity` decimal(14,3) NOT NULL,
  `unit_price` decimal(14,2) NOT NULL,
  `line_total` decimal(14,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `sales_quote_lines`
--

INSERT INTO `sales_quote_lines` (`id`, `quote_id`, `product_id`, `product_name`, `product_code`, `unit`, `quantity`, `unit_price`, `line_total`) VALUES
(1, 1, 1, 'Face mask', 'PRD-67E483BEF45E59E2', 'piece', 1.000, 2000.00, 2000.00),
(2, 2, 1, 'Face mask', 'PRD-67E483BEF45E59E2', 'piece', 2.000, 2000.00, 4000.00);

-- --------------------------------------------------------

--
-- Table structure for table `sale_lines`
--

CREATE TABLE `sale_lines` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `sale_id` bigint(20) UNSIGNED NOT NULL,
  `product_id` bigint(20) UNSIGNED NOT NULL,
  `product_name` varchar(180) NOT NULL,
  `product_code` varchar(80) NOT NULL,
  `unit` varchar(40) NOT NULL,
  `quantity` decimal(14,3) NOT NULL,
  `unit_price` decimal(14,2) NOT NULL,
  `unit_cost` decimal(14,2) NOT NULL,
  `line_total` decimal(14,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `sale_lines`
--

INSERT INTO `sale_lines` (`id`, `sale_id`, `product_id`, `product_name`, `product_code`, `unit`, `quantity`, `unit_price`, `unit_cost`, `line_total`) VALUES
(1, 1, 1, 'Face mask', 'PRD-67E483BEF45E59E2', 'piece', 2.000, 2000.00, 1000.00, 4000.00),
(2, 2, 1, 'Face mask', 'PRD-67E483BEF45E59E2', 'piece', 1.000, 2000.00, 1000.00, 2000.00),
(3, 3, 1, 'Face mask', 'PRD-67E483BEF45E59E2', 'piece', 1.000, 2000.00, 1000.00, 2000.00),
(4, 4, 1, 'Face mask', 'PRD-67E483BEF45E59E2', 'piece', 1.000, 2000.00, 1000.00, 2000.00),
(5, 5, 1, 'Face mask', 'PRD-67E483BEF45E59E2', 'piece', 1.000, 2000.00, 1000.00, 2000.00);

-- --------------------------------------------------------

--
-- Table structure for table `sale_payments`
--

CREATE TABLE `sale_payments` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `sale_id` bigint(20) UNSIGNED NOT NULL,
  `method` enum('cash','mobile_money','card','bank_transfer','credit') NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `reference` varchar(120) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `sale_payments`
--

INSERT INTO `sale_payments` (`id`, `sale_id`, `method`, `amount`, `reference`, `created_at`) VALUES
(1, 1, 'cash', 4000.00, NULL, '2026-10-31 17:23:46'),
(2, 2, 'credit', 2360.00, NULL, '2026-11-07 15:07:39'),
(3, 3, 'cash', 2360.00, NULL, '2026-12-14 21:05:35'),
(4, 4, 'cash', 2360.00, NULL, '2026-12-14 21:27:07'),
(5, 5, 'credit', 2360.00, NULL, '2026-12-14 21:37:47');

-- --------------------------------------------------------

--
-- Table structure for table `schema_migrations`
--

CREATE TABLE `schema_migrations` (
  `migration` varchar(120) NOT NULL,
  `checksum` char(64) NOT NULL,
  `applied_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `schema_migrations`
--

INSERT INTO `schema_migrations` (`migration`, `checksum`, `applied_at`) VALUES
('001_identity.sql', '0a53e9a5e357af414cf1438d5eca7ad9c453c02ac9caf3797cdd90d54bab4838', '2026-10-31 16:22:35'),
('002_shop.sql', '66cf405bdbdc6220dcd984fec88d8434d68e86b8ca2c58573ed3605359958abf', '2026-10-31 16:22:37'),
('003_cash_session_reminders.sql', '61ee8b1fc4d33fb327215ec1081e51bc2b25c105f53173c0d92086f6c758af43', '2026-11-07 15:42:58'),
('004_password_resets.sql', 'afa2c1f54fedf4e88de7eae248d4f574b1e06aa7b5b76bfdeb81596b20b7090a', '2026-12-14 18:26:15'),
('005_sale_documents_and_quotes.sql', 'e2e1b4102ccaf75158979aa7e093d5390e11b99ea1a9213bfe4c08efd470b491', '2026-12-14 19:31:04'),
('006_pos_customer_details.sql', '34f9159b0dd5bf7dea5d1d19bebf863a68ed3cf0f4bef730f7e6fa193f031638', '2026-12-14 21:21:07');

-- --------------------------------------------------------

--
-- Table structure for table `stock_balances`
--

CREATE TABLE `stock_balances` (
  `product_id` bigint(20) UNSIGNED NOT NULL,
  `location_id` smallint(5) UNSIGNED NOT NULL,
  `quantity` decimal(14,3) NOT NULL DEFAULT 0.000,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `stock_balances`
--

INSERT INTO `stock_balances` (`product_id`, `location_id`, `quantity`, `updated_at`) VALUES
(1, 1, 5.000, '2026-12-14 21:37:47');

-- --------------------------------------------------------

--
-- Table structure for table `stock_counts`
--

CREATE TABLE `stock_counts` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `reference` varchar(40) NOT NULL,
  `idempotency_key` varchar(100) NOT NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `reason` varchar(500) NOT NULL,
  `created_by` bigint(20) UNSIGNED NOT NULL,
  `reviewed_by` bigint(20) UNSIGNED DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `review_note` varchar(500) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `stock_counts`
--

INSERT INTO `stock_counts` (`id`, `reference`, `idempotency_key`, `status`, `reason`, `created_by`, `reviewed_by`, `reviewed_at`, `review_note`, `created_at`) VALUES
(1, 'COUNT-20261108-F7815726', 'count-1794138347097-6wghdopbzh', 'pending', 'great', 1, NULL, NULL, NULL, '2026-11-08 14:45:47');

-- --------------------------------------------------------

--
-- Table structure for table `stock_count_lines`
--

CREATE TABLE `stock_count_lines` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `count_id` bigint(20) UNSIGNED NOT NULL,
  `product_id` bigint(20) UNSIGNED NOT NULL,
  `system_quantity` decimal(14,3) NOT NULL,
  `counted_quantity` decimal(14,3) NOT NULL,
  `variance` decimal(14,3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `stock_count_lines`
--

INSERT INTO `stock_count_lines` (`id`, `count_id`, `product_id`, `system_quantity`, `counted_quantity`, `variance`) VALUES
(1, 1, 1, 7.000, 7.000, 0.000);

-- --------------------------------------------------------

--
-- Table structure for table `stock_movements`
--

CREATE TABLE `stock_movements` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `product_id` bigint(20) UNSIGNED NOT NULL,
  `quantity_delta` decimal(14,3) NOT NULL,
  `unit_cost` decimal(14,2) NOT NULL,
  `movement_type` enum('receipt','receipt_reversal','sale','sale_reversal','count_adjustment','loss','manual_adjustment') NOT NULL,
  `reference_type` varchar(40) NOT NULL,
  `reference_id` bigint(20) UNSIGNED DEFAULT NULL,
  `reason` varchar(500) NOT NULL,
  `created_by` bigint(20) UNSIGNED NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `stock_movements`
--

INSERT INTO `stock_movements` (`id`, `product_id`, `quantity_delta`, `unit_cost`, `movement_type`, `reference_type`, `reference_id`, `reason`, `created_by`, `created_at`) VALUES
(1, 1, 10.000, 1000.00, 'receipt', 'goods_receipt', 1, 'Goods received', 1, '2026-10-31 17:18:13'),
(2, 1, -2.000, 1000.00, 'sale', 'sale', 1, 'Point-of-sale transaction', 1, '2026-10-31 17:23:46'),
(3, 1, -1.000, 1000.00, 'sale', 'sale', 2, 'Point-of-sale transaction', 1, '2026-11-07 15:07:39'),
(4, 1, -1.000, 1000.00, 'sale', 'sale', 3, 'Point-of-sale transaction', 1, '2026-12-14 21:05:35'),
(5, 1, -1.000, 1000.00, 'sale', 'sale', 4, 'Point-of-sale transaction', 1, '2026-12-14 21:27:06'),
(6, 1, 1.000, 1000.00, 'sale_reversal', 'sale', 4, 'ggg', 1, '2026-12-14 21:27:48'),
(7, 1, -1.000, 1000.00, 'sale', 'sale', 5, 'Point-of-sale transaction', 1, '2026-12-14 21:37:47');

-- --------------------------------------------------------

--
-- Table structure for table `suppliers`
--

CREATE TABLE `suppliers` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(180) NOT NULL,
  `contact_name` varchar(160) DEFAULT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `email` varchar(190) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `suppliers`
--

INSERT INTO `suppliers` (`id`, `name`, `contact_name`, `phone`, `email`, `address`, `is_active`, `created_at`) VALUES
(1, 'Demo Supplier', NULL, NULL, NULL, NULL, 1, '2026-10-31 17:00:34');

-- --------------------------------------------------------

--
-- Table structure for table `system_settings`
--

CREATE TABLE `system_settings` (
  `setting_key` varchar(80) NOT NULL,
  `setting_value` varchar(255) NOT NULL,
  `updated_by` bigint(20) UNSIGNED DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `system_settings`
--

INSERT INTO `system_settings` (`setting_key`, `setting_value`, `updated_by`, `updated_at`) VALUES
('cash_session_reminder_hours', '8', NULL, '2026-11-07 15:42:58'),
('costing_method', 'moving_weighted_average', NULL, '2026-10-31 16:22:37'),
('currency_code', 'UGX', 1, '2026-11-07 12:04:18'),
('tax_rate_percent', '18.0000', 1, '2026-11-07 12:04:18');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `full_name` varchar(160) NOT NULL,
  `email` varchar(190) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role_id` smallint(5) UNSIGNED NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `password_changed_at` datetime NOT NULL DEFAULT current_timestamp(),
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `full_name`, `email`, `password_hash`, `role_id`, `is_active`, `password_changed_at`, `created_at`, `updated_at`) VALUES
(1, 'Demo Administrator', 'demo@example.invalid', '', 1, 0, '2026-01-01 00:00:00', '2026-01-01 00:00:00', '2026-01-01 00:00:00');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `audit_events`
--
ALTER TABLE `audit_events`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_audit_events_date` (`created_at`),
  ADD KEY `idx_audit_events_actor` (`user_id`,`created_at`),
  ADD KEY `idx_audit_events_entity` (`entity_type`,`entity_id`,`created_at`),
  ADD KEY `idx_audit_events_reference` (`reference`);

--
-- Indexes for table `auth_tokens`
--
ALTER TABLE `auth_tokens`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `token_hash` (`token_hash`),
  ADD KEY `idx_auth_tokens_user_expiry` (`user_id`,`expires_at`,`revoked_at`);

--
-- Indexes for table `cash_movements`
--
ALTER TABLE `cash_movements`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `fk_cash_movements_user` (`created_by`),
  ADD KEY `idx_cash_movements_session` (`session_id`,`created_at`);

--
-- Indexes for table `cash_sessions`
--
ALTER TABLE `cash_sessions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference` (`reference`),
  ADD UNIQUE KEY `open_user_id` (`open_user_id`),
  ADD KEY `fk_cash_sessions_reviewer` (`reviewed_by`),
  ADD KEY `idx_cash_sessions_user_status` (`user_id`,`status`),
  ADD KEY `idx_cash_sessions_opened` (`opened_at`);

--
-- Indexes for table `credit_accounts`
--
ALTER TABLE `credit_accounts`
  ADD PRIMARY KEY (`customer_id`);

--
-- Indexes for table `credit_ledger`
--
ALTER TABLE `credit_ledger`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_credit_ledger_sale` (`sale_id`),
  ADD KEY `fk_credit_ledger_user` (`created_by`),
  ADD KEY `idx_credit_ledger_customer_date` (`customer_id`,`created_at`);

--
-- Indexes for table `credit_payments`
--
ALTER TABLE `credit_payments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference` (`reference`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `fk_credit_payments_customer` (`customer_id`),
  ADD KEY `fk_credit_payments_session` (`cash_session_id`),
  ADD KEY `fk_credit_payments_user` (`created_by`);

--
-- Indexes for table `credit_payment_allocations`
--
ALTER TABLE `credit_payment_allocations`
  ADD PRIMARY KEY (`payment_id`,`sale_id`),
  ADD KEY `fk_credit_allocations_sale` (`sale_id`);

--
-- Indexes for table `customers`
--
ALTER TABLE `customers`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_customers_name` (`name`);

--
-- Indexes for table `expenses`
--
ALTER TABLE `expenses`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference` (`reference`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `fk_expenses_recorded_by` (`recorded_by`),
  ADD KEY `fk_expenses_approved_by` (`approved_by`),
  ADD KEY `fk_expenses_reversed_by` (`reversed_by`),
  ADD KEY `idx_expenses_date_status` (`expense_date`,`status`);

--
-- Indexes for table `goods_receipts`
--
ALTER TABLE `goods_receipts`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference` (`reference`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `fk_goods_receipts_supplier` (`supplier_id`),
  ADD KEY `fk_goods_receipts_user` (`created_by`),
  ADD KEY `idx_goods_receipts_date` (`received_at`);

--
-- Indexes for table `goods_receipt_lines`
--
ALTER TABLE `goods_receipt_lines`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_receipt_lines_receipt` (`receipt_id`),
  ADD KEY `idx_receipt_lines_product` (`product_id`);

--
-- Indexes for table `inventory_locations`
--
ALTER TABLE `inventory_locations`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `login_attempts`
--
ALTER TABLE `login_attempts`
  ADD PRIMARY KEY (`fingerprint`);

--
-- Indexes for table `password_reset_attempts`
--
ALTER TABLE `password_reset_attempts`
  ADD PRIMARY KEY (`fingerprint`),
  ADD KEY `idx_password_reset_attempts_window` (`window_started_at`);

--
-- Indexes for table `password_reset_tokens`
--
ALTER TABLE `password_reset_tokens`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `token_hash` (`token_hash`),
  ADD KEY `idx_password_reset_tokens_user` (`user_id`,`used_at`,`expires_at`);

--
-- Indexes for table `permissions`
--
ALTER TABLE `permissions`
  ADD PRIMARY KEY (`permission_key`);

--
-- Indexes for table `products`
--
ALTER TABLE `products`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `code` (`code`),
  ADD UNIQUE KEY `barcode` (`barcode`),
  ADD KEY `fk_products_category` (`category_id`),
  ADD KEY `idx_products_name` (`name`),
  ADD KEY `idx_products_active` (`is_active`,`archived_at`);

--
-- Indexes for table `product_categories`
--
ALTER TABLE `product_categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `reversals`
--
ALTER TABLE `reversals`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference` (`reference`),
  ADD UNIQUE KEY `uq_reversal_source` (`source_type`,`source_id`),
  ADD KEY `fk_reversals_user` (`reversed_by`);

--
-- Indexes for table `roles`
--
ALTER TABLE `roles`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `role_permissions`
--
ALTER TABLE `role_permissions`
  ADD PRIMARY KEY (`role_id`,`permission_key`),
  ADD KEY `fk_role_permissions_permission` (`permission_key`);

--
-- Indexes for table `sales`
--
ALTER TABLE `sales`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference` (`reference`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD UNIQUE KEY `invoice_reference` (`invoice_reference`),
  ADD KEY `fk_sales_session` (`cash_session_id`),
  ADD KEY `fk_sales_customer` (`customer_id`),
  ADD KEY `fk_sales_reversed_by` (`reversed_by`),
  ADD KEY `idx_sales_date` (`created_at`),
  ADD KEY `idx_sales_cashier` (`cashier_id`,`created_at`);

--
-- Indexes for table `sales_quotes`
--
ALTER TABLE `sales_quotes`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference` (`reference`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD UNIQUE KEY `converted_sale_id` (`converted_sale_id`),
  ADD KEY `fk_sales_quotes_user` (`created_by`),
  ADD KEY `idx_sales_quotes_customer_date` (`customer_id`,`created_at`),
  ADD KEY `idx_sales_quotes_status_expiry` (`status`,`valid_until`);

--
-- Indexes for table `sales_quote_lines`
--
ALTER TABLE `sales_quote_lines`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_sales_quote_lines_quote` (`quote_id`),
  ADD KEY `idx_sales_quote_lines_product` (`product_id`);

--
-- Indexes for table `sale_lines`
--
ALTER TABLE `sale_lines`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_sale_lines_sale` (`sale_id`),
  ADD KEY `idx_sale_lines_product` (`product_id`);

--
-- Indexes for table `sale_payments`
--
ALTER TABLE `sale_payments`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_sale_payments_sale` (`sale_id`),
  ADD KEY `idx_sale_payments_method_date` (`method`,`created_at`);

--
-- Indexes for table `schema_migrations`
--
ALTER TABLE `schema_migrations`
  ADD PRIMARY KEY (`migration`);

--
-- Indexes for table `stock_balances`
--
ALTER TABLE `stock_balances`
  ADD PRIMARY KEY (`product_id`,`location_id`),
  ADD KEY `fk_stock_balances_location` (`location_id`);

--
-- Indexes for table `stock_counts`
--
ALTER TABLE `stock_counts`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference` (`reference`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `fk_stock_counts_created_by` (`created_by`),
  ADD KEY `fk_stock_counts_reviewed_by` (`reviewed_by`),
  ADD KEY `idx_stock_counts_status_date` (`status`,`created_at`);

--
-- Indexes for table `stock_count_lines`
--
ALTER TABLE `stock_count_lines`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_stock_count_product` (`count_id`,`product_id`),
  ADD KEY `fk_stock_count_lines_product` (`product_id`);

--
-- Indexes for table `stock_movements`
--
ALTER TABLE `stock_movements`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_stock_movements_user` (`created_by`),
  ADD KEY `idx_stock_movements_product_date` (`product_id`,`created_at`),
  ADD KEY `idx_stock_movements_reference` (`reference_type`,`reference_id`);

--
-- Indexes for table `suppliers`
--
ALTER TABLE `suppliers`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_suppliers_name` (`name`);

--
-- Indexes for table `system_settings`
--
ALTER TABLE `system_settings`
  ADD PRIMARY KEY (`setting_key`),
  ADD KEY `fk_settings_user` (`updated_by`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `fk_users_role` (`role_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `audit_events`
--
ALTER TABLE `audit_events`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=59;

--
-- AUTO_INCREMENT for table `auth_tokens`
--
ALTER TABLE `auth_tokens`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT for table `cash_movements`
--
ALTER TABLE `cash_movements`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `cash_sessions`
--
ALTER TABLE `cash_sessions`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `credit_ledger`
--
ALTER TABLE `credit_ledger`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `credit_payments`
--
ALTER TABLE `credit_payments`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `customers`
--
ALTER TABLE `customers`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `expenses`
--
ALTER TABLE `expenses`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `goods_receipts`
--
ALTER TABLE `goods_receipts`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `goods_receipt_lines`
--
ALTER TABLE `goods_receipt_lines`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `inventory_locations`
--
ALTER TABLE `inventory_locations`
  MODIFY `id` smallint(5) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `password_reset_tokens`
--
ALTER TABLE `password_reset_tokens`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `products`
--
ALTER TABLE `products`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `product_categories`
--
ALTER TABLE `product_categories`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `reversals`
--
ALTER TABLE `reversals`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `roles`
--
ALTER TABLE `roles`
  MODIFY `id` smallint(5) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `sales`
--
ALTER TABLE `sales`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `sales_quotes`
--
ALTER TABLE `sales_quotes`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `sales_quote_lines`
--
ALTER TABLE `sales_quote_lines`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `sale_lines`
--
ALTER TABLE `sale_lines`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `sale_payments`
--
ALTER TABLE `sale_payments`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `stock_counts`
--
ALTER TABLE `stock_counts`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `stock_count_lines`
--
ALTER TABLE `stock_count_lines`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `stock_movements`
--
ALTER TABLE `stock_movements`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `suppliers`
--
ALTER TABLE `suppliers`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `audit_events`
--
ALTER TABLE `audit_events`
  ADD CONSTRAINT `fk_audit_events_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

--
-- Constraints for table `auth_tokens`
--
ALTER TABLE `auth_tokens`
  ADD CONSTRAINT `fk_auth_tokens_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

--
-- Constraints for table `cash_movements`
--
ALTER TABLE `cash_movements`
  ADD CONSTRAINT `fk_cash_movements_session` FOREIGN KEY (`session_id`) REFERENCES `cash_sessions` (`id`),
  ADD CONSTRAINT `fk_cash_movements_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `cash_sessions`
--
ALTER TABLE `cash_sessions`
  ADD CONSTRAINT `fk_cash_sessions_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `fk_cash_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

--
-- Constraints for table `credit_accounts`
--
ALTER TABLE `credit_accounts`
  ADD CONSTRAINT `fk_credit_accounts_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`);

--
-- Constraints for table `credit_ledger`
--
ALTER TABLE `credit_ledger`
  ADD CONSTRAINT `fk_credit_ledger_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  ADD CONSTRAINT `fk_credit_ledger_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`),
  ADD CONSTRAINT `fk_credit_ledger_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `credit_payments`
--
ALTER TABLE `credit_payments`
  ADD CONSTRAINT `fk_credit_payments_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  ADD CONSTRAINT `fk_credit_payments_session` FOREIGN KEY (`cash_session_id`) REFERENCES `cash_sessions` (`id`),
  ADD CONSTRAINT `fk_credit_payments_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `credit_payment_allocations`
--
ALTER TABLE `credit_payment_allocations`
  ADD CONSTRAINT `fk_credit_allocations_payment` FOREIGN KEY (`payment_id`) REFERENCES `credit_payments` (`id`),
  ADD CONSTRAINT `fk_credit_allocations_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`);

--
-- Constraints for table `expenses`
--
ALTER TABLE `expenses`
  ADD CONSTRAINT `fk_expenses_approved_by` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `fk_expenses_recorded_by` FOREIGN KEY (`recorded_by`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `fk_expenses_reversed_by` FOREIGN KEY (`reversed_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `goods_receipts`
--
ALTER TABLE `goods_receipts`
  ADD CONSTRAINT `fk_goods_receipts_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`),
  ADD CONSTRAINT `fk_goods_receipts_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `goods_receipt_lines`
--
ALTER TABLE `goods_receipt_lines`
  ADD CONSTRAINT `fk_receipt_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  ADD CONSTRAINT `fk_receipt_lines_receipt` FOREIGN KEY (`receipt_id`) REFERENCES `goods_receipts` (`id`);

--
-- Constraints for table `password_reset_tokens`
--
ALTER TABLE `password_reset_tokens`
  ADD CONSTRAINT `fk_password_reset_tokens_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);

--
-- Constraints for table `products`
--
ALTER TABLE `products`
  ADD CONSTRAINT `fk_products_category` FOREIGN KEY (`category_id`) REFERENCES `product_categories` (`id`);

--
-- Constraints for table `reversals`
--
ALTER TABLE `reversals`
  ADD CONSTRAINT `fk_reversals_user` FOREIGN KEY (`reversed_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `role_permissions`
--
ALTER TABLE `role_permissions`
  ADD CONSTRAINT `fk_role_permissions_permission` FOREIGN KEY (`permission_key`) REFERENCES `permissions` (`permission_key`),
  ADD CONSTRAINT `fk_role_permissions_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`);

--
-- Constraints for table `sales`
--
ALTER TABLE `sales`
  ADD CONSTRAINT `fk_sales_cashier` FOREIGN KEY (`cashier_id`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `fk_sales_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  ADD CONSTRAINT `fk_sales_reversed_by` FOREIGN KEY (`reversed_by`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `fk_sales_session` FOREIGN KEY (`cash_session_id`) REFERENCES `cash_sessions` (`id`);

--
-- Constraints for table `sales_quotes`
--
ALTER TABLE `sales_quotes`
  ADD CONSTRAINT `fk_sales_quotes_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  ADD CONSTRAINT `fk_sales_quotes_sale` FOREIGN KEY (`converted_sale_id`) REFERENCES `sales` (`id`),
  ADD CONSTRAINT `fk_sales_quotes_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `sales_quote_lines`
--
ALTER TABLE `sales_quote_lines`
  ADD CONSTRAINT `fk_sales_quote_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  ADD CONSTRAINT `fk_sales_quote_lines_quote` FOREIGN KEY (`quote_id`) REFERENCES `sales_quotes` (`id`);

--
-- Constraints for table `sale_lines`
--
ALTER TABLE `sale_lines`
  ADD CONSTRAINT `fk_sale_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  ADD CONSTRAINT `fk_sale_lines_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`);

--
-- Constraints for table `sale_payments`
--
ALTER TABLE `sale_payments`
  ADD CONSTRAINT `fk_sale_payments_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`);

--
-- Constraints for table `stock_balances`
--
ALTER TABLE `stock_balances`
  ADD CONSTRAINT `fk_stock_balances_location` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations` (`id`),
  ADD CONSTRAINT `fk_stock_balances_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`);

--
-- Constraints for table `stock_counts`
--
ALTER TABLE `stock_counts`
  ADD CONSTRAINT `fk_stock_counts_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`),
  ADD CONSTRAINT `fk_stock_counts_reviewed_by` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `stock_count_lines`
--
ALTER TABLE `stock_count_lines`
  ADD CONSTRAINT `fk_stock_count_lines_count` FOREIGN KEY (`count_id`) REFERENCES `stock_counts` (`id`),
  ADD CONSTRAINT `fk_stock_count_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`);

--
-- Constraints for table `stock_movements`
--
ALTER TABLE `stock_movements`
  ADD CONSTRAINT `fk_stock_movements_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  ADD CONSTRAINT `fk_stock_movements_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `system_settings`
--
ALTER TABLE `system_settings`
  ADD CONSTRAINT `fk_settings_user` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`);

--
-- Constraints for table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
