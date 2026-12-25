let shopWhatsapp = '919150003378';
let currentCategory = 'All';
let allProductsCache = [];

// Update Top Marquee with Shop Name
function updateMarquee(shopName) {
    if (!shopName) return;
    const text = `WELCOME TO ${shopName.trim().toUpperCase()} – DISCOVER YOUR STYLE`;

    const targets = document.querySelectorAll('.marquee-shop-name');
    if (targets.length > 0) {
        targets.forEach(el => { el.textContent = text; });
    } else {
        document.querySelectorAll('.marquee-group span:not(.dot)').forEach(el => {
            el.textContent = text;
        });
    }
}

function applySettings(data) {
    if (!data || !data.shop_name) return;

    document.title = `${data.shop_name} - Shirts`;

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    setText('navShopName', data.shop_name);
    setText('heroShopName', data.shop_name);
    setText('footerShopName', data.shop_name);
    setText('copyShopName', data.shop_name);
    setText('heroTagline', data.tagline || '');
    setText('aboutText', data.about_text || '');
    setText('footerAddress', data.address || '');

    // Update Top Marquee automatically
    updateMarquee(data.shop_name);

    if (data.banner_image) {
        const bannerEl = document.querySelector('.hero-banner');
        if (bannerEl) bannerEl.style.backgroundImage = `url('${data.banner_image}')`;
    }

    // Update Footer & Floating Instagram Button links from Admin Settings
    const instaEl = document.getElementById('instagramLink');
    const floatInsta = document.getElementById('floatingInsta');
    if (data.instagram_url) {
        if (instaEl) instaEl.href = data.instagram_url;
        if (floatInsta) {
            floatInsta.href = data.instagram_url;
            floatInsta.style.display = 'inline-flex';
        }
    } else if (floatInsta) {
        floatInsta.style.display = 'none';
    }

    if (data.whatsapp_number) {
        shopWhatsapp = data.whatsapp_number.replace(/\D/g, '');
        const footerPhoneEl = document.getElementById('footerPhone');
        if (footerPhoneEl) footerPhoneEl.textContent = `+${shopWhatsapp}`;

        const waUrl = `https://wa.me/${shopWhatsapp}?text=${encodeURIComponent('Hi! I saw your shop online and want to know more about your Shirts.')}`;
        const heroWa = document.getElementById('heroWhatsappBtn');
        const waLink = document.getElementById('whatsappLink');
        const floatingWa = document.getElementById('floatingWhatsapp');

        if (heroWa) heroWa.href = waUrl;
        if (waLink) waLink.href = waUrl;
        if (floatingWa) floatingWa.href = waUrl;
    }
}

async function loadSettings() {
    // 1. Apply cached settings immediately so there is NO flash
    try {
        const cached = localStorage.getItem('shop_settings_cache');
        if (cached) applySettings(JSON.parse(cached));
    } catch (e) {}

    // 2. Fetch latest settings from DB in background and update cache
    try {
        const res = await fetch('/api/settings?t=' + Date.now(), { cache: 'no-store' });
        const data = await res.json();
        if (!data.shop_name) return;

        applySettings(data);
        localStorage.setItem('shop_settings_cache', JSON.stringify(data));
    } catch (err) {
        console.error('Error loading settings:', err);
    }
}

// Mobile Hamburger Menu Toggle & Active Link
const menuToggle = document.getElementById('menuToggle');
const navLinks = document.getElementById('navLinks');

if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        navLinks.classList.toggle('active');
    });

    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            if (!link.classList.contains('admin-link')) {
                navLinks.querySelectorAll('a').forEach(a => a.classList.remove('active'));
                link.classList.add('active');
            }
            navLinks.classList.remove('active');
        });
    });

    document.addEventListener('click', () => {
        navLinks.classList.remove('active');
    });
}

// Home & Collection Section Switch
const homeSection = document.getElementById('home');
const collectionSection = document.getElementById('collection');
const aboutSection = document.getElementById('about');
const contactSection = document.getElementById('contact');

