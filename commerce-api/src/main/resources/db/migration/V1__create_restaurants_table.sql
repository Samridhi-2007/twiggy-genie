CREATE TABLE restaurants (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    cuisine VARCHAR(100),
    description TEXT,
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    rating NUMERIC(3, 2),
    open_hours VARCHAR(100),
    is_open BOOLEAN DEFAULT TRUE,
    price_band INTEGER
);