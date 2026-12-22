let token = sessionStorage.getItem('adminToken');
let adminProductsCache = [];

const loginSection = document.getElementById('loginSection');
const dashboardSection = document.getElementById('dashboardSection');

function showDashboard() {
    loginSection.style.display = 'none';
    dashboardSection.style.display = 'block';
    loadAdminProducts();
    loadAdminSettings();
}

function showLogin() {
    loginSection.style.display = 'flex';
    dashboardSection.style.display = 'none';
}

function forceLogout() {
    sessionStorage.removeItem('adminToken');
    localStorage.removeItem('adminToken'); // clear any old token
    token = null;
    showLogin();
}

// Clear any leftover old localStorage token on load
localStorage.removeItem('adminToken');

if (token) {
    showDashboard();
} else {
    showLogin();
}

// Make "View Shop" open in the same tab instead of a new tab
document.querySelectorAll('#dashboardSection a[href="/"]').forEach(link => {
    link.removeAttribute('target');
    link.addEventListener('click', () => {
        sessionStorage.removeItem('adminToken');
        localStorage.removeItem('adminToken');
    });
});

// Login
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errEl = document.getElementById('loginError');
    errEl.textContent = '';

    try {
        const res = await fetch('/api/admin/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) {
            errEl.textContent = data.error || 'Login failed';
            return;
        }
        token = data.token;
        sessionStorage.setItem('adminToken', token);
        showDashboard();
    } catch (err) {
        errEl.textContent = 'Server error. Make sure Node.js & PostgreSQL are running.';
    }
});

// Logout
document.getElementById('logoutBtn').addEventListener('click', () => {
    forceLogout();
});

// Tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.style.display = 'none');
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).style.display = 'block';
    });
});

