-- Made-up databases for trying the app. Runs once, when the demo database is first created.
-- These passwords are only for the demo: the database can't be reached from outside its network.

CREATE ROLE card LOGIN PASSWORD 'demo';
CREATE DATABASE card OWNER card;

CREATE DATABASE expenses;
CREATE ROLE card_reader LOGIN PASSWORD 'demo';
\connect expenses

CREATE TABLE expenses (id int PRIMARY KEY, item text, price numeric(14, 0), date date, category text);
INSERT INTO expenses
SELECT id, item, price, bought + (current_date - DATE '2026-12-23'), category
FROM (VALUES
  (1, 'Keywell 75 keyboard', 1240000, DATE '2026-03-12', 'Electronics'),
  (2, 'Lintas running shoes', 1150000, DATE '2025-06-14', 'Clothes'),
  (3, 'Sora headphones', 1890000, DATE '2025-03-12', 'Electronics'),
  (4, 'Desk lamp', 245000, DATE '2026-11-30', 'Home'),
  (5, 'USB-C charger', 189000, DATE '2026-12-05', 'Electronics'),
  (6, 'Toothbrush, 4 pack', 60000, DATE '2026-12-12', 'Home'),
  (7, 'Fried rice', 28000, DATE '2026-12-21', 'Food'),
  (8, 'Train ticket', 45000, DATE '2026-12-20', 'Transport')
) AS made_up (id, item, price, bought, category);

-- The app sees one view and nothing else. It can't change anything.
CREATE VIEW card_expenses AS SELECT id, item, price, date, category FROM expenses;
GRANT SELECT ON card_expenses TO card_reader;
