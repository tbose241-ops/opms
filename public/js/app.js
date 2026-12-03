(function () {
  const CART_KEY = 'opms_cart_v1';
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const formatINR = (n) => `₹${round2(n).toFixed(2)}`;

  let medicinesCache = [];
  let uploadedPrescriptionId = null;

  function getCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    renderCartBadge();
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function switchTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${tabId}`);
    });

    if (tabId === 'checkout') renderCart();
    if (tabId === 'orders') loadOrders();
    if (tabId === 'pharmacist') loadPharmacistQueue();
    if (tabId === 'admin') loadAdminDashboard();
    if (tabId === 'delivery') loadDeliveryPortal();
  }

  function renderAuthArea() {
    const session = OpmsApi.getSession();
    const authArea = document.getElementById('authArea');
    const roleTabs = document.querySelectorAll('.role-tab');

    if (!session) {
      authArea.innerHTML = `<button id="openAuthBtn" class="btn btn-primary">Login / Register</button>`;
      document.getElementById('openAuthBtn').addEventListener('click', () => openAuthModal('login'));
      roleTabs.forEach((t) => t.classList.add('hidden'));
      return;
    }

    const { user } = session;
    authArea.innerHTML = `
      <div class="user-pill">
        <span>${user.name.split(' (')[0]}</span>
        <span class="role-tag">${user.role}</span>
        <button id="logoutBtn" class="btn btn-sm btn-outline">Logout</button>
      </div>
    `;
    document.getElementById('logoutBtn').addEventListener('click', async () => {
      await OpmsApi.logout();
      uploadedPrescriptionId = null;
      renderAuthArea();
      switchTab('catalog');
      showToast('Logged out successfully.');
    });

    roleTabs.forEach((t) => {
      const allowed = (t.dataset.roles || '').split(',');
      t.classList.toggle('hidden', !allowed.includes(user.role));
    });

    const addrInput = document.getElementById('deliveryAddressInput');
    if (addrInput && !addrInput.value && user.address) {
      addrInput.value = user.address;
    }
  }

  function openAuthModal(mode = 'login') {
    document.getElementById('authModal').classList.remove('hidden');
    toggleAuthMode(mode);
  }

  function closeAuthModal() {
    document.getElementById('authModal').classList.add('hidden');
  }

  function toggleAuthMode(mode) {
    const isLogin = mode === 'login';
    document.getElementById('loginForm').classList.toggle('hidden', !isLogin);
    document.getElementById('registerForm').classList.toggle('hidden', isLogin);
    document.getElementById('showLoginTab').classList.toggle('active', isLogin);
    document.getElementById('showRegisterTab').classList.toggle('active', !isLogin);
    document.getElementById('authModalTitle').textContent = isLogin ? 'Sign In to OPMS' : 'Create Customer Account';
  }

  async function loadMedicines() {
    const q = document.getElementById('searchInput').value;
    const cat = document.getElementById('categoryFilter').value;
    const rxFilter = document.getElementById('rxFilter').value;

    const { medicines } = await OpmsApi.getMedicines(q, cat);
    medicinesCache = medicines;

    // Populate category dropdown once
    const catSelect = document.getElementById('categoryFilter');
    if (catSelect.options.length <= 1 && !q && cat === 'All') {
      const cats = [...new Set(medicines.map((m) => m.category))].sort();
      cats.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        catSelect.appendChild(opt);
      });
    }

    const filtered = medicines.filter((m) => {
      if (rxFilter === 'OTC') return !m.rx_required;
      if (rxFilter === 'RX') return m.rx_required;
      return true;
    });

    document.getElementById('statTotalMeds').textContent = medicines.length;
    document.getElementById('statOtcCount').textContent = medicines.filter((m) => !m.rx_required).length;
    document.getElementById('statRxCount').textContent = medicines.filter((m) => m.rx_required).length;

    const grid = document.getElementById('medicineGrid');
    if (filtered.length === 0) {
      grid.innerHTML = `<div class="card"><p class="muted-text">No medicines found matching your search criteria.</p></div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((m) => {
        const outOfStock = m.available_quantity <= 0;
        const badge = m.rx_required
          ? `<span class="badge badge-rx">Rx Required (${m.schedule_type})</span>`
          : `<span class="badge badge-otc">OTC</span>`;

        return `
          <article class="med-card">
            <div>
              <div class="med-top">
                <span class="med-code">${m.code} &bull; ${m.category}</span>
                ${badge}
              </div>
              <h3 class="med-name">${m.name}</h3>
              <p class="med-salt">${m.salt_composition}</p>
              <p class="med-meta">Mfr: ${m.manufacturer}</p>
              <p class="med-meta">${m.description || ''}</p>
            </div>
            <div class="med-footer">
              <div>
                <div class="med-price">${formatINR(m.price)}</div>
                <div class="stock-info">
                  ${outOfStock ? '<span class="text-danger">Out of Stock</span>' : `Stock: ${m.available_quantity} &bull; Exp: ${m.earliest_expiry || 'N/A'}`}
                </div>
              </div>
              <button class="btn btn-primary btn-sm add-cart-btn" data-id="${m.id}" ${outOfStock ? 'disabled' : ''}>
                ${outOfStock ? 'Unavailable' : '+ Add to Cart'}
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('.add-cart-btn').forEach((btn) => {
      btn.addEventListener('click', () => addToCart(Number(btn.dataset.id)));
    });
  }

  function addToCart(medicineId) {
    const med = medicinesCache.find((m) => m.id === medicineId);
    if (!med) return;
    const cart = getCart();
    const existing = cart.find((c) => c.medicine_id === medicineId);
    const currentQty = existing ? existing.quantity : 0;
    if (currentQty + 1 > med.available_quantity) {
      showToast(`Only ${med.available_quantity} units available for ${med.name}.`, 'error');
      return;
    }
    if (existing) {
      existing.quantity += 1;
    } else {
      cart.push({
        medicine_id: med.id,
        name: med.name,
        price: med.price,
        rx_required: med.rx_required,
        schedule_type: med.schedule_type,
        max_stock: med.available_quantity,
        quantity: 1
      });
    }
    saveCart(cart);
    showToast(`${med.name} added to cart.`, 'success');
  }

  function renderCartBadge() {
    const count = getCart().reduce((s, item) => s + item.quantity, 0);
    document.getElementById('cartCountBadge').textContent = count;
  }

  function renderCart() {
    const cart = getCart();
    const container = document.getElementById('cartItemsList');
    const hasRx = cart.some((item) => item.rx_required);

    document.getElementById('rxNoticeBox').classList.toggle('hidden', !hasRx);
    document.getElementById('rxUploadSection').classList.toggle('hidden', !hasRx);

    if (cart.length === 0) {
      container.innerHTML = `<p class="muted-text">Your cart is empty. Browse the Medicine Catalog to add items.</p>`;
      updateTotals(0);
      return;
    }

    container.innerHTML = cart
      .map(
        (item) => `
        <div class="cart-row">
          <div>
            <strong>${item.name}</strong>
            <div class="muted-text">
              ${formatINR(item.price)} each &bull;
              ${item.rx_required ? `<span class="text-danger">${item.schedule_type}</span>` : 'OTC'}
            </div>
          </div>
          <div class="qty-ctrl">
            <button data-act="dec" data-id="${item.medicine_id}">-</button>
            <span>${item.quantity}</span>
            <button data-act="inc" data-id="${item.medicine_id}">+</button>
            <button data-act="rem" data-id="${item.medicine_id}" title="Remove">&times;</button>
          </div>
        </div>
      `
      )
      .join('');

    container.querySelectorAll('button[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        const act = btn.dataset.act;
        const nextCart = getCart();
        const idx = nextCart.findIndex((i) => i.medicine_id === id);
        if (idx === -1) return;
        if (act === 'inc') {
          if (nextCart[idx].quantity + 1 > nextCart[idx].max_stock) {
            showToast('Requested quantity exceeds available stock.', 'error');
            return;
          }
          nextCart[idx].quantity += 1;
        } else if (act === 'dec') {
          nextCart[idx].quantity -= 1;
          if (nextCart[idx].quantity <= 0) nextCart.splice(idx, 1);
        } else if (act === 'rem') {
          nextCart.splice(idx, 1);
        }
        saveCart(nextCart);
        renderCart();
      });
    });

    const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
    updateTotals(subtotal);
  }

  function updateTotals(subtotalRaw) {
    const sub = round2(subtotalRaw);
    const gst = round2(sub * 0.05);
    const total = round2(sub + gst);
    document.getElementById('summarySubtotal').textContent = formatINR(sub);
    document.getElementById('summaryGst').textContent = formatINR(gst);
    document.getElementById('summaryTotal').textContent = formatINR(total);
  }

  function renderStepper(status) {
    if (status === 'Rejected') {
      return `<div class="stepper"><div class="step rejected" style="grid-column: span 5;">Order Rejected — Prescription Verification Failed</div></div>`;
    }
    const steps = ['Placed', 'Verified', 'Packed', 'Out for Delivery', 'Delivered'];
    const currentIdx = steps.indexOf(status);
    return `
      <div class="stepper">
        ${steps
          .map((s, idx) => `<div class="step ${idx <= currentIdx ? 'done' : ''}">${s}</div>`)
          .join('')}
      </div>
    `;
  }

  function openInvoiceModal(order) {
    const content = document.getElementById('invoiceContent');
    content.innerHTML = `
      <div class="card" style="box-shadow:none;">
        <div class="card-header">
          <div>
            <strong>OPMS Retail Pharmacy</strong>
            <div class="muted-text">Techno Main Salt Lake, Kolkata - 700091</div>
          </div>
          <div style="text-align:right;">
            <strong>Invoice #${order.order_code}</strong>
            <div class="muted-text">Tracking: ${order.tracking_id}</div>
          </div>
        </div>
        <p class="muted-text mb-20">
          Delivery Address: ${order.delivery_address}<br/>
          Payment: ${order.payment_method} (${order.payment_status}) ${order.transaction_id ? `| Txn: ${order.transaction_id}` : ''}
        </p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Medicine</th><th>Qty</th><th>Unit Price</th><th>Subtotal</th></tr>
            </thead>
            <tbody>
              ${(order.items || [])
                .map(
                  (i) => `
                  <tr>
                    <td>${i.medicine_name}</td>
                    <td>${i.quantity}</td>
                    <td>${formatINR(i.unit_price)}</td>
                    <td>${formatINR(i.subtotal)}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
        <div class="totals-box">
          <div class="totals-row"><span>Subtotal</span><span>${formatINR(order.subtotal)}</span></div>
          <div class="totals-row"><span>GST (5%)</span><span>${formatINR(order.gst_amount)}</span></div>
          <div class="totals-row grand"><span>Grand Total</span><span>${formatINR(order.total_amount)}</span></div>
        </div>
      </div>
    `;
    document.getElementById('invoiceModal').classList.remove('hidden');
  }

  async function loadOrders() {
    const container = document.getElementById('ordersListContainer');
    const session = OpmsApi.getSession();
    if (!session) {
      container.innerHTML = `<p class="muted-text">Please login to view your orders and invoices.</p>`;
      return;
    }
    const { orders } = await OpmsApi.getOrders();
    if (orders.length === 0) {
      container.innerHTML = `<p class="muted-text">No orders placed yet.</p>`;
      return;
    }

    container.innerHTML = orders
      .map(
        (o) => `
        <div class="card mb-20" style="box-shadow:none;">
          <div class="card-header">
            <div>
              <strong>${o.order_code}</strong> &bull;
              <span class="badge badge-info">${o.order_status}</span>
              ${o.prescription_id ? `<span class="badge badge-warn">Rx: ${o.prescription_status || 'Pending'}</span>` : ''}
              <div class="muted-text">Tracking ID: <code>${o.tracking_id}</code> &bull; Payment: ${o.payment_method} (${o.payment_status})</div>
            </div>
            <div style="text-align:right;">
              <strong>${formatINR(o.total_amount)}</strong><br/>
              <button class="btn btn-sm btn-outline view-invoice-btn" data-id="${o.id}">View Invoice</button>
            </div>
          </div>
          ${renderStepper(o.order_status)}
          <div class="muted-text">
            Items: ${(o.items || []).map((i) => `${i.medicine_name} x${i.quantity}`).join(', ')}
          </div>
        </div>
      `
      )
      .join('');

    container.querySelectorAll('.view-invoice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ord = orders.find((o) => o.id === Number(btn.dataset.id));
        if (ord) openInvoiceModal(ord);
      });
    });
  }

  async function loadPharmacistQueue() {
    const container = document.getElementById('pharmacistQueueContainer');
    try {
      const { prescriptions } = await OpmsApi.getPrescriptions();
      if (prescriptions.length === 0) {
        container.innerHTML = `<p class="muted-text">No prescriptions in queue.</p>`;
        return;
      }
      const session = OpmsApi.getSession();
      container.innerHTML = prescriptions
        .map((rx) => {
          const fileUrl = OpmsApi.isBackendMode()
            ? `/api/prescriptions/${rx.id}/file?token=${encodeURIComponent(session.token)}`
            : rx.data_url;
          const isImage = rx.mime_type && rx.mime_type.startsWith('image/');
          const preview = isImage
            ? `<img src="${fileUrl}" alt="Prescription ${rx.original_name}" class="rx-preview-img" />`
            : `<a href="${fileUrl}" target="_blank" class="btn btn-sm btn-outline mt-16">Open PDF (${rx.original_name})</a>`;

          return `
            <div class="card mb-20" style="box-shadow:none;">
              <div class="card-header">
                <div>
                  <strong>Rx #${rx.id} &bull; ${rx.patient_name || 'Patient'}</strong>
                  <div class="muted-text">File: ${rx.original_name} &bull; Status: <strong>${rx.status}</strong></div>
                </div>
                ${
                  rx.status === 'Pending'
                    ? `<div style="display:flex;gap:8px;">
                        <button class="btn btn-primary btn-sm rx-action-btn" data-id="${rx.id}" data-status="Approved">Approve Rx</button>
                        <button class="btn btn-danger btn-sm rx-action-btn" data-id="${rx.id}" data-status="Rejected">Reject Rx</button>
                      </div>`
                    : `<span class="badge ${rx.status === 'Approved' ? 'badge-otc' : 'badge-rx'}">${rx.status}</span>`
                }
              </div>
              ${preview}
            </div>
          `;
        })
        .join('');

      container.querySelectorAll('.rx-action-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            const notes = btn.dataset.status === 'Rejected' ? prompt('Reason for rejection (optional):', 'Illegible or expired prescription') || '' : 'Verified by licensed pharmacist';
            await OpmsApi.verifyPrescription(Number(btn.dataset.id), btn.dataset.status, notes);
            showToast(`Prescription ${btn.dataset.status}.`, 'success');
            loadPharmacistQueue();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<p class="text-danger">${err.message}</p>`;
    }
  }

  async function loadAdminDashboard() {
    try {
      const [{ lowStock, expiringSoon, sales }, { medicines }] = await Promise.all([
        OpmsApi.getAdminDashboard(),
        OpmsApi.getMedicines('', 'All')
      ]);

      document.getElementById('adminTotalOrders').textContent = sales.total_orders;
      document.getElementById('adminTotalRevenue').textContent = formatINR(sales.total_revenue);
      document.getElementById('adminLowStockCount').textContent = lowStock.length;
      document.getElementById('adminExpiringCount').textContent = expiringSoon.length;

      const alertsEl = document.getElementById('adminAlertsContainer');
      const lowHtml = lowStock.length
        ? lowStock.map((m) => `<div class="alert alert-warning"><strong>Low Stock:</strong> ${m.name} (${m.code}) — ${m.total_stock} left</div>`).join('')
        : `<p class="muted-text">No low-stock medicines (&le; 15 units).</p>`;
      const expHtml = expiringSoon.length
        ? expiringSoon.map((b) => `<div class="alert alert-warning"><strong>Near Expiry:</strong> ${b.name} (Batch ${b.batch_number}) expires ${b.expiry_date}</div>`).join('')
        : `<p class="muted-text">No batches expiring within 90 days.</p>`;
      alertsEl.innerHTML = lowHtml + expHtml;

      document.getElementById('adminInventoryTable').innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Code</th><th>Name</th><th>Type</th><th>Price</th><th>Stock</th><th>Earliest Expiry (FEFO)</th><th>Action</th></tr>
            </thead>
            <tbody>
              ${medicines
                .map(
                  (m) => `
                  <tr>
                    <td>${m.code}</td>
                    <td><strong>${m.name}</strong><br/><span class="muted-text">${m.salt_composition}</span></td>
                    <td>${m.rx_required ? '<span class="badge badge-rx">Rx</span>' : '<span class="badge badge-otc">OTC</span>'}</td>
                    <td>${formatINR(m.price)}</td>
                    <td>${m.available_quantity}</td>
                    <td>${m.earliest_expiry || 'N/A'}</td>
                    <td><button class="btn btn-sm btn-danger del-med-btn" data-id="${m.id}">Remove</button></td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      document.querySelectorAll('.del-med-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Remove this medicine from catalog?')) return;
          await OpmsApi.deleteMedicine(Number(btn.dataset.id));
          showToast('Medicine removed.', 'success');
          loadAdminDashboard();
          loadMedicines();
        });
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadDeliveryPortal() {
    const container = document.getElementById('deliveryOrdersContainer');
    try {
      const { orders } = await OpmsApi.getOrders();
      if (orders.length === 0) {
        container.innerHTML = `<p class="muted-text">No orders available for dispatch.</p>`;
        return;
      }
      container.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Order</th><th>Customer &amp; Address</th><th>Status</th><th>Update Fulfillment</th></tr>
            </thead>
            <tbody>
              ${orders
                .map(
                  (o) => `
                  <tr>
                    <td><strong>${o.order_code}</strong><br/><span class="muted-text">${o.tracking_id}</span></td>
                    <td>${o.customer_name || 'Customer'}<br/><span class="muted-text">${o.delivery_address}</span></td>
                    <td><span class="badge badge-info">${o.order_status}</span></td>
                    <td>
                      <select class="delivery-status-sel" data-id="${o.id}">
                        ${['Placed', 'Verified', 'Packed', 'Out for Delivery', 'Delivered']
                          .map((st) => `<option value="${st}" ${o.order_status === st ? 'selected' : ''}>${st}</option>`)
                          .join('')}
                      </select>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('.delivery-status-sel').forEach((sel) => {
        sel.addEventListener('change', async () => {
          try {
            await OpmsApi.updateOrderStatus(Number(sel.dataset.id), sel.value);
            showToast(`Order updated to ${sel.value}.`, 'success');
            loadDeliveryPortal();
          } catch (err) {
            showToast(err.message, 'error');
            loadDeliveryPortal();
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<p class="text-danger">${err.message}</p>`;
    }
  }

  async function init() {
    const isApi = await OpmsApi.detectBackend();
    const modeBadge = document.getElementById('modeBadge');
    modeBadge.textContent = isApi ? 'Express + SQLite API' : 'Standalone Browser Mode';

    renderAuthArea();
    renderCartBadge();
    await loadMedicines();

    // Navigation events
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.getElementById('cartNavBtn').addEventListener('click', () => switchTab('checkout'));
    document.getElementById('brandHome').addEventListener('click', () => switchTab('catalog'));

    // Search & filter
    document.getElementById('searchInput').addEventListener('input', loadMedicines);
    document.getElementById('categoryFilter').addEventListener('change', loadMedicines);
    document.getElementById('rxFilter').addEventListener('change', loadMedicines);

    // Auth modal events
    document.getElementById('closeAuthModal').addEventListener('click', closeAuthModal);
    document.getElementById('showLoginTab').addEventListener('click', () => toggleAuthMode('login'));
    document.getElementById('showRegisterTab').addEventListener('click', () => toggleAuthMode('register'));

    document.querySelectorAll('.demo-login-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await OpmsApi.login(btn.dataset.email, 'Demo@123');
          closeAuthModal();
          renderAuthArea();
          showToast(`Signed in as ${btn.textContent}.`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await OpmsApi.login(
          document.getElementById('loginEmail').value,
          document.getElementById('loginPassword').value
        );
        closeAuthModal();
        renderAuthArea();
        showToast('Login successful.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await OpmsApi.register({
          name: document.getElementById('regName').value,
          email: document.getElementById('regEmail').value,
          phone: document.getElementById('regPhone').value,
          address: document.getElementById('regAddress').value,
          password: document.getElementById('regPassword').value
        });
        closeAuthModal();
        renderAuthArea();
        showToast('Account created & signed in!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Cart & Prescription upload
    document.getElementById('clearCartBtn').addEventListener('click', () => {
      saveCart([]);
      renderCart();
    });

    document.getElementById('rxFileInput').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const statusEl = document.getElementById('rxUploadStatus');
      try {
        statusEl.textContent = 'Uploading...';
        const res = await OpmsApi.uploadPrescription(file);
        uploadedPrescriptionId = res.prescription.id;
        statusEl.innerHTML = `<span class="text-danger" style="color:#0f766e;">Uploaded: ${res.prescription.original_name} (Rx #${uploadedPrescriptionId} — Pending Verification)</span>`;
        showToast('Prescription uploaded successfully.', 'success');
      } catch (err) {
        uploadedPrescriptionId = null;
        statusEl.textContent = err.message;
        showToast(err.message, 'error');
      }
    });

    document.getElementById('placeOrderBtn').addEventListener('click', async () => {
      const session = OpmsApi.getSession();
      if (!session) {
        openAuthModal('login');
        showToast('Please login to place your order.', 'error');
        return;
      }
      const cart = getCart();
      if (cart.length === 0) {
        showToast('Your cart is empty.', 'error');
        return;
      }
      const address = document.getElementById('deliveryAddressInput').value.trim();
      if (!address) {
        showToast('Please enter a delivery address.', 'error');
        return;
      }
      const hasRx = cart.some((i) => i.rx_required);
      if (hasRx && !uploadedPrescriptionId) {
        showToast('Please upload a prescription for Rx medicines first.', 'error');
        return;
      }
      const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked').value;
      const simFail = document.getElementById('simulateFailChk').checked;

      try {
        const res = await OpmsApi.placeOrder({
          items: cart.map((i) => ({ medicine_id: i.medicine_id, quantity: i.quantity })),
          delivery_address: address,
          payment_method: paymentMethod,
          prescription_id: hasRx ? uploadedPrescriptionId : null,
          simulate_payment_fail: simFail
        });
        saveCart([]);
        uploadedPrescriptionId = null;
        document.getElementById('rxFileInput').value = '';
        document.getElementById('rxUploadStatus').textContent = 'No prescription uploaded yet.';
        await loadMedicines();
        showToast(`Order ${res.order.order_code} placed!`, 'success');
        switchTab('orders');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Order tracking
    document.getElementById('trackOrderBtn').addEventListener('click', async () => {
      const val = document.getElementById('trackOrderInput').value.trim();
      const box = document.getElementById('trackResultBox');
      if (!val) return;
      try {
        const { order } = await OpmsApi.trackOrder(val);
        box.innerHTML = `
          <div class="card" style="box-shadow:none;">
            <strong>${order.order_code}</strong> &bull; Tracking: <code>${order.tracking_id}</code> &bull;
            Status: <span class="badge badge-info">${order.order_status}</span>
            ${renderStepper(order.order_status)}
          </div>
        `;
      } catch (err) {
        box.innerHTML = `<p class="text-danger">${err.message}</p>`;
      }
    });

    // Admin Add Medicine
    document.getElementById('addMedicineForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      try {
        await OpmsApi.addMedicine(payload);
        e.target.reset();
        showToast('Medicine added to catalog.', 'success');
        loadAdminDashboard();
        loadMedicines();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Refresh & Invoice modal
    document.getElementById('refreshOrdersBtn').addEventListener('click', loadOrders);
    document.getElementById('refreshRxQueueBtn').addEventListener('click', loadPharmacistQueue);
    document.getElementById('refreshDeliveryBtn').addEventListener('click', loadDeliveryPortal);
    document.getElementById('closeInvoiceModal').addEventListener('click', () => {
      document.getElementById('invoiceModal').classList.add('hidden');
    });
    document.getElementById('printInvoiceBtn').addEventListener('click', () => window.print());
  }

  document.addEventListener('DOMContentLoaded', init);
})();
