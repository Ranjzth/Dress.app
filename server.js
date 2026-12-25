const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const pool = require('./db');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_key_change_this_123';

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(__dirname));

// Multer memory storage (saves images directly to PostgreSQL as Base64 so Render Free won't delete them)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit per image
        fieldSize: 10 * 1024 * 1024 // 10MB limit for Base64/text fields
    }
});

function fileToDataUrl(file) {
    return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
}

// Auto-create tables & create default Ranjith admin (WITHOUT resetting password on restart)
async function initDefaultAdmin() {
    try {
        // 1. Auto-create tables if they don't exist
        await pool.query(`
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
                shop_name VARCHAR(100) DEFAULT 'U & I ATTIRS',
                tagline VARCHAR(200) DEFAULT 'Premium Shirts & T-Shirts for Every Occasion',
                banner_image TEXT DEFAULT '',
                about_text TEXT DEFAULT 'Welcome to U & I ATTIRS!',
                instagram_url TEXT DEFAULT 'https://instagram.com/yourshop',
                whatsapp_number VARCHAR(20) DEFAULT '919876543210',
                address TEXT DEFAULT 'Chennai, Tamil Nadu, India'
            );
            INSERT INTO shop_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
        `);

        // 2. Old default 'admin' account irundha automatic-a delete pannidum
        await pool.query("DELETE FROM admins WHERE username = 'admin'");

        // 3. 'Ranjith' account illana mattum create pannum (irundha password-a maathaadhu)
        const check = await pool.query('SELECT * FROM admins WHERE username = $1', ['Ranjith']);
        if (check.rows.length === 0) {
            const hash = await bcrypt.hash('admin@2026', 10);
            await pool.query('INSERT INTO admins (username, password_hash) VALUES ($1, $2)', ['Ranjith', hash]);
            console.log('Default admin created -> username: Ranjith | password: admin@2026');
        }
    } catch (err) {
        console.log('DB init error:', err.message);
    }
}
initDefaultAdmin();

// Auth Middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Access denied. Please login.' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid or expired token.' });
        req.user = user;
        next();
    });
}

// ==================== AUTH ROUTES ====================
app.post('/api/admin/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const result = await pool.query('SELECT * FROM admins WHERE username = $1', [username]);
        if (result.rows.length === 0) return res.status(401).json({ error: 'Invalid username or password' });

        const admin = result.rows[0];
        const valid = await bcrypt.compare(password, admin.password_hash);
        if (!valid) return res.status(401).json({ error: 'Invalid username or password' });

        const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ token, username: admin.username });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Change Admin Username / Password from Admin Panel
app.post('/api/admin/change-password', authenticateToken, async (req, res) => {
    try {
        const { currentPassword, newUsername, newPassword } = req.body;
        const adminId = req.user.id;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Current password and new password are required.' });
        }

        const result = await pool.query('SELECT * FROM admins WHERE id = $1', [adminId]);
        if (!result.rows.length) {
            return res.status(404).json({ error: 'Admin account not found.' });
        }

        const admin = result.rows[0];
        const isMatch = await bcrypt.compare(currentPassword, admin.password_hash);
        if (!isMatch) {
            return res.status(400).json({ error: 'Current password is incorrect.' });
        }

        const updatedUsername = (newUsername && newUsername.trim()) ? newUsername.trim() : admin.username;
        const newHash = await bcrypt.hash(newPassword, 10);

        await pool.query(
            'UPDATE admins SET username = $1, password_hash = $2 WHERE id = $3',
            [updatedUsername, newHash, adminId]
        );

        res.json({ message: 'Username & Password updated successfully!' });
    } catch (err) {
        console.error('Change password error:', err);
        res.status(500).json({ error: 'Failed to update password.' });
    }
});

// ==================== PUBLIC SHOP SETTINGS ====================
app.get('/api/settings', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM shop_settings WHERE id = 1');
        res.json(result.rows[0] || {});
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/settings', authenticateToken, upload.single('banner_image'), async (req, res) => {
    const { shop_name, tagline, about_text, instagram_url, whatsapp_number, address } = req.body;
    try {
        let bannerUrl;
        if (req.file) {
            bannerUrl = fileToDataUrl(req.file);
        } else {
            // Keep existing banner from DB safely if no new file is uploaded
            const current = await pool.query('SELECT banner_image FROM shop_settings WHERE id = 1');
            bannerUrl = current.rows[0]?.banner_image || '';
        }

        const result = await pool.query(
            `UPDATE shop_settings SET shop_name=$1, tagline=$2, banner_image=$3, about_text=$4, instagram_url=$5, whatsapp_number=$6, address=$7 WHERE id=1 RETURNING *`,
            [shop_name, tagline, bannerUrl, about_text, instagram_url, whatsapp_number, address]
        );
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Settings update error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ==================== PRODUCT ROUTES ====================
app.get('/api/products', async (req, res) => {
    const { category, search } = req.query;
    try {
        let query = 'SELECT * FROM products WHERE 1=1';
        const params = [];

        if (category && category !== 'All') {
            params.push(category);
            query += ` AND LOWER(category) = LOWER($${params.length})`;
        }
        if (search) {
            params.push(`%${search}%`);
            query += ` AND (LOWER(name) LIKE LOWER($${params.length}) OR LOWER(description) LIKE LOWER($${params.length}))`;
        }
        query += ' ORDER BY created_at DESC';

        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/products', authenticateToken, upload.single('image'), async (req, res) => {
    const { name, category, price, original_price, sizes, color, description, stock_status } = req.body;
    const imageUrl = req.file ? fileToDataUrl(req.file) : '';
    try {
        const result = await pool.query(
            `INSERT INTO products (name, category, price, original_price, sizes, color, description, image_url, stock_status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
            [name, category, price, original_price || null, sizes, color, description, imageUrl, stock_status || 'In Stock']
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/products/:id', authenticateToken, upload.single('image'), async (req, res) => {
    const { id } = req.params;
    const { name, category, price, original_price, sizes, color, description, stock_status, existing_image } = req.body;
    const imageUrl = req.file ? fileToDataUrl(req.file) : (existing_image || '');
    try {
        const result = await pool.query(
            `UPDATE products SET name=$1, category=$2, price=$3, original_price=$4, sizes=$5, color=$6, description=$7, image_url=$8, stock_status=$9
             WHERE id=$10 RETURNING *`,
            [name, category, price, original_price || null, sizes, color, description, imageUrl, stock_status || 'In Stock', id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'Product not found' });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/products/:id', authenticateToken, async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query('DELETE FROM products WHERE id=$1 RETURNING *', [id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Product not found' });
        res.json({ message: 'Product deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Serve frontend pages
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Admin Panel at http://localhost:${PORT}/admin`);
});
