-- Gym Management System (MySQL 8.0.16+). Safe to run again.
CREATE DATABASE IF NOT EXISTS GymManagement;
USE GymManagement;

CREATE TABLE IF NOT EXISTS Members (
  MemberID INT AUTO_INCREMENT PRIMARY KEY,
  FirstName VARCHAR(50) NOT NULL,
  LastName VARCHAR(50) NOT NULL,
  Age INT CHECK (Age >= 16),
  City VARCHAR(50),
  JoinDate DATE DEFAULT (CURRENT_DATE),
  INDEX idx_city (City)
);
CREATE TABLE IF NOT EXISTS Plans (
  PlanID INT AUTO_INCREMENT PRIMARY KEY,
  PlanName VARCHAR(50) NOT NULL UNIQUE,
  Fee INT NOT NULL CHECK (Fee > 0)
);
CREATE TABLE IF NOT EXISTS Memberships (
  MembershipID INT AUTO_INCREMENT PRIMARY KEY,
  MemberID INT NOT NULL,
  PlanID INT NOT NULL,
  UNIQUE (MemberID, PlanID),
  FOREIGN KEY (MemberID) REFERENCES Members(MemberID) ON DELETE CASCADE,
  FOREIGN KEY (PlanID) REFERENCES Plans(PlanID) ON DELETE CASCADE
);

-- Supporting tables
CREATE TABLE IF NOT EXISTS Trainers (
  TrainerID INT AUTO_INCREMENT PRIMARY KEY, TrainerName VARCHAR(100) NOT NULL, Email VARCHAR(100));
CREATE TABLE IF NOT EXISTS Sections (
  SectionID INT AUTO_INCREMENT PRIMARY KEY, SectionName VARCHAR(100) NOT NULL,
  CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS FitnessScores (
  ScoreID INT AUTO_INCREMENT PRIMARY KEY, MembershipID INT NOT NULL,
  Score DECIMAL(5,2) NOT NULL CHECK (Score BETWEEN 0 AND 100),
  FOREIGN KEY (MembershipID) REFERENCES Memberships(MembershipID) ON DELETE CASCADE);

-- Unique index (created only once, so the script can run again)
SET @q = IF((SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Trainers' AND INDEX_NAME = 'idx_email') = 0,
  'CREATE UNIQUE INDEX idx_email ON Trainers(Email)', 'SELECT 1');
PREPARE s FROM @q;
EXECUTE s;
DEALLOCATE PREPARE s;
SHOW INDEXES FROM Members;
SHOW INDEXES FROM Trainers;
-- Clustered index: InnoDB makes the primary key the clustered index automatically.

-- Basic SELECT, LIMIT, aliases
SELECT * FROM Members;
SELECT FirstName AS 'First Name', LastName AS 'Last Name' FROM Members LIMIT 2;
SELECT LOWER(FirstName) AS LowerName FROM Members;

-- Filtering
SELECT DISTINCT City FROM Members;
SELECT * FROM Members WHERE Age BETWEEN 18 AND 30 AND City IN ('Kothrud','Baner');
SELECT * FROM Members WHERE FirstName LIKE 'A%' OR NOT City = 'Baner';
SELECT * FROM Members WHERE FirstName REGEXP 'a$' ORDER BY LastName LIMIT 5;
-- Functions and CASE
SELECT UPPER(FirstName) AS Name, YEAR(JoinDate) AS Joined,
  CASE WHEN Age < 22 THEN 'Junior' ELSE 'Adult' END AS Batch FROM Members;
SELECT COUNT(*), AVG(Age), MIN(Age), MAX(Age) FROM Members;
-- Joins
SELECT m.FirstName, p.PlanName FROM Memberships s
  JOIN Members m USING (MemberID) JOIN Plans p USING (PlanID);
SELECT m.FirstName, s.PlanID FROM Members m LEFT JOIN Memberships s USING (MemberID);
SELECT p.PlanName, s.MemberID FROM Memberships s RIGHT JOIN Plans p USING (PlanID);
SELECT COUNT(*) FROM Members CROSS JOIN Plans;
-- FULL JOIN (MySQL does this with UNION)
SELECT m.FirstName, s.PlanID FROM Members m LEFT JOIN Memberships s USING (MemberID)
UNION
SELECT m.FirstName, p.PlanID FROM Plans p
  LEFT JOIN Memberships s USING (PlanID) LEFT JOIN Members m USING (MemberID);
-- Grouping
SELECT City, COUNT(*) AS Total FROM Members GROUP BY City;
SELECT City, COUNT(*) AS Total FROM Members GROUP BY City HAVING COUNT(*) > 1;
-- Transaction (rolled back, so your data does not change)
START TRANSACTION;
UPDATE Members SET City = 'Wakad' WHERE MemberID = 1;
DELETE FROM Memberships WHERE MemberID = 1;
ROLLBACK;
START TRANSACTION;
COMMIT;

CREATE OR REPLACE VIEW KothrudMembers AS
  SELECT FirstName, LastName FROM Members WHERE City = 'Kothrud';
SELECT * FROM KothrudMembers;
DROP TRIGGER IF EXISTS capital_lastname;
CREATE TRIGGER capital_lastname BEFORE INSERT ON Members
  FOR EACH ROW SET NEW.LastName = UPPER(NEW.LastName);
DROP PROCEDURE IF EXISTS MembersByCity;
DELIMITER //
CREATE PROCEDURE MembersByCity(IN c VARCHAR(50))
BEGIN
  SELECT * FROM Members WHERE City = c;
END //
DELIMITER ;
CALL MembersByCity('Kothrud');

-- Full-text search
CREATE TABLE IF NOT EXISTS Tips (
  TipID INT AUTO_INCREMENT PRIMARY KEY, Title VARCHAR(100), Details TEXT,
  FULLTEXT (Title, Details));
INSERT IGNORE INTO Tips (TipID, Title, Details) VALUES
  (1, 'Protein', 'Include protein in every meal.'),
  (2, 'Water', 'Drink water during your workout.'),
  (3, 'Rest', 'Sleep well so muscles can recover.');
SELECT * FROM Tips WHERE MATCH(Title, Details) AGAINST('protein');

-- Users (the password is only an example)
CREATE USER IF NOT EXISTS 'gymstaff'@'localhost' IDENTIFIED BY 'Staff@123';
GRANT SELECT, INSERT ON GymManagement.* TO 'gymstaff'@'localhost';
SHOW GRANTS FOR 'gymstaff'@'localhost';
REVOKE INSERT ON GymManagement.* FROM 'gymstaff'@'localhost';
