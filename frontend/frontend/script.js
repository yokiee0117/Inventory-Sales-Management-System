class InventoryApp {
    constructor() {
        this.token = localStorage.getItem('token');
        this.user = JSON.parse(localStorage.getItem('user')) || null;
        this.apiUrl = 'http://localhost:8080/api';  // Change for online: 'https://your-render-url/api'
        this.products = []; this.sales = [];
        this.init();
    }

    init() {
        this.bindEvents();
        if (this.token && this.user) {
            this.showDashboard(); this.loadData();
        }
    }

    bindEvents() {
        document.getElementById('loginForm').addEventListener('submit', (e) => this.handleLogin(e));
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());
        document.getElementById('productForm').addEventListener('submit', (e) => this.createProduct(e));
        document.querySelectorAll('.tab-btn').forEach(btn => btn.addEventListener('click', (e) => this.switchTab(e)));
    }

    async apiRequest(endpoint, options = {}) {
        const config = { headers: { 'Content-Type': 'application/json', ...(this.token && { Authorization: `Bearer ${this.token}` }) }, ...options };
        try {
            const response = await fetch(`${this.apiUrl}${endpoint}`, config);
            const data = await response.json();
            if (!response.ok) throw new Error(data.msg || 'Request failed');
            return data;
        } catch (error) {
            console.error('API Error:', error);
            alert('Error: ' + error.message);
            throw error;
        }
    }

    async handleLogin(e) {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        try {
            const data = await this.apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
            this.token = data.token; this.user = data.user;
            localStorage.setItem('token', this.token);
            localStorage.setItem('user', JSON.stringify(this.user));
            this.showDashboard(); this.loadData();
        } catch (error) { alert('Login failed: ' + error.message); }
    }

    showDashboard() {
        document.getElementById('loginModal').classList.add('hidden');
        document.getElementById('dashboard').classList.remove('hidden');
        document.getElementById('userEmail').textContent = this.user.email;
    }

    async loadData() {
        try {
            const [productsRes, salesRes] = await Promise.all([this.apiRequest('/products'), this.apiRequest('/sales')]);
            this.products = productsRes.products; this.sales = salesRes;
            this.updateStats(productsRes.analytics);
            this.renderProducts(); this.renderSales();
        } catch (error) { console.error('Load data error:', error); }
    }

    switchTab(e) {
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
        e.target.classList.add('active');
        document.getElementById(e.target.dataset.tab + '-tab').classList.add('active');
    }

    updateStats(analytics) {
        document.getElementById('totalProducts').textContent = analytics.totalProducts || 0;
        document.getElementById('lowStock').textContent = analytics.lowStock || 0;
        document.getElementById('outOfStock').textContent = analytics.outOfStock || 0;
        document.getElementById('totalValue').textContent = `$${analytics.totalValue?.toLocaleString() || 0}`;
        document.getElementById('productsCount').textContent = `${analytics.totalProducts || 0} products`;
        document.getElementById('salesCount').textContent = `${this.sales.length} sales`;
    }

    renderProducts() {
        const tbody = document.getElementById('productsBody');
        tbody.innerHTML = this.products.map(product => {
            const stockClass = product.quantity === 0 ? 'stock-critical' : product.quantity <= product.reorderLevel ? 'stock-low' : 'stock-good';
            const value = (product.quantity * product.price).toLocaleString();
            return `
                <tr>
                    <td>${product.name}</td>
                    <td>${product.sku}</td>
                    <td><span class="category-badge category-${product.category.toLowerCase()}">${product.category}</span></td>
                    <td><span class="${stockClass}">${product.quantity}</span></td>
                    <td>$${product.price.toFixed(2)}</td>
                    <td>$${value}</td>
                    <td>
                        <button class="btn-small btn-edit" onclick="app.editProduct('${product._id}')"><i class="fas fa-edit"></i></button>
                        <button class="btn-small btn-delete" onclick="app.deleteProduct('${product._id}')"><i class="fas fa-trash"></i></button>
                        <button class="btn-small btn-sell" onclick="app.sellProduct('${product._id}', '${product.name}', ${product.price})"><i class="fas fa-shopping-cart"></i></button>
                    </td>
                </tr>`;
        }).join('');
    }

    renderSales() {
        const tbody = document.getElementById('salesBody');
        tbody.innerHTML = this.sales.map(sale => `
            <tr>
                <td>${sale.product.name}</td>
                <td>${sale.quantity}</td>
                <td>$${sale.product.price.toFixed(2)}</td>
                <td>$${sale.totalPrice.toLocaleString()}</td>
                <td>${new Date(sale.createdAt).toLocaleDateString()}</td>
            </tr>`).join('');
    }

    async createProduct(e) {
        e.preventDefault();
        const productData = {
            name: document.getElementById('productName').value,
            sku: document.getElementById('productSku').value,
            category: document.getElementById('productCategory').value,
            quantity: parseInt(document.getElementById('productQuantity').value),
            price: parseFloat(document.getElementById('productPrice').value),
            reorderLevel: parseInt(document.getElementById('productReorder').value)
        };
        try {
            await this.apiRequest('/products', { method: 'POST', body: JSON.stringify(productData) });
            this.loadData(); e.target.reset();
            alert('✅ Product added!');
        } catch (error) { alert('Error: ' + error.message); }
    }

    async sellProduct(productId, name, price) {
        const qty = prompt(`Sell ${name} ($${price.toFixed(2)} each)\nEnter quantity:`);
        if (!qty || isNaN(qty) || qty <= 0) return;
        try {
            await this.apiRequest('/sales', { method: 'POST', body: JSON.stringify({ productId, quantity: parseInt(qty) }) });
            this.loadData();
            alert(`✅ Sold ${qty} x ${name}!`);
        } catch (error) { alert('Error: ' + error.message); }
    }

    async deleteProduct(id) {
        if (!confirm('Delete this product?')) return;
        try {
            await this.apiRequest(`/products/${id}`, { method: 'DELETE' });
            this.loadData();
        } catch (error) { alert('Error: ' + error.message); }
    }

    async editProduct(id) {
        const name = prompt('New name:');
        if (!name) return;
        try {
            const product = await this.apiRequest(`/products/${id}`, { method: 'PUT', body: JSON.stringify({ name }) });
            this.loadData();
        } catch (error) { alert('Error: ' + error.message); }
    }

    logout() {
        localStorage.removeItem('token'); localStorage.removeItem('user');
        location.reload();
    }
}

const app = new InventoryApp();
