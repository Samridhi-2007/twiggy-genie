CREATE TABLE dishes (
    id VARCHAR(50) PRIMARY KEY,
    restaurant_id VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    veg_type VARCHAR(20),
    jain_friendly BOOLEAN DEFAULT FALSE,
    spice_level INTEGER,
    allergens JSONB,
    price NUMERIC(10, 2) NOT NULL,
    prep_minutes INTEGER,
    rating NUMERIC(3, 2),

    CONSTRAINT fk_dishes_restaurant
        FOREIGN KEY (restaurant_id)
        REFERENCES restaurants(id)
);