// Render Products Table
function renderAdminProducts(list) {
    const tbody = document.getElementById('adminProductsList');
    if (!tbody) return;

    if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:16px; color:#6b7280;">No shirts found.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map(p => `
        <tr>
            <td>${p.image_url ? `<img src="${p.image_url}" class="thumb-img">` : 'No Photo'}</td>
            <td><strong>${p.name}</strong></td>
            <td>${p.category}</td>
            <td>₹${p.price}</td>
            <td>${p.stock_status}</td>
            <td class="actions-cell">
                <button class="btn btn-secondary btn-sm" onclick='editProduct(${JSON.stringify(p).replace(/'/g, "&#39;")})'>Edit</button>
                <button class="btn btn-danger btn-sm" onclick="deleteProduct(${p.id})">Delete</button>
            </td>
        </tr>
    `).join('');
}

// Load Products
async function loadAdminProducts() {
    const res = await fetch('/api/products');
    adminProductsCache = await res.json();
    const query = document.getElementById('adminSearchInput')?.value.trim().toLowerCase() || '';
    if (query) {
        const filtered = adminProductsCache.filter(p =>
            (p.name || '').toLowerCase().includes(query) ||
            (p.category || '').toLowerCase().includes(query)
        );
        renderAdminProducts(filtered);
    } else {
        renderAdminProducts(adminProductsCache);
    }
}

// Live Search listener
document.getElementById('adminSearchInput')?.addEventListener('input', (e) => {
    const query = e.target.value.trim().toLowerCase();
    const filtered = adminProductsCache.filter(p =>
        (p.name || '').toLowerCase().includes(query) ||
        (p.category || '').toLowerCase().includes(query)
    );
    renderAdminProducts(filtered);
});

// Add / Update Product
document.getElementById('productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('productId').value;
    const formData = new FormData();
    formData.append('name', document.getElementById('prodName').value);
    formData.append('category', document.getElementById('prodCategory').value);
    formData.append('price', document.getElementById('prodPrice').value);
    formData.append('original_price', document.getElementById('prodOriginalPrice').value);
    formData.append('sizes', document.getElementById('prodSizes').value);
    formData.append('color', document.getElementById('prodColor').value);
    formData.append('stock_status', document.getElementById('prodStock').value);
    formData.append('description', document.getElementById('prodDesc').value);
    formData.append('existing_image', document.getElementById('existingImage').value);

    const fileInput = document.getElementById('prodImage');
    if (fileInput.files[0]) {
        formData.append('image', fileInput.files[0]);
    }

    const url = id ? `/api/products/${id}` : '/api/products';
    const method = id ? 'PUT' : 'POST';

    const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
    });

    if (res.ok) {
        resetProductForm();
        loadAdminProducts();
    } else {
        alert('Error saving product');
    }
});

window.editProduct = function(p) {
    document.getElementById('productId').value = p.id;
    document.getElementById('prodName').value = p.name;
    document.getElementById('prodCategory').value = p.category;
    document.getElementById('prodPrice').value = p.price;
    document.getElementById('prodOriginalPrice').value = p.original_price || '';
    document.getElementById('prodSizes').value = p.sizes || '';
    document.getElementById('prodColor').value = p.color || '';
    document.getElementById('prodStock').value = p.stock_status || 'In Stock';
    document.getElementById('prodDesc').value = p.description || '';
    document.getElementById('existingImage').value = p.image_url || '';
    document.getElementById('productFormTitle').textContent = 'Edit Shirt';
    document.getElementById('saveProdBtn').textContent = 'Update Product';
    document.getElementById('cancelEditBtn').style.display = 'inline-block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

function resetProductForm() {
    document.getElementById('productForm').reset();
    document.getElementById('productId').value = '';
    document.getElementById('existingImage').value = '';
    document.getElementById('productFormTitle').textContent = 'Add New Shirt';
    document.getElementById('saveProdBtn').textContent = 'Add Product';
    document.getElementById('cancelEditBtn').style.display = 'none';
}

document.getElementById('cancelEditBtn').addEventListener('click', resetProductForm);

window.deleteProduct = async function(id) {
    if (!confirm('Are you sure you want to delete this shirt?')) return;
    const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) loadAdminProducts();
};

// Settings
async function loadAdminSettings() {
    const res = await fetch('/api/settings');
    const data = await res.json();
    document.getElementById('setShopName').value = data.shop_name || '';
    document.getElementById('setTagline').value = data.tagline || '';
    document.getElementById('setInstagram').value = data.instagram_url || '';
    document.getElementById('setWhatsapp').value = data.whatsapp_number || '';
    document.getElementById('setAddress').value = data.address || '';
    document.getElementById('setAbout').value = data.about_text || '';
    document.getElementById('existingBanner').value = data.banner_image || '';

    const existingLogoEl = document.getElementById('existingLogo');
    if (existingLogoEl) existingLogoEl.value = data.logo_image || '';
}

document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('shop_name', document.getElementById('setShopName').value);
    formData.append('tagline', document.getElementById('setTagline').value);
    formData.append('instagram_url', document.getElementById('setInstagram').value);
    formData.append('whatsapp_number', document.getElementById('setWhatsapp').value);
    formData.append('address', document.getElementById('setAddress').value);
    formData.append('about_text', document.getElementById('setAbout').value);
    formData.append('existing_banner', document.getElementById('existingBanner').value);

    const bannerInput = document.getElementById('setBannerImage');
    if (bannerInput && bannerInput.files[0]) {
        formData.append('banner_image', bannerInput.files[0]);
    }

    const existingLogoEl = document.getElementById('existingLogo');
    if (existingLogoEl) {
        formData.append('existing_logo', existingLogoEl.value);
    }

    const logoInput = document.getElementById('setLogoImage');
    if (logoInput && logoInput.files[0]) {
        formData.append('logo_image', logoInput.files[0]);
    }

    const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
    });

    const msgEl = document.getElementById('settingsMsg');
    if (res.ok) {
        const updated = await res.json();
        if (existingLogoEl && updated.logo_image) existingLogoEl.value = updated.logo_image;
        if (updated.banner_image) document.getElementById('existingBanner').value = updated.banner_image;
        msgEl.textContent = 'Settings updated successfully!';
        setTimeout(() => msgEl.textContent = '', 3000);
    } else {
        msgEl.textContent = 'Error updating settings.';
    }
});

// Change Admin Username / Password (with auto logout)
document.getElementById('changePasswordForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentPassword = document.getElementById('currentPassword').value;
    const newUsername = document.getElementById('newUsername').value.trim();
    const newPassword = document.getElementById('newPassword').value;
    const msgEl = document.getElementById('pwChangeMsg');

    msgEl.textContent = 'Updating...';
    msgEl.style.color = '#6b7280';

    try {
        const res = await fetch('/api/admin/change-password', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ currentPassword, newUsername, newPassword })
        });
        const data = await res.json();

        if (!res.ok) {
            msgEl.textContent = data.error || 'Update failed.';
            msgEl.style.color = '#dc2626';
            return;
        }

        msgEl.textContent = 'Updated! Logging out...';
        msgEl.style.color = '#16a34a';
        document.getElementById('changePasswordForm').reset();

        setTimeout(() => {
            forceLogout();
        }, 1200);
    } catch (err) {
        msgEl.textContent = 'Server error. Try again.';
        msgEl.style.color = '#dc2626';
    }
});

// ==================== AUTO-LOGOUT ON BACK / LEAVE ====================
window.addEventListener('popstate', () => {
    if (token) forceLogout();
});

window.addEventListener('pageshow', (e) => {
    if (e.persisted) forceLogout();
});

window.addEventListener('pagehide', () => {
    sessionStorage.removeItem('adminToken');
    localStorage.removeItem('adminToken');
});