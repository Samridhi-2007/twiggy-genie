CREATE TABLE user_profiles (
    id VARCHAR(36) PRIMARY KEY,
    diet VARCHAR(30) NOT NULL,
    city VARCHAR(100) NOT NULL,
    budget NUMERIC(10, 2) NOT NULL,
    allergens TEXT
);