function showHomePage() {
    if (homeSection) homeSection.style.display = 'flex';
    if (aboutSection) aboutSection.style.display = 'block';
    if (contactSection) contactSection.style.display = 'block';
    if (collectionSection) collectionSection.style.display = 'none';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showCollectionPage() {
    if (homeSection) homeSection.style.display = 'none';
    if (aboutSection) aboutSection.style.display = 'none';
    if (collectionSection) collectionSection.style.display = 'block';
    if (contactSection) contactSection.style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('a[href="#collection"]').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        showCollectionPage();
    });
});

document.querySelectorAll('a[href="#home"]').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        showHomePage();
    });
});

document.querySelectorAll('a[href="#about"]').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        showHomePage();
        if (aboutSection) aboutSection.scrollIntoView({ behavior: 'smooth' });
    });
});

// Load Boutique Product Cards
async function loadProducts() {
    const search = document.getElementById('searchInput')?.value.trim() || '';
    const grid = document.getElementById('productsGrid');
    if (!grid) return;

    try {
        const res = await fetch(`/api/products?category=${encodeURIComponent(currentCategory)}&search=${encodeURIComponent(search)}`);
        const products = await res.json();

        // Sort logic
        const sortBy = document.getElementById('sortSelect')?.value || 'newest';
        if (sortBy === 'low-high') {
            products.sort((a, b) => Number(a.price) - Number(b.price));
        } else if (sortBy === 'high-low') {
            products.sort((a, b) => Number(b.price) - Number(a.price));
        }

        // Update Product Count (if element exists)
        const countEl = document.getElementById('productCount');
        if (countEl) {
            countEl.textContent = `Showing ${products.length} Shirt${products.length === 1 ? '' : 's'}`;
        }

        // Cache products for Wishlist modal when viewing all
        if (!search && currentCategory === 'All') {
            allProductsCache = products;
        }

        if (!products.length) {
            grid.innerHTML = '<p class="loading-text">No shirts found.</p>';
            return;
        }

        const wishlist = JSON.parse(localStorage.getItem('wishlist') || '[]');
        const shopLabel = document.getElementById('navShopName')?.textContent?.trim() || 'U & I ATTIRS';

        grid.innerHTML = products.map(p => {
            const price = Number(p.price);
            const origPrice = Number(p.original_price || 0);
            const savePercent = origPrice > price ? Math.round(((origPrice - price) / origPrice) * 100) : 0;
            const isLiked = wishlist.includes(p.id);
            const imgTag = p.image_url
                ? `<img src="${p.image_url}" alt="${p.name}" class="pcard-img">`
                : `<div class="pcard-img pcard-placeholder">Shirt Photo</div>`;

            const safeProduct = JSON.stringify(p).replace(/'/g, '&#39;');

            return `
                <div class="pcard" onclick='openProductModal(${safeProduct})'>
                    <div class="pcard-img-box">
                        <span class="badge-new">NEW ARRIVAL</span>
                        <button class="wishlist-btn ${isLiked ? 'liked' : ''}" onclick="event.stopPropagation(); toggleWishlist(this, ${p.id})" aria-label="Wishlist">
                            ${isLiked ? '&#9829;' : '&#9825;'}
                        </button>
                        ${imgTag}
                    </div>
                    <div class="pcard-body">
                        <span class="pcard-category">${shopLabel}</span>
                        <h3 class="pcard-title">${p.name}</h3>
                        <div class="pcard-price-row">
                            ${origPrice > price ? `<span class="pcard-orig-price">₹${origPrice}</span>` : ''}
                            <span class="pcard-price">₹${price}</span>
                            ${savePercent > 0 ? `<span class="save-badge">-${savePercent}%</span>` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (err) {
        grid.innerHTML = '<p class="loading-text">Failed to load products.</p>';
    }
}

window.toggleWishlist = function(btn, id) {
    let wishlist = JSON.parse(localStorage.getItem('wishlist') || '[]');
    if (wishlist.includes(id)) {
        wishlist = wishlist.filter(item => item !== id);
        btn.classList.remove('liked');
        btn.innerHTML = '&#9825;';
    } else {
        wishlist.push(id);
        btn.classList.add('liked');
        btn.innerHTML = '&#9829;';
    }
    localStorage.setItem('wishlist', JSON.stringify(wishlist));

    // If wishlist modal is open, refresh it live
    const modal = document.getElementById('wishlistModal');
    if (modal && modal.style.display === 'flex') {
        openWishlistModal();
    }
};

window.openProductModal = function(p) {
    const price = Number(p.price);
    const origPrice = Number(p.original_price || 0);
    const savePercent = origPrice > price ? Math.round(((origPrice - price) / origPrice) * 100) : 0;

    document.getElementById('modalImgWrap').innerHTML = p.image_url
        ? `<img src="${p.image_url}" alt="${p.name}" class="modal-img">`
        : `<div class="pcard-img pcard-placeholder" style="height:260px;">Shirt Photo</div>`;

    const shopLabel = document.getElementById('navShopName')?.textContent?.trim() || 'U & I ATTIRS';
    document.getElementById('modalCategory').textContent = shopLabel.toUpperCase();
    document.getElementById('modalName').textContent = p.name;
    document.getElementById('modalPrice').textContent = `₹${price}`;
    document.getElementById('modalOrigPrice').textContent = origPrice > price ? `₹${origPrice}` : '';

    const saveEl = document.getElementById('modalSaveBadge');
    if (savePercent > 0) {
        saveEl.textContent = `-${savePercent}%`;
        saveEl.style.display = 'inline-block';
    } else {
        saveEl.style.display = 'none';
    }

    document.getElementById('modalDesc').textContent = p.description || 'Premium quality fabric with comfortable fit.';
    document.getElementById('modalColor').textContent = p.color || '-';
    document.getElementById('modalStock').textContent = p.stock_status || 'In Stock';

    // Build clickable size buttons
    const sizesList = (p.sizes || 'S, M, L, XL').split(',').map(s => s.trim()).filter(Boolean);
    let selectedSize = sizesList[0] || 'M';
    const sizeContainer = document.getElementById('modalSizeButtons');

    // Clean WhatsApp Message (NO Base64 string!)
    const updateWaLink = () => {
        const msgLines = [
            `Hi! I want to order:`,
            `Shirt: ${p.name}`,
            `Price: ₹${price}`,
            `Selected Size: ${selectedSize}`,
            p.color ? `Color: ${p.color}` : '',
            `Link: ${window.location.origin}`
        ].filter(Boolean).join('\n');

        document.getElementById('modalWhatsappBtn').href = `https://wa.me/${shopWhatsapp}?text=${encodeURIComponent(msgLines)}`;
    };

    if (sizeContainer) {
        sizeContainer.innerHTML = sizesList.map((sz, i) => `
            <button type="button" class="size-btn ${i === 0 ? 'active' : ''}" data-size="${sz}">${sz}</button>
        `).join('');

        sizeContainer.querySelectorAll('.size-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                sizeContainer.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                selectedSize = btn.dataset.size;
                updateWaLink();
            });
        });
    } else {
        const oldSizesEl = document.getElementById('modalSizes');
        if (oldSizesEl) oldSizesEl.textContent = p.sizes || 'S, M, L, XL';
    }

    updateWaLink();
    document.getElementById('productModal').style.display = 'flex';
};

