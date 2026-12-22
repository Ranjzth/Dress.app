-- Run this script in pgAdmin Query Tool after creating database: dress_shop_db

CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(20) NOT NULL CHECK (category IN ('Shirt', 'T-Shirt')),
    price NUMERIC(10, 2) NOT NULL,
    original_price NUMERIC(10, 2),
    sizes VARCHAR(100) DEFAULT 'S, M, L, XL',
    color VARCHAR(50),
    description TEXT,
    image_url TEXT,
    stock_status VARCHAR(20) DEFAULT 'In Stock',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shop_settings (
    id INT PRIMARY KEY DEFAULT 1,
    shop_name VARCHAR(100) DEFAULT 'Urban Threads',
    tagline VARCHAR(200) DEFAULT 'Premium Shirts & T-Shirts for Every Occasion',
    banner_image TEXT DEFAULT '',
    about_text TEXT DEFAULT 'Welcome to Urban Threads! We specialize in high-quality, comfortable, and trendy Shirts and T-Shirts tailored for modern style.',
    instagram_url TEXT DEFAULT 'https://instagram.com/yourshop',
    whatsapp_number VARCHAR(20) DEFAULT '919876543210',
    address TEXT DEFAULT 'Chennai, Tamil Nadu, India'
);

-- Insert default shop settings
INSERT INTO shop_settings (id, shop_name, tagline, about_text, instagram_url, whatsapp_number, address)
VALUES (
    1,
    'Urban Threads',
    'Premium Shirts & T-Shirts Collection',
    'Welcome to Urban Threads! We bring you the finest collection of casual shirts, formal shirts, oversized tees, and graphic T-shirts. Quality fabrics, perfect fit, and affordable prices right here in Tamil Nadu.',
    'https://instagram.com/yourshopid',
    '919876543210',
    'No. 12, Main Road, Chennai, Tamil Nadu'
) ON CONFLICT (id) DO NOTHING;

-- Sample Products
INSERT INTO products (name, category, price, original_price, sizes, color, description, image_url, stock_status)
VALUES
('Classic Linen White Shirt', 'Shirt', 899, 1299, 'S, M, L, XL', 'White', 'Breathable pure linen casual shirt perfect for summer outings.', '', 'In Stock'),
('Checked Slim Fit Flannel Shirt', 'Shirt', 749, 1099, 'M, L, XL', 'Navy & Red', 'Soft cotton flannel shirt with a sharp slim fit.', '', 'In Stock'),
('Oversized Drop Shoulder Tee', 'T-Shirt', 499, 799, 'S, M, L, XL, XXL', 'Black', 'Heavyweight 240 GSM cotton oversized T-shirt for street style.', '', 'In Stock'),
('Minimalist Polo T-Shirt', 'T-Shirt', 599, 899, 'S, M, L, XL', 'Olive Green', 'Smart-casual pique cotton polo T-shirt.', '', 'In Stock');
