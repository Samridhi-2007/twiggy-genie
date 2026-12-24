CREATE TABLE cart_items (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    dish_id VARCHAR(50) NOT NULL,
    restaurant_id VARCHAR(50) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),

    CONSTRAINT fk_cart_dish
        FOREIGN KEY (dish_id) REFERENCES dishes(id),

    CONSTRAINT fk_cart_restaurant
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
);

CREATE INDEX idx_cart_items_user_id
ON cart_items(user_id);