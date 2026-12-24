CREATE TABLE order_confirmations (
    id BIGSERIAL PRIMARY KEY,
    confirmation_token VARCHAR(100) UNIQUE NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    cart_snapshot TEXT NOT NULL,
    total_amount NUMERIC(10, 2) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_order_confirmations_user_id
ON order_confirmations(user_id);