// Open Favorites Modal & show only liked shirts
async function openWishlistModal() {
    const modal = document.getElementById('wishlistModal');
    const grid = document.getElementById('wishlistGrid');
    if (!modal || !grid) return;

    const wishlist = JSON.parse(localStorage.getItem('wishlist') || '[]');

    if (allProductsCache.length === 0) {
        try {
            const res = await fetch('/api/products');
            allProductsCache = await res.json();
        } catch (err) {
            grid.innerHTML = '<p class="loading-text">Failed to load favorites.</p>';
            modal.style.display = 'flex';
            return;
        }
    }

    const favProducts = allProductsCache.filter(p => wishlist.includes(p.id));
    const shopLabel = document.getElementById('navShopName')?.textContent?.trim() || 'U & I ATTIRS';

    if (!favProducts.length) {
        grid.innerHTML = '<p style="grid-column: 1 / -1; text-align:center; color:#6b7280; padding:20px;">No favorite shirts yet.</p>';
    } else {
        grid.innerHTML = favProducts.map(p => {
            const price = Number(p.price);
            const origPrice = Number(p.original_price || 0);
            const savePercent = origPrice > price ? Math.round(((origPrice - price) / origPrice) * 100) : 0;
            const imgTag = p.image_url
                ? `<img src="${p.image_url}" alt="${p.name}" class="pcard-img">`
                : `<div class="pcard-img pcard-placeholder">Shirt Photo</div>`;
            const safeProduct = JSON.stringify(p).replace(/'/g, '&#39;');

            return `
                <div class="pcard" onclick='document.getElementById("wishlistModal").style.display="none"; openProductModal(${safeProduct})'>
                    <div class="pcard-img-box">
                        <button class="wishlist-btn liked" onclick="event.stopPropagation(); toggleWishlist(this, ${p.id})" aria-label="Remove Favorite">&#9829;</button>
                        ${imgTag}
                    </div>
                    <div class="pcard-body">
                        <span class="pcard-category">${shopLabel}</span>
                        <h3 class="pcard-title">${p.name}</h3>
                        <div class="pcard-price-row">
                            ${origPrice > price ? `<span class="pcard-orig-price">₹${origPrice}</span>` : ''}
                            <span class="pcard-price">₹${price}</span>
                            ${savePercent > 0 ? `<span class="save-badge">-${savePercent}%</span>` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    modal.style.display = 'flex';
}

// Click listeners for Navbar Heart & Modals Close
document.getElementById('wishlistNavBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    openWishlistModal();
});

document.addEventListener('click', (e) => {
    const modal = document.getElementById('productModal');
    if (modal && (e.target.closest('#closeModalBtn') || e.target.closest('.modal-close') || e.target === modal)) {
        modal.style.display = 'none';
    }

    const wModal = document.getElementById('wishlistModal');
    if (wModal && (e.target.closest('#closeWishlistBtn') || e.target === wModal)) {
        wModal.style.display = 'none';
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const modal = document.getElementById('productModal');
        if (modal) modal.style.display = 'none';
        const wModal = document.getElementById('wishlistModal');
        if (wModal) wModal.style.display = 'none';
    }
});

// Search & Sort listeners
document.getElementById('searchInput')?.addEventListener('input', () => {
    loadProducts();
});

document.getElementById('sortSelect')?.addEventListener('change', () => {
    loadProducts();
});

// Scroll Reveal & Card Stagger Animation
(function initLuxuryAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });

    function observeElements() {
        const targets = document.querySelectorAll('.pcard, .feature-card, .footer-col, section h2');
        targets.forEach((el, index) => {
            if (!el.classList.contains('reveal-item')) {
                el.classList.add('reveal-item');
                el.style.transitionDelay = `${(index % 4) * 0.08}s`;
                observer.observe(el);
            }
        });
    }

    observeElements();
    const grid = document.getElementById('productsGrid');
    if (grid) {
        const mo = new MutationObserver(() => observeElements());
        mo.observe(grid, { childList: true });
    }
})();

// Start app
loadSettings().then(loadProducts);

// Light & Subtle Snowfall (Pani) Effect
(function initSnowfall() {
    const snowWrap = document.createElement('div');
    snowWrap.className = 'snow-container';
    document.body.appendChild(snowWrap);

    const flakeCount = 16; // Light snowfall (16 snowflakes mattum)

    for (let i = 0; i < flakeCount; i++) {
        const flake = document.createElement('div');
        flake.className = 'snowflake';

        const size = Math.random() * 3 + 2; // 2px to 5px (chinna size)
        flake.style.width = `${size}px`;
        flake.style.height = `${size}px`;
        flake.style.left = `${Math.random() * 100}%`;
        flake.style.opacity = (Math.random() * 0.35 + 0.2).toFixed(2); // romba light opacity
        flake.style.animationDuration = `${Math.random() * 8 + 10}s`; // slow-a (10s–18s)
        flake.style.animationDelay = `${Math.random() * 10}s`;

        snowWrap.appendChild(flake);
    }
